import {
  LocalDatabase,
  LocalDatabaseSchema,
  SCHEMA_VERSION,
} from "@/core/domain/schemas";
import { Result, err, logger, ok } from "@/core/domain/result";

/**
 * Creates a strictly empty v1 local database (zero pre-seeded demo garments).
 */
export function createEmptyDatabase(): LocalDatabase {
  return {
    schemaVersion: SCHEMA_VERSION,
    organizations: [],
    profiles: [],
    garments: [],
    outfits: [],
    wearLogs: [],
    colorProfiles: [],
    session: null,
  };
}

export type MigrationStep = (prev: Record<string, unknown>) => Record<string, unknown>;

/**
 * Registry of forward-only schema migrations keyed by source version.
 * Example for future v2:
 *   1: (v1) => ({ ...v1, schemaVersion: 2, newField: defaultValue })
 */
export const DEFAULT_MIGRATIONS: Record<number, MigrationStep> = {};

export function parseRawJson(raw: string): Result<unknown> {
  try {
    return ok(JSON.parse(raw) as unknown);
  } catch (e) {
    return err("CORRUPT_DATA", "Stored JSON could not be parsed", e);
  }
}

/**
 * Runs sequential schema migrations and validates the final shape via Zod.
 * Returns a typed error instead of crashing on corrupt or incompatible data.
 */
export function migrateAndValidateDatabase(
  rawInput: unknown,
  migrations: Record<number, MigrationStep> = DEFAULT_MIGRATIONS
): Result<{ db: LocalDatabase; migrated: boolean }> {
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return err("CORRUPT_DATA", "Database root must be a JSON object");
  }

  let current: Record<string, unknown> = {
    ...(rawInput as Record<string, unknown>),
  };
  let version =
    typeof current.schemaVersion === "number" ? current.schemaVersion : 0;
  let migrated = false;

  if (version > SCHEMA_VERSION) {
    return err(
      "SCHEMA_VERSION_MISMATCH",
      `Stored schema v${version} is newer than supported v${SCHEMA_VERSION}`
    );
  }

  // Upgrade legacy v0 payloads (no schemaVersion) if recognized
  if (version === 0) {
    const step0 = migrations[0];
    if (step0) {
      current = step0(current);
      version =
        typeof current.schemaVersion === "number" ? current.schemaVersion : 1;
      migrated = true;
    } else {
      return err(
        "CORRUPT_DATA",
        "Missing schemaVersion and no v0 migration registered"
      );
    }
  }

  let guard = 0;
  while (version < SCHEMA_VERSION && guard < 32) {
    const step = migrations[version];
    if (!step) {
      return err(
        "SCHEMA_VERSION_MISMATCH",
        `Missing migration step from v${version} to v${version + 1}`
      );
    }
    current = step(current);
    const nextVersion =
      typeof current.schemaVersion === "number"
        ? current.schemaVersion
        : version + 1;
    if (nextVersion <= version) {
      return err(
        "CORRUPT_DATA",
        `Migration step v${version} did not advance schemaVersion`
      );
    }
    version = nextVersion;
    migrated = true;
    guard += 1;
  }

  const parsed = LocalDatabaseSchema.safeParse(current);
  if (!parsed.success) {
    logger.warn("migrations", "Database Zod validation failed", parsed.error);
    return err(
      "CORRUPT_DATA",
      "Local database failed schema validation",
      parsed.error.flatten()
    );
  }

  return ok({ db: parsed.data, migrated });
}
