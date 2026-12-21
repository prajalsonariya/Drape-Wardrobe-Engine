/**
 * Typed Result pattern & structured logger wrapper.
 * Zero thrown-error guesswork in domain/storage/service boundaries.
 */

export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "STORAGE_QUOTA_EXCEEDED"
  | "STORAGE_UNAVAILABLE"
  | "NOT_FOUND"
  | "DUPLICATE_USERNAME"
  | "MISSING_TEMPLATE"
  | "CORRUPT_DATA"
  | "CORRUPT_BACKUP"
  | "SCHEMA_VERSION_MISMATCH"
  | "UNAUTHORIZED_SCOPE"
  | "UNKNOWN";

export interface AppError {
  code: AppErrorCode;
  message: string;
  details?: unknown;
}

export type Result<T, E = AppError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err(
  code: AppErrorCode,
  message: string,
  details?: unknown
): Result<never, AppError> {
  return { ok: false, error: { code, message, details } };
}

export function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String(error.name) : "";
  const code = "code" in error ? Number(error.code) : 0;
  return (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    code === 22 ||
    code === 1014
  );
}

type LogLevel = "debug" | "info" | "warn" | "error";

const IS_PROD =
  typeof process !== "undefined" && process.env?.NODE_ENV === "production";

function emit(level: LogLevel, scope: string, message: string, meta?: unknown) {
  if (IS_PROD && (level === "debug" || level === "info")) return;
  const entry = {
    ts: new Date().toISOString(),
    level,
    scope,
    message,
    ...(meta !== undefined ? { meta } : {}),
  };
  if (level === "error") console.error(entry);
  else if (level === "warn") console.warn(entry);
  else console.log(entry);
}

export const logger = {
  debug: (scope: string, message: string, meta?: unknown) =>
    emit("debug", scope, message, meta),
  info: (scope: string, message: string, meta?: unknown) =>
    emit("info", scope, message, meta),
  warn: (scope: string, message: string, meta?: unknown) =>
    emit("warn", scope, message, meta),
  error: (scope: string, message: string, meta?: unknown) =>
    emit("error", scope, message, meta),
};
