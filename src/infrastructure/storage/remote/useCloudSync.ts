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

function pickSyncSlice() {
  const s = useStudioStore.getState();
  let rawLocalDb: string | null = null;
  try {
    if (typeof window !== "undefined") {
      rawLocalDb = window.localStorage.getItem(LOCAL_DB_STORAGE_KEY);
    }
  } catch {
    rawLocalDb = null;
  }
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
    rawLocalDb,
  };
}

type SyncSlice = ReturnType<typeof pickSyncSlice>;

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
 * - Always recovers from cloud if local library is empty while cloud has items
 * - Persists pulled cloud snapshots into BOTH Zustand and local DB (`wardrobe_db_v1`)
 * - Never pushes an empty library over a non-empty cloud snapshot
 */
export function useCloudSync(hydrated: boolean, servicesReady: boolean): void {
  const applyingRemoteRef = useRef(false);
  const lastFingerprintRef = useRef<string>("");
  const lastKnownRemoteCountRef = useRef<number>(0);
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hydrated || !servicesReady || !isCloudSyncConfigured()) return;

    let disposed = false;

    const doPull = async () => {
      const env = await pullCloudSnapshot<SyncSlice>();
      if (disposed) return;

      const localSlice = pickSyncSlice();
      const localTs = readLocalSyncTs();

      if (!env || !env.payload) {
        if (localSlice.library.length > 0 || localSlice.colorProfile) {
          const ok = await pushCloudSnapshot(localSlice);
          if (ok && !disposed) {
            lastKnownRemoteCountRef.current = localSlice.library.length;
            writeLocalSyncTs(Date.now());
          }
        }
        return;
      }

      const remoteCount = env.payload.library?.length ?? 0;
      lastKnownRemoteCountRef.current = remoteCount;

      const remoteTs = Date.parse(env.updated_at);
      const localEmpty = localSlice.library.length === 0;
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
          if (disposed) return;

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

          lastFingerprintRef.current = JSON.stringify(pickSyncSlice());
          writeLocalSyncTs(Number.isFinite(remoteTs) ? remoteTs : Date.now());
        } finally {
          applyingRemoteRef.current = false;
        }
      } else {
        lastFingerprintRef.current = JSON.stringify(localSlice);
      }
    };

    lastFingerprintRef.current = JSON.stringify(pickSyncSlice());
    void doPull();

    const unsub = useStudioStore.subscribe(() => {
      if (applyingRemoteRef.current) return;
      const nextSlice = pickSyncSlice();
      const fp = JSON.stringify(nextSlice);
      if (fp === lastFingerprintRef.current) return;
      lastFingerprintRef.current = fp;

      // Safety guard: never wipe a non-empty cloud library with an empty local state
      if (nextSlice.library.length === 0 && lastKnownRemoteCountRef.current > 0) {
        return;
      }

      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      pushTimerRef.current = setTimeout(async () => {
        if (disposed) return;
        const latest = pickSyncSlice();
        if (latest.library.length === 0 && lastKnownRemoteCountRef.current > 0) {
          return;
        }
        const ok = await pushCloudSnapshot(latest);
        if (ok && !disposed) {
          lastKnownRemoteCountRef.current = latest.library.length;
          writeLocalSyncTs(Date.now());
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
