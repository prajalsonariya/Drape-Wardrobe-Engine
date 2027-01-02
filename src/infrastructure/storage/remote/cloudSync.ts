/**
 * Zero-dependency Single-User Automatic Cloud Sync (Supabase PostgREST)
 *
 * Uses native fetch() with the Supabase publishable key (no extra npm SDK).
 * Silently no-ops when env vars are missing or the device is offline,
 * keeping localStorage as the immediate source of truth.
 */

export interface CloudSnapshotEnvelope<T = Record<string, unknown>> {
  sync_id: string;
  payload: T;
  schema_version: number;
  updated_at: string;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SYNC_ID = process.env.NEXT_PUBLIC_SYNC_ID || "drape-primary-v1";

export function isCloudSyncConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY && SYNC_ID);
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SUPABASE_KEY ?? "",
    Authorization: `Bearer ${SUPABASE_KEY ?? ""}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function pullCloudSnapshot<T = Record<string, unknown>>(): Promise<CloudSnapshotEnvelope<T> | null> {
  if (!isCloudSyncConfigured()) return null;
  try {
    const url = `${SUPABASE_URL}/rest/v1/wardrobe_snapshots?sync_id=eq.${encodeURIComponent(
      SYNC_ID
    )}&select=sync_id,payload,schema_version,updated_at&limit=1`;
    const res = await fetch(url, {
      method: "GET",
      headers: buildHeaders(),
      cache: "no-store",
    });
    if (!res.ok) {
      console.warn(`[cloudSync] pull failed: HTTP ${res.status}`);
      return null;
    }
    const rows = (await res.json()) as CloudSnapshotEnvelope<T>[];
    return rows.length > 0 ? rows[0] : null;
  } catch (err) {
    console.warn("[cloudSync] pull error:", err);
    return null;
  }
}

export async function pushCloudSnapshot<T = Record<string, unknown>>(
  payload: T,
  updatedAt: string = new Date().toISOString()
): Promise<boolean> {
  if (!isCloudSyncConfigured()) return false;
  try {
    const url = `${SUPABASE_URL}/rest/v1/wardrobe_snapshots`;
    const res = await fetch(url, {
      method: "POST",
      headers: buildHeaders({
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify({
        sync_id: SYNC_ID,
        payload,
        schema_version: 1,
        updated_at: updatedAt,
      }),
    });
    if (!res.ok) {
      console.warn(`[cloudSync] push failed: HTTP ${res.status}`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[cloudSync] push error:", err);
    return false;
  }
}
