import {
  BackupPayload,
  BackupPayloadSchema,
  SCHEMA_VERSION,
  TenantScope,
} from "@/core/domain/schemas";
import { Result, err, ok } from "@/core/domain/result";
import { RepositoryBundle } from "@/core/ports/repositories";

export interface BackupPreview {
  payload: BackupPayload;
  username: string;
  displayName: string;
  organizationName: string;
  schemaVersion: number;
  exportedAt: string;
  counts: {
    garments: number;
    outfits: number;
    wearLogs: number;
    colorProfiles: number;
  };
}

export function createBackupService(repos: RepositoryBundle) {
  return {
    async exportJson(scope: TenantScope): Promise<Result<string>> {
      const res = await repos.backup.exportScope(scope);
      if (!res.ok) return res;
      return ok(JSON.stringify(res.value, null, 2));
    },

    /**
     * Parses and strictly validates an imported backup file via Zod BEFORE
     * touching any stored data. Returns a human-readable preview for confirmation.
     */
    parseAndPreview(rawJson: string): Result<BackupPreview> {
      let decoded: unknown;
      try {
        decoded = JSON.parse(rawJson) as unknown;
      } catch (e) {
        return err(
          "CORRUPT_BACKUP",
          "Backup file is not valid JSON",
          e
        );
      }

      const parsed = BackupPayloadSchema.safeParse(decoded);
      if (!parsed.success) {
        return err(
          "CORRUPT_BACKUP",
          "Backup file does not match the Wardrobe backup schema",
          parsed.error.flatten()
        );
      }

      const payload = parsed.data;
      if (payload.schemaVersion > SCHEMA_VERSION) {
        return err(
          "SCHEMA_VERSION_MISMATCH",
          `Backup schema v${payload.schemaVersion} is newer than this app (v${SCHEMA_VERSION})`
        );
      }

      return ok({
        payload,
        username: payload.profile.username,
        displayName: payload.profile.displayName,
        organizationName: payload.organization.name,
        schemaVersion: payload.schemaVersion,
        exportedAt: payload.exportedAt,
        counts: {
          garments: payload.garments.filter((g) => g.deletedAt === null).length,
          outfits: payload.outfits.filter((o) => o.deletedAt === null).length,
          wearLogs: payload.wearLogs.filter((w) => w.deletedAt === null).length,
          colorProfiles: payload.colorProfiles.filter(
            (c) => c.deletedAt === null
          ).length,
        },
      });
    },

    async applyImport(
      payload: BackupPayload,
      mode: "replace_scope" | "merge" = "replace_scope"
    ) {
      return repos.backup.importBackup(payload, mode);
    },

    async resetWorkspace(): Promise<Result<void>> {
      return repos.backup.resetAll();
    },
  };
}
