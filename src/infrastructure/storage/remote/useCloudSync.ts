"use client";

import { useEffect, useRef } from "react";
import { useStudioStore } from "@/store/useStudioStore";
import {
  isCloudSyncConfigured,
  pullCloudSnapshot,
  pushCloudSnapshot,
} from "./cloudSync";

const SYNC_META_KEY = "drape_cloud_sync_at_v1";
const PUSH_DEBOUNCE_MS = 2500;

function pickSyncSlice() {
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

/**
 * Automatic background cloud sync hook for single-user cross-device sync.
 * - Pulls newer cloud snapshot on mount and tab focus
 * - Pushes local edits after a 2.5s debounce
 * - Silently no-ops offline or when env vars are absent
 */
export function useCloudSync(hydrated: boolean): void {
  const applyingRemoteRef = useRef(false);
  const lastFingerprintRef = useRef<string>("");
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hydrated || !isCloudSyncConfigured()) return;

    let disposed = false;

    const doPull = async () => {
      const env = await pullCloudSnapshot<SyncSlice>();
      if (disposed) return;

      const localSlice = pickSyncSlice();
      const localTs = readLocalSyncTs();

      if (!env || !env.payload) {
        // Seed cloud on first run if local already has data
        if (localSlice.library.length > 0 || localSlice.colorProfile) {
          const ok = await pushCloudSnapshot(localSlice);
          if (ok && !disposed) writeLocalSyncTs(Date.now());
        }
        return;
      }

      const remoteTs = Date.parse(env.updated_at);
      const localEmpty = localSlice.library.length === 0 && !localSlice.colorProfile;
      const remoteHasData =
        (env.payload.library?.length ?? 0) > 0 || Boolean(env.payload.colorProfile);

      if ((localEmpty && remoteHasData) || (Number.isFinite(remoteTs) && remoteTs > localTs)) {
        applyingRemoteRef.current = true;
        try {
          useStudioStore.setState({
            ...(env.payload.library ? { library: env.payload.library } : {}),
            ...(env.payload.savedOutfits ? { savedOutfits: env.payload.savedOutfits } : {}),
            ...(env.payload.colorProfile !== undefined ? { colorProfile: env.payload.colorProfile } : {}),
            ...(env.payload.wearLogs ? { wearLogs: env.payload.wearLogs } : {}),
            ...(env.payload.vetoedSignatures ? { vetoedSignatures: env.payload.vetoedSignatures } : {}),
            ...(env.payload.activeProfile !== undefined ? { activeProfile: env.payload.activeProfile } : {}),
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

      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      pushTimerRef.current = setTimeout(async () => {
        if (disposed) return;
        const ok = await pushCloudSnapshot(nextSlice);
        if (ok && !disposed) writeLocalSyncTs(Date.now());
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
  }, [hydrated]);
}
