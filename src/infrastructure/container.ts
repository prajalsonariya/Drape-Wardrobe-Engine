import { GARMENT_TEMPLATES } from "@/config/assetTemplates";
import { RepositoryBundle, StorageDriver } from "@/core/ports/repositories";
import { createProfileService } from "@/core/services/profileService";
import { createWardrobeService } from "@/core/services/wardrobeService";
import { createBackupService } from "@/core/services/backupService";
import {
  KvDriver,
  createDefaultBrowserKvDriver,
} from "@/infrastructure/storage/local/kvDriver";
import { createLocalRepositories } from "@/infrastructure/storage/local/localRepositories";
import { logger } from "@/core/domain/result";

const VALID_TEMPLATE_IDS = new Set(GARMENT_TEMPLATES.map((t) => t.id));

export interface AppServices {
  driver: StorageDriver;
  repos: RepositoryBundle;
  profiles: ReturnType<typeof createProfileService>;
  wardrobe: ReturnType<typeof createWardrobeService>;
  backup: ReturnType<typeof createBackupService>;
}

/**
 * Composition root factory. Tests pass a `MemoryKvDriver` directly;
 * browsers use IndexedDB with automatic `localStorage` fallback.
 */
export function createAppServices(kvDriver?: KvDriver): AppServices {
  const configuredDriver: StorageDriver =
    process.env.NEXT_PUBLIC_STORAGE_DRIVER === "supabase"
      ? "supabase"
      : "local";

  if (configuredDriver === "supabase") {
    logger.warn(
      "container",
      "NEXT_PUBLIC_STORAGE_DRIVER=supabase is not yet wired; falling back to local driver."
    );
  }

  const repos = createLocalRepositories(
    kvDriver ?? createDefaultBrowserKvDriver()
  );

  return {
    driver: "local",
    repos,
    profiles: createProfileService(repos),
    wardrobe: createWardrobeService(repos, VALID_TEMPLATE_IDS),
    backup: createBackupService(repos),
  };
}

let browserSingleton: AppServices | null = null;

export function getAppServices(): AppServices {
  if (!browserSingleton) {
    browserSingleton = createAppServices();
  }
  return browserSingleton;
}
