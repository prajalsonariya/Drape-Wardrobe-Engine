import {
  BackupPayload,
  ColorProfile,
  GarmentItem,
  Organization,
  Outfit,
  Session,
  TenantScope,
  UserProfile,
  WearLog,
} from "@/core/domain/schemas";
import { Result } from "@/core/domain/result";

/**
 * Storage driver selection contract.
 * Swap `"local"` for `"supabase"` in `.env` when remote adapters are plugged in.
 */
export type StorageDriver = "local" | "supabase";

export interface StorageConfig {
  driver: StorageDriver;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}

export interface ListOptions {
  includeDeleted?: boolean;
}

export interface AuthSessionPort {
  getSession(): Promise<Result<Session | null>>;
  setSession(session: Session | null): Promise<Result<void>>;
  clearSession(): Promise<Result<void>>;
}

export interface OrganizationRepository {
  listAll(): Promise<Result<Organization[]>>;
  getById(id: string): Promise<Result<Organization | null>>;
  upsert(org: Organization): Promise<Result<Organization>>;
}

export interface ProfileRepository {
  listByOrganization(
    organizationId: string,
    options?: ListOptions
  ): Promise<Result<UserProfile[]>>;
  listAll(options?: ListOptions): Promise<Result<UserProfile[]>>;
  getById(id: string): Promise<Result<UserProfile | null>>;
  findByUsername(
    organizationId: string,
    username: string
  ): Promise<Result<UserProfile | null>>;
  upsert(profile: UserProfile): Promise<Result<UserProfile>>;
}

/**
 * Every tenant/user-owned data repository method requires explicit `scope`.
 * This mirrors Postgres Row-Level Security (`organization_id`, `owner_user_id`).
 */
export interface GarmentRepository {
  list(
    scope: TenantScope,
    options?: ListOptions
  ): Promise<Result<GarmentItem[]>>;
  getById(
    scope: TenantScope,
    id: string
  ): Promise<Result<GarmentItem | null>>;
  upsert(scope: TenantScope, item: GarmentItem): Promise<Result<GarmentItem>>;
  softDelete(scope: TenantScope, id: string): Promise<Result<void>>;
}

export interface OutfitRepository {
  list(scope: TenantScope, options?: ListOptions): Promise<Result<Outfit[]>>;
  getById(scope: TenantScope, id: string): Promise<Result<Outfit | null>>;
  upsert(scope: TenantScope, outfit: Outfit): Promise<Result<Outfit>>;
  softDelete(scope: TenantScope, id: string): Promise<Result<void>>;
}

export interface WearLogRepository {
  list(scope: TenantScope, options?: ListOptions): Promise<Result<WearLog[]>>;
  upsert(scope: TenantScope, log: WearLog): Promise<Result<WearLog>>;
  softDelete(scope: TenantScope, id: string): Promise<Result<void>>;
}

export interface ColorProfileRepository {
  list(
    scope: TenantScope,
    options?: ListOptions
  ): Promise<Result<ColorProfile[]>>;
  getById(
    scope: TenantScope,
    id: string
  ): Promise<Result<ColorProfile | null>>;
  upsert(
    scope: TenantScope,
    profile: ColorProfile
  ): Promise<Result<ColorProfile>>;
  softDelete(scope: TenantScope, id: string): Promise<Result<void>>;
}

export interface BackupRepository {
  exportScope(scope: TenantScope): Promise<Result<BackupPayload>>;
  importBackup(
    payload: BackupPayload,
    mode: "replace_scope" | "merge"
  ): Promise<Result<{ garments: number; outfits: number; wearLogs: number }>>;
  resetAll(): Promise<Result<void>>;
}

export interface RepositoryBundle {
  session: AuthSessionPort;
  organizations: OrganizationRepository;
  profiles: ProfileRepository;
  garments: GarmentRepository;
  outfits: OutfitRepository;
  wearLogs: WearLogRepository;
  colorProfiles: ColorProfileRepository;
  backup: BackupRepository;
}
