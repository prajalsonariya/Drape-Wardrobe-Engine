"use client";

import { useEffect, useRef } from "react";
import { LibraryItem, useStudioStore } from "@/store/useStudioStore";
import { getAppServices } from "@/infrastructure/container";
import { LOCAL_DB_STORAGE_KEY } from "@/infrastructure/storage/local/localRepositories";
import {
  BackupPayload,
  GarmentItem,
  SCHEMA_VERSION,
} from "@/core/domain/schemas";
import {
  isCloudSyncConfigured,
  pullCloudSnapshot,
  pushCloudSnapshot,
} from "./cloudSync";

const SYNC_META_KEY = "drape_cloud_sync_at_v1";
const PUSH_DEBOUNCE_MS = 2500;

function pickStoreRefs() {
  const s = useStudioStore.getState();
  return {
    library: s.library,
    savedOutfits: s.savedOutfits,
    colorProfile: s.colorProfile,
    wearLogs: s.wearLogs,
    vetoedSignatures: s.vetoedSignatures,
    activeProfile: s.activeProfile,
    activeOrganization: s.activeOrganization,
    soleTone: s.soleTone,
    activeOccasion: s.activeOccasion,
    roomIntent: s.roomIntent,
    dressMeMode: s.dressMeMode,
    outfit: s.outfit,
  };
}

type SyncRefs = ReturnType<typeof pickStoreRefs>;
type SyncSlice = SyncRefs & { rawLocalDb?: string | null };

function sameSyncRefs(a: SyncRefs, b: SyncRefs): boolean {
  return (
    a.library === b.library &&
    a.savedOutfits === b.savedOutfits &&
    a.colorProfile === b.colorProfile &&
    a.wearLogs === b.wearLogs &&
    a.vetoedSignatures === b.vetoedSignatures &&
    a.activeProfile === b.activeProfile &&
    a.activeOrganization === b.activeOrganization &&
    a.soleTone === b.soleTone &&
    a.activeOccasion === b.activeOccasion &&
    a.roomIntent === b.roomIntent &&
    a.dressMeMode === b.dressMeMode &&
    a.outfit === b.outfit
  );
}

function buildPushPayload(refs: SyncRefs): SyncSlice {
  let rawLocalDb: string | null = null;
  try {
    if (typeof window !== "undefined") {
      rawLocalDb = window.localStorage.getItem(LOCAL_DB_STORAGE_KEY);
    }
  } catch {
    rawLocalDb = null;
  }
  return { ...refs, rawLocalDb };
}

function readLocalSyncTs(): number {
  try {
    const raw = window.localStorage.getItem(SYNC_META_KEY);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function writeLocalSyncTs(ts: number): void {
  try {
    window.localStorage.setItem(SYNC_META_KEY, String(ts));
  } catch {
    // ignore storage errors
  }
}

function libraryItemToGarment(
  item: LibraryItem,
  organizationId: string,
  ownerUserId: string
): GarmentItem {
  const nowIso = new Date().toISOString();
  const createdIso = item.createdAt
    ? item.createdAt.includes("T")
      ? item.createdAt
      : `${item.createdAt}T00:00:00.000Z`
    : nowIso;
  return {
    id: item.id,
    organizationId,
    ownerUserId,
    name: item.name,
    slot: item.slot,
    templateId: item.templateId,
    hex: item.hex,
    status: item.status,
    notes: item.notes,
    priceMinor:
      item.price !== undefined && Number.isFinite(item.price)
        ? Math.round(item.price * 100)
        : null,
    currency: "INR",
    createdAt: createdIso,
    updatedAt: nowIso,
    deletedAt: null,
    revision: 1,
    syncStatus: "synced",
  };
}

async function persistRemoteIntoLocalDb(remote: SyncSlice): Promise<void> {
  // Fast path: full raw local DB snapshot exists in cloud
  if (remote.rawLocalDb && typeof window !== "undefined") {
    try {
      const parsed = JSON.parse(remote.rawLocalDb) as { garments?: unknown[] };
      if (parsed && Array.isArray(parsed.garments) && parsed.garments.length > 0) {
        window.localStorage.setItem(LOCAL_DB_STORAGE_KEY, remote.rawLocalDb);
        return;
      }
    } catch {
      // fall through to backup reconstruction
    }
  }

  // Fallback path: reconstruct wardrobe_db_v1 from library + activeProfile + activeOrganization
  if (
    remote.activeOrganization &&
    remote.activeProfile &&
    Array.isArray(remote.library) &&
    remote.library.length > 0
  ) {
    const payload: BackupPayload = {
      format: "wardrobe-backup",
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      organization: remote.activeOrganization,
      profile: remote.activeProfile,
      garments: remote.library.map((item) =>
        libraryItemToGarment(
          item,
          remote.activeOrganization!.id,
          remote.activeProfile!.id
        )
      ),
      outfits: [],
      wearLogs: Array.isArray(remote.wearLogs) ? remote.wearLogs : [],
      colorProfiles: [],
    };
    await getAppServices().backup.applyImport(payload, "merge");
  }
}

/**
 * Automatic background cloud sync hook for single-user cross-device sync.
 * - Waits until local services hydration (`servicesReady`) finishes first
 * - Uses O(1) reference checks (zero JSON.stringify on unrelated UI clicks)
 * - Deduplicates concurrent pulls & prevents stale pulls from overwriting newer local edits
 * - Persists pulled cloud snapshots into BOTH Zustand and local DB (`wardrobe_db_v1`)
 * - Never pushes an empty library over a non-empty cloud snapshot
 */
export function useCloudSync(hydrated: boolean, servicesReady: boolean): void {
  const applyingRemoteRef = useRef(false);
  const lastRefsRef = useRef<SyncRefs | null>(null);
  const lastKnownRemoteCountRef = useRef<number>(0);
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pullInFlightRef = useRef(false);
  const localEditGenRef = useRef(0);

  useEffect(() => {
    if (!hydrated || !servicesReady || !isCloudSyncConfigured()) return;

    let disposed = false;

    const doPull = async () => {
      if (pullInFlightRef.current) return;
      pullInFlightRef.current = true;
      const startGen = localEditGenRef.current;

      try {
        const env = await pullCloudSnapshot<SyncSlice>();
        if (disposed || localEditGenRef.current !== startGen) {
          // A newer local edit happened while this pull was in flight — do not clobber it
          return;
        }

        const localRefs = pickStoreRefs();
        const localTs = readLocalSyncTs();

        if (!env || !env.payload) {
          if (localRefs.library.length > 0 || localRefs.colorProfile) {
            const stamp = new Date().toISOString();
            const ok = await pushCloudSnapshot(buildPushPayload(localRefs), stamp);
            if (ok && !disposed) {
              lastKnownRemoteCountRef.current = localRefs.library.length;
              writeLocalSyncTs(Date.parse(stamp));
            }
          }
          return;
        }

        const remoteCount = env.payload.library?.length ?? 0;
        lastKnownRemoteCountRef.current = remoteCount;

        const remoteTs = Date.parse(env.updated_at);
        const localEmpty = localRefs.library.length === 0;
        const remoteHasItems = remoteCount > 0;

        // Always pull when local is empty and remote has items (recovers immediately!)
        // Otherwise pull only when remote snapshot is strictly newer.
        const shouldApplyRemote =
          (localEmpty && remoteHasItems) ||
          (Number.isFinite(remoteTs) && remoteTs > localTs && (remoteHasItems || localEmpty));

        if (shouldApplyRemote) {
          applyingRemoteRef.current = true;
          try {
            await persistRemoteIntoLocalDb(env.payload);
            if (disposed || localEditGenRef.current !== startGen) return;

            useStudioStore.setState({
              ...(env.payload.library ? { library: env.payload.library } : {}),
              ...(env.payload.savedOutfits ? { savedOutfits: env.payload.savedOutfits } : {}),
              ...(env.payload.colorProfile !== undefined
                ? { colorProfile: env.payload.colorProfile }
                : {}),
              ...(env.payload.wearLogs ? { wearLogs: env.payload.wearLogs } : {}),
              ...(env.payload.vetoedSignatures
                ? { vetoedSignatures: env.payload.vetoedSignatures }
                : {}),
              ...(env.payload.activeProfile !== undefined
                ? { activeProfile: env.payload.activeProfile }
                : {}),
              ...(env.payload.activeOrganization !== undefined
                ? { activeOrganization: env.payload.activeOrganization }
                : {}),
              ...(env.payload.soleTone ? { soleTone: env.payload.soleTone } : {}),
              ...(env.payload.activeOccasion ? { activeOccasion: env.payload.activeOccasion } : {}),
              ...(env.payload.roomIntent ? { roomIntent: env.payload.roomIntent } : {}),
              ...(env.payload.dressMeMode ? { dressMeMode: env.payload.dressMeMode } : {}),
              ...(env.payload.outfit ? { outfit: env.payload.outfit } : {}),
            });

            lastRefsRef.current = pickStoreRefs();
            writeLocalSyncTs(Number.isFinite(remoteTs) ? remoteTs : Date.now());
          } finally {
            applyingRemoteRef.current = false;
          }
        } else {
          lastRefsRef.current = localRefs;
        }
      } finally {
        pullInFlightRef.current = false;
      }
    };

    lastRefsRef.current = pickStoreRefs();
    void doPull();

    const unsub = useStudioStore.subscribe(() => {
      if (applyingRemoteRef.current) return;
      const nextRefs = pickStoreRefs();
      if (lastRefsRef.current && sameSyncRefs(lastRefsRef.current, nextRefs)) {
        return;
      }
      lastRefsRef.current = nextRefs;
      localEditGenRef.current += 1;

      // Safety guard: never wipe a non-empty cloud library with an empty local state
      if (nextRefs.library.length === 0 && lastKnownRemoteCountRef.current > 0) {
        return;
      }

      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      pushTimerRef.current = setTimeout(async () => {
        if (disposed) return;
        const latestRefs = pickStoreRefs();
        if (latestRefs.library.length === 0 && lastKnownRemoteCountRef.current > 0) {
          return;
        }
        const stamp = new Date().toISOString();
        const ok = await pushCloudSnapshot(buildPushPayload(latestRefs), stamp);
        if (ok && !disposed) {
          lastKnownRemoteCountRef.current = latestRefs.library.length;
          writeLocalSyncTs(Date.parse(stamp));
        }
      }, PUSH_DEBOUNCE_MS);
    });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void doPull();
      }
    };
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      disposed = true;
      unsub();
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [hydrated, servicesReady]);
}
