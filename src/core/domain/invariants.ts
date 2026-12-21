import { AuditMeta, CurrencyCode, UsernameSchema } from "./schemas";

/**
 * Generates an RFC-4122 UUID v4 using Web Crypto (safe in Node 19+ and modern browsers).
 */
export function newUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  // Fallback strictly for older non-secure local test environments
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function nowIsoUtc(): string {
  return new Date().toISOString();
}

export function createAuditMeta(now = nowIsoUtc()): AuditMeta {
  return {
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    revision: 1,
    syncStatus: "local",
  };
}

export function touchAuditMeta(prev: AuditMeta, now = nowIsoUtc()): AuditMeta {
  return {
    ...prev,
    updatedAt: now,
    revision: prev.revision + 1,
    syncStatus: prev.syncStatus === "synced" ? "pending" : prev.syncStatus,
  };
}

export function softDeleteAuditMeta(
  prev: AuditMeta,
  now = nowIsoUtc()
): AuditMeta {
  return {
    ...prev,
    updatedAt: now,
    deletedAt: now,
    revision: prev.revision + 1,
    syncStatus: prev.syncStatus === "synced" ? "pending" : prev.syncStatus,
  };
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export function validateUsername(raw: string) {
  return UsernameSchema.safeParse(raw);
}

/**
 * Converts major currency input (e.g. "2499.50" INR) to integer minor units (249950 paise).
 */
export function majorToMinor(
  major: number | string | undefined | null
): number | null {
  if (major === undefined || major === null || major === "") return null;
  const num = typeof major === "number" ? major : Number(major);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

/**
 * Converts integer minor units (e.g. 249950) back to major number (2499.5).
 */
export function minorToMajor(minor: number | null | undefined): number | undefined {
  if (minor === null || minor === undefined) return undefined;
  return minor / 100;
}

export function formatMoneyMinor(
  minor: number | null | undefined,
  currency: CurrencyCode = "INR"
): string | null {
  if (minor === null || minor === undefined) return null;
  const value = minor / 100;
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: value % 1 === 0 ? 0 : 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}
