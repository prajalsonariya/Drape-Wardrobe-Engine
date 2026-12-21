import {
  BackupPayload,
  ColorProfile,
  ColorProfileSchema,
  GarmentItem,
  GarmentItemSchema,
  LocalDatabase,
  Organization,
  OrganizationSchema,
  Outfit,
  OutfitSchema,
  SCHEMA_VERSION,
  Session,
  SessionSchema,
  TenantScope,
  TenantScopeSchema,
  UserProfile,
  UserProfileSchema,
  WearLog,
  WearLogSchema,
} from "@/core/domain/schemas";
import { nowIsoUtc, softDeleteAuditMeta } from "@/core/domain/invariants";
import { Result, err, logger, ok } from "@/core/domain/result";
import {
  ListOptions,
  RepositoryBundle,
} from "@/core/ports/repositories";
import { KvDriver } from "./kvDriver";
import {
  createEmptyDatabase,
  migrateAndValidateDatabase,
  parseRawJson,
} from "./migrations";

export const LOCAL_DB_STORAGE_KEY = "wardrobe_db_v1";

function assertScope(scope: TenantScope): Result<TenantScope> {
  const parsed = TenantScopeSchema.safeParse(scope);
  if (!parsed.success) {
    return err("UNAUTHORIZED_SCOPE", "Invalid tenant/user scope", parsed.error);
  }
  return ok(parsed.data);
}

function inScope(
  row: { organizationId: string; ownerUserId: string; deletedAt: string | null },
  scope: TenantScope,
  includeDeleted?: boolean
): boolean {
  if (row.organizationId !== scope.organizationId) return false;
  if (row.ownerUserId !== scope.userId) return false;
  if (!includeDeleted && row.deletedAt !== null) return false;
  return true;
}

/**
 * Creates a complete local RepositoryBundle backed by any KvDriver
 * (IndexedDB in browsers, MemoryKvDriver in unit tests).
 *
 * All reads/writes pass through Zod validation + schema migrations + explicit
 * `organizationId` / `ownerUserId` scoping to mirror future Postgres RLS.
 */
export function createLocalRepositories(
  driver: KvDriver,
  storageKey = LOCAL_DB_STORAGE_KEY
): RepositoryBundle {
  let cache: LocalDatabase | null = null;
  // Serialize writes to prevent lost-update races across concurrent async calls
  let writeChain: Promise<unknown> = Promise.resolve();

  const loadDb = async (): Promise<Result<LocalDatabase>> => {
    if (cache) return ok(cache);
    const rawRes = await driver.get(storageKey);
    if (!rawRes.ok) return rawRes;

    if (!rawRes.value) {
      const empty = createEmptyDatabase();
      cache = empty;
      return ok(empty);
    }

    const jsonRes = parseRawJson(rawRes.value);
    if (!jsonRes.ok) {
      logger.warn("localRepos", "Corrupt local DB JSON — recovering empty state", jsonRes.error);
      return jsonRes;
    }

    const migRes = migrateAndValidateDatabase(jsonRes.value);
    if (!migRes.ok) return migRes;

    cache = migRes.value.db;
    if (migRes.value.migrated) {
      await driver.set(storageKey, JSON.stringify(cache));
    }
    return ok(cache);
  };

  const persistDb = async (next: LocalDatabase): Promise<Result<LocalDatabase>> => {
    const validated = migrateAndValidateDatabase(next);
    if (!validated.ok) return validated;
    const writeRes = await driver.set(
      storageKey,
      JSON.stringify(validated.value.db)
    );
    if (!writeRes.ok) return writeRes;
    cache = validated.value.db;
    return ok(cache);
  };

  const mutate = <T>(
    fn: (db: LocalDatabase) => Result<{ next: LocalDatabase; out: T }>
  ): Promise<Result<T>> => {
    const task = writeChain.then(async (): Promise<Result<T>> => {
      const dbRes = await loadDb();
      if (!dbRes.ok) return dbRes;
      const stepRes = fn(dbRes.value);
      if (!stepRes.ok) return stepRes;
      const saveRes = await persistDb(stepRes.value.next);
      if (!saveRes.ok) return saveRes;
      return ok(stepRes.value.out);
    });
    writeChain = task.catch(() => undefined);
    return task;
  };

  const upsertById = <T extends { id: string }>(arr: T[], row: T): T[] => {
    const idx = arr.findIndex((r) => r.id === row.id);
    if (idx === -1) return [row, ...arr];
    const copy = arr.slice();
    copy[idx] = row;
    return copy;
  };

  return {
    session: {
      async getSession(): Promise<Result<Session | null>> {
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(dbRes.value.session);
      },
      async setSession(session): Promise<Result<void>> {
        if (session !== null) {
          const parsed = SessionSchema.safeParse(session);
          if (!parsed.success) {
            return err("VALIDATION_ERROR", "Invalid session", parsed.error);
          }
        }
        return mutate((db) =>
          ok({ next: { ...db, session }, out: undefined })
        );
      },
      async clearSession(): Promise<Result<void>> {
        return mutate((db) =>
          ok({ next: { ...db, session: null }, out: undefined })
        );
      },
    },

    organizations: {
      async listAll(): Promise<Result<Organization[]>> {
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(dbRes.value.organizations.filter((o) => o.deletedAt === null));
      },
      async getById(id): Promise<Result<Organization | null>> {
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(dbRes.value.organizations.find((o) => o.id === id) ?? null);
      },
      async upsert(org): Promise<Result<Organization>> {
        const parsed = OrganizationSchema.safeParse(org);
        if (!parsed.success) {
          return err("VALIDATION_ERROR", "Invalid organization", parsed.error);
        }
        return mutate((db) =>
          ok({
            next: {
              ...db,
              organizations: upsertById(db.organizations, parsed.data),
            },
            out: parsed.data,
          })
        );
      },
    },

    profiles: {
      async listByOrganization(
        organizationId,
        options?: ListOptions
      ): Promise<Result<UserProfile[]>> {
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(
          dbRes.value.profiles.filter(
            (p) =>
              p.organizationId === organizationId &&
              (options?.includeDeleted || p.deletedAt === null)
          )
        );
      },
      async listAll(options?: ListOptions): Promise<Result<UserProfile[]>> {
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(
          dbRes.value.profiles.filter(
            (p) => options?.includeDeleted || p.deletedAt === null
          )
        );
      },
      async getById(id): Promise<Result<UserProfile | null>> {
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(dbRes.value.profiles.find((p) => p.id === id) ?? null);
      },
      async findByUsername(
        organizationId,
        username
      ): Promise<Result<UserProfile | null>> {
        const normalized = username.trim().toLowerCase();
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(
          dbRes.value.profiles.find(
            (p) =>
              p.organizationId === organizationId &&
              p.username === normalized &&
              p.deletedAt === null
          ) ?? null
        );
      },
      async upsert(profile): Promise<Result<UserProfile>> {
        const parsed = UserProfileSchema.safeParse(profile);
        if (!parsed.success) {
          return err("VALIDATION_ERROR", "Invalid user profile", parsed.error);
        }
        return mutate((db) => {
          const conflict = db.profiles.find(
            (p) =>
              p.id !== parsed.data.id &&
              p.organizationId === parsed.data.organizationId &&
              p.username === parsed.data.username &&
              p.deletedAt === null
          );
          if (conflict) {
            return err(
              "DUPLICATE_USERNAME",
              `Username "@${parsed.data.username}" already exists in this workspace`
            );
          }
          return ok({
            next: {
              ...db,
              profiles: upsertById(db.profiles, parsed.data),
            },
            out: parsed.data,
          });
        });
      },
    },

    garments: {
      async list(scope, options): Promise<Result<GarmentItem[]>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(
          dbRes.value.garments.filter((g) =>
            inScope(g, sc.value, options?.includeDeleted)
          )
        );
      },
      async getById(scope, id): Promise<Result<GarmentItem | null>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(
          dbRes.value.garments.find(
            (g) => g.id === id && inScope(g, sc.value, false)
          ) ?? null
        );
      },
      async upsert(scope, item): Promise<Result<GarmentItem>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const parsed = GarmentItemSchema.safeParse(item);
        if (!parsed.success) {
          return err("VALIDATION_ERROR", "Invalid garment item", parsed.error);
        }
        if (
          parsed.data.organizationId !== sc.value.organizationId ||
          parsed.data.ownerUserId !== sc.value.userId
        ) {
          return err(
            "UNAUTHORIZED_SCOPE",
            "Garment ownership does not match active scope"
          );
        }
        return mutate((db) =>
          ok({
            next: { ...db, garments: upsertById(db.garments, parsed.data) },
            out: parsed.data,
          })
        );
      },
      async softDelete(scope, id): Promise<Result<void>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        return mutate((db) => {
          const target = db.garments.find(
            (g) => g.id === id && inScope(g, sc.value, false)
          );
          if (!target) {
            return err("NOT_FOUND", "Garment not found in active scope");
          }
          const updated: GarmentItem = {
            ...target,
            ...softDeleteAuditMeta(target),
          };
          return ok({
            next: { ...db, garments: upsertById(db.garments, updated) },
            out: undefined,
          });
        });
      },
    },

    outfits: {
      async list(scope, options): Promise<Result<Outfit[]>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(
          dbRes.value.outfits.filter((o) =>
            inScope(o, sc.value, options?.includeDeleted)
          )
        );
      },
      async getById(scope, id): Promise<Result<Outfit | null>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(
          dbRes.value.outfits.find(
            (o) => o.id === id && inScope(o, sc.value, false)
          ) ?? null
        );
      },
      async upsert(scope, outfit): Promise<Result<Outfit>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const parsed = OutfitSchema.safeParse(outfit);
        if (!parsed.success) {
          return err("VALIDATION_ERROR", "Invalid outfit", parsed.error);
        }
        if (
          parsed.data.organizationId !== sc.value.organizationId ||
          parsed.data.ownerUserId !== sc.value.userId
        ) {
          return err(
            "UNAUTHORIZED_SCOPE",
            "Outfit ownership does not match active scope"
          );
        }
        return mutate((db) =>
          ok({
            next: { ...db, outfits: upsertById(db.outfits, parsed.data) },
            out: parsed.data,
          })
        );
      },
      async softDelete(scope, id): Promise<Result<void>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        return mutate((db) => {
          const target = db.outfits.find(
            (o) => o.id === id && inScope(o, sc.value, false)
          );
          if (!target) {
            return err("NOT_FOUND", "Outfit not found in active scope");
          }
          const updated: Outfit = {
            ...target,
            ...softDeleteAuditMeta(target),
          };
          return ok({
            next: { ...db, outfits: upsertById(db.outfits, updated) },
            out: undefined,
          });
        });
      },
    },

    wearLogs: {
      async list(scope, options): Promise<Result<WearLog[]>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(
          dbRes.value.wearLogs.filter((w) =>
            inScope(w, sc.value, options?.includeDeleted)
          )
        );
      },
      async upsert(scope, log): Promise<Result<WearLog>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const parsed = WearLogSchema.safeParse(log);
        if (!parsed.success) {
          return err("VALIDATION_ERROR", "Invalid wear log", parsed.error);
        }
        if (
          parsed.data.organizationId !== sc.value.organizationId ||
          parsed.data.ownerUserId !== sc.value.userId
        ) {
          return err(
            "UNAUTHORIZED_SCOPE",
            "Wear log ownership does not match active scope"
          );
        }
        return mutate((db) =>
          ok({
            next: { ...db, wearLogs: upsertById(db.wearLogs, parsed.data) },
            out: parsed.data,
          })
        );
      },
      async softDelete(scope, id): Promise<Result<void>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        return mutate((db) => {
          const target = db.wearLogs.find(
            (w) => w.id === id && inScope(w, sc.value, false)
          );
          if (!target) {
            return err("NOT_FOUND", "Wear log not found in active scope");
          }
          const updated: WearLog = {
            ...target,
            ...softDeleteAuditMeta(target),
          };
          return ok({
            next: { ...db, wearLogs: upsertById(db.wearLogs, updated) },
            out: undefined,
          });
        });
      },
    },

    colorProfiles: {
      async list(scope, options): Promise<Result<ColorProfile[]>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(
          dbRes.value.colorProfiles.filter((c) =>
            inScope(c, sc.value, options?.includeDeleted)
          )
        );
      },
      async getById(scope, id): Promise<Result<ColorProfile | null>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        return ok(
          dbRes.value.colorProfiles.find(
            (c) => c.id === id && inScope(c, sc.value, false)
          ) ?? null
        );
      },
      async upsert(scope, profile): Promise<Result<ColorProfile>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const parsed = ColorProfileSchema.safeParse(profile);
        if (!parsed.success) {
          return err("VALIDATION_ERROR", "Invalid color profile", parsed.error);
        }
        if (
          parsed.data.organizationId !== sc.value.organizationId ||
          parsed.data.ownerUserId !== sc.value.userId
        ) {
          return err(
            "UNAUTHORIZED_SCOPE",
            "Color profile ownership does not match active scope"
          );
        }
        return mutate((db) =>
          ok({
            next: {
              ...db,
              colorProfiles: upsertById(db.colorProfiles, parsed.data),
            },
            out: parsed.data,
          })
        );
      },
      async softDelete(scope, id): Promise<Result<void>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        return mutate((db) => {
          const target = db.colorProfiles.find(
            (c) => c.id === id && inScope(c, sc.value, false)
          );
          if (!target) {
            return err("NOT_FOUND", "Color profile not found in active scope");
          }
          const updated: ColorProfile = {
            ...target,
            ...softDeleteAuditMeta(target),
          };
          return ok({
            next: {
              ...db,
              colorProfiles: upsertById(db.colorProfiles, updated),
            },
            out: undefined,
          });
        });
      },
    },

    backup: {
      async exportScope(scope): Promise<Result<BackupPayload>> {
        const sc = assertScope(scope);
        if (!sc.ok) return sc;
        const dbRes = await loadDb();
        if (!dbRes.ok) return dbRes;
        const db = dbRes.value;
        const organization = db.organizations.find(
          (o) => o.id === sc.value.organizationId
        );
        const profile = db.profiles.find((p) => p.id === sc.value.userId);
        if (!organization || !profile) {
          return err("NOT_FOUND", "Active organization or profile not found");
        }
        return ok({
          format: "wardrobe-backup",
          schemaVersion: SCHEMA_VERSION,
          exportedAt: nowIsoUtc(),
          organization,
          profile,
          garments: db.garments.filter((g) => inScope(g, sc.value, true)),
          outfits: db.outfits.filter((o) => inScope(o, sc.value, true)),
          wearLogs: db.wearLogs.filter((w) => inScope(w, sc.value, true)),
          colorProfiles: db.colorProfiles.filter((c) =>
            inScope(c, sc.value, true)
          ),
        });
      },

      async importBackup(payload, mode) {
        if (payload.schemaVersion > SCHEMA_VERSION) {
          return err(
            "SCHEMA_VERSION_MISMATCH",
            `Backup schema v${payload.schemaVersion} is newer than app v${SCHEMA_VERSION}`
          );
        }
        const scope: TenantScope = {
          organizationId: payload.organization.id,
          userId: payload.profile.id,
        };
        return mutate((db) => {
          const keepOtherScope = <
            T extends { organizationId: string; ownerUserId: string }
          >(
            rows: T[]
          ) =>
            rows.filter(
              (r) =>
                r.organizationId !== scope.organizationId ||
                r.ownerUserId !== scope.userId
            );

          const mergeRows = <T extends { id: string }>(base: T[], incoming: T[]) => {
            const map = new Map<string, T>();
            base.forEach((r) => map.set(r.id, r));
            incoming.forEach((r) => map.set(r.id, r));
            return Array.from(map.values());
          };

          const garments =
            mode === "replace_scope"
              ? [...payload.garments, ...keepOtherScope(db.garments)]
              : mergeRows(db.garments, payload.garments);
          const outfits =
            mode === "replace_scope"
              ? [...payload.outfits, ...keepOtherScope(db.outfits)]
              : mergeRows(db.outfits, payload.outfits);
          const wearLogs =
            mode === "replace_scope"
              ? [...payload.wearLogs, ...keepOtherScope(db.wearLogs)]
              : mergeRows(db.wearLogs, payload.wearLogs);
          const colorProfiles =
            mode === "replace_scope"
              ? [...payload.colorProfiles, ...keepOtherScope(db.colorProfiles)]
              : mergeRows(db.colorProfiles, payload.colorProfiles);

          const next: LocalDatabase = {
            ...db,
            organizations: upsertById(db.organizations, payload.organization),
            profiles: upsertById(db.profiles, payload.profile),
            garments,
            outfits,
            wearLogs,
            colorProfiles,
            session: {
              mode: "local",
              organizationId: payload.organization.id,
              userId: payload.profile.id,
              establishedAt: nowIsoUtc(),
            },
          };

          return ok({
            next,
            out: {
              garments: payload.garments.filter((g) => g.deletedAt === null).length,
              outfits: payload.outfits.filter((o) => o.deletedAt === null).length,
              wearLogs: payload.wearLogs.filter((w) => w.deletedAt === null).length,
            },
          });
        });
      },

      async resetAll(): Promise<Result<void>> {
        const res = await driver.remove(storageKey);
        if (!res.ok) return res;
        cache = createEmptyDatabase();
        return ok(undefined);
      },
    },
  };
}
