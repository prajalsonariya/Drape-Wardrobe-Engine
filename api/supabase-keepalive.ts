import { handleSchedule } from "@vercel/schedules";

/**
 * Private Vercel Schedule function (no public URL, invoked only by Vercel's scheduler).
 * Runs a harmless 1-row read against Supabase every 3 days so the free-tier
 * `drape-wardrobe` project never auto-pauses from inactivity.
 */
export const POST = handleSchedule(async (metadata) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const syncId = process.env.NEXT_PUBLIC_SYNC_ID || "drape-primary-v1";

  if (!url || !key) {
    console.warn(
      `[supabase-keepalive] ${metadata.executionId}: missing Supabase env vars, skipping`
    );
    return;
  }

  const endpoint = `${url}/rest/v1/wardrobe_snapshots?sync_id=eq.${encodeURIComponent(
    syncId
  )}&select=sync_id,updated_at&limit=1`;

  const res = await fetch(endpoint, {
    method: "GET",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(
      `[supabase-keepalive] ${metadata.executionId}: HTTP ${res.status}`
    );
  }

  const rows = (await res.json()) as Array<{
    sync_id: string;
    updated_at: string;
  }>;
  console.log(
    `[supabase-keepalive] ${metadata.executionId} OK (${rows.length} row, scheduledAt=${metadata.scheduledAt.toISOString()})`
  );
});
