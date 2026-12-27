import { z } from "zod";

/**
 * Current persisted workspace schema version.
 * Bump only when adding a corresponding step in `migrations.ts`.
 */
export const SCHEMA_VERSION = 1 as const;

// --- Shared Value Objects ---

export const UuidSchema = z.string().uuid();

export const IsoTimestampSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid ISO-8601 timestamp");

export const HexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Expected 6-digit hex color (e.g. #4A3326)")
  .transform((v) => v.toUpperCase());

export const UsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Username must be at least 2 characters")
  .max(32, "Username must be at most 32 characters")
  .regex(
    /^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$/,
    "Use lowercase letters, numbers, hyphens, or underscores"
  );

export const CurrencyCodeSchema = z.enum(["INR", "USD", "EUR", "GBP"]);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const SyncStatusSchema = z.enum(["local", "pending", "synced"]);
export type SyncStatus = z.infer<typeof SyncStatusSchema>;

export const UserRoleSchema = z.enum(["owner", "consultant", "client"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const GarmentSlotSchema = z.enum([
  "outer",
  "mid",
  "base",
  "tie",
  "bottom",
  "shoes",
]);
export type GarmentSlotDomain = z.infer<typeof GarmentSlotSchema>;

export const OuterStateSchema = z.enum(["open", "closed"]);
export type OuterStateDomain = z.infer<typeof OuterStateSchema>;

export const OwnershipStatusSchema = z.enum(["owned", "wishlist"]);
export type OwnershipStatus = z.infer<typeof OwnershipStatusSchema>;

export const SoleToneSchema = z.enum(["white", "cream", "gum", "tonal"]);
export type SoleToneDomain = z.infer<typeof SoleToneSchema>;

export const TextureTypeSchema = z.enum(["plain", "textured"]);
export type TextureTypeDomain = z.infer<typeof TextureTypeSchema>;

export const FabricFinishSchema = z.enum(["matte", "textured", "satin", "gloss"]);
export type FabricFinish = z.infer<typeof FabricFinishSchema>;

export const FabricWeightSchema = z.enum(["light", "medium", "heavy"]);
export type FabricWeight = z.infer<typeof FabricWeightSchema>;

export const GarmentPatternSchema = z.enum([
  "plain",
  "micro_check",
  "striped",
  "graphic",
]);
export type GarmentPattern = z.infer<typeof GarmentPatternSchema>;

export const CollarTypeSchema = z.enum([
  "crew",
  "v_neck",
  "point",
  "spread",
  "button_down",
  "mandarin",
  "polo",
  "lapel",
  "none",
]);
export type CollarType = z.infer<typeof CollarTypeSchema>;

export const HardwareMetalSchema = z.enum([
  "matte_black",
  "gunmetal",
  "bronze",
  "brushed_gold",
  "gold",
  "brass",
  "silver",
  "none",
]);
export type HardwareMetal = z.infer<typeof HardwareMetalSchema>;

export const GarmentConditionSchema = z.enum(["pristine", "good", "worn"]);
export type GarmentCondition = z.infer<typeof GarmentConditionSchema>;

export const StylingPreferenceSchema = z.enum([
  "auto",
  "solo_ok",
  "prefer_jacket",
]);
export type StylingPreference = z.infer<typeof StylingPreferenceSchema>;

// --- Audit / Sync Metadata (present on all mutable domain records) ---

export const AuditMetaSchema = z.object({
  createdAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
  deletedAt: IsoTimestampSchema.nullable(),
  revision: z.number().int().min(1),
  syncStatus: SyncStatusSchema,
});
export type AuditMeta = z.infer<typeof AuditMetaSchema>;

export const TenantScopeSchema = z.object({
  organizationId: UuidSchema,
  userId: UuidSchema,
});
export type TenantScope = z.infer<typeof TenantScopeSchema>;

// --- Core Entities ---

export const OrganizationSchema = z
  .object({
    id: UuidSchema,
    name: z.string().trim().min(1).max(80),
    slug: UsernameSchema,
    branding: z
      .object({
        displayTitle: z.string().trim().min(1).max(40).default("Drape"),
        accentHex: HexColorSchema.optional(),
      })
      .default({ displayTitle: "Drape" }),
  })
  .merge(AuditMetaSchema);
export type Organization = z.infer<typeof OrganizationSchema>;

/**
 * Strictly ZERO passwords, PINs, or fake crypto/hashing stored anywhere.
 * `externalAuthId` is reserved solely for future Supabase Auth / OIDC adapters.
 */
export const UserProfileSchema = z
  .object({
    id: UuidSchema,
    organizationId: UuidSchema,
    username: UsernameSchema,
    displayName: z.string().trim().min(1).max(60),
    role: UserRoleSchema,
    externalAuthId: z.string().nullable(),
    activeColorProfileId: UuidSchema.nullable(),
  })
  .merge(AuditMetaSchema);
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const AssetTemplateSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  slot: GarmentSlotSchema,
  formality: z.number().int().min(1).max(5),
  textureType: TextureTypeSchema,
  suitSetId: z.string().nullable(),
});
export type AssetTemplate = z.infer<typeof AssetTemplateSchema>;

export const GarmentItemSchema = z
  .object({
    id: UuidSchema,
    organizationId: UuidSchema,
    ownerUserId: UuidSchema,
    name: z.string().trim().min(1).max(100),
    slot: GarmentSlotSchema,
    templateId: z.string().min(1),
    hex: HexColorSchema,
    status: OwnershipStatusSchema,
    notes: z.string().max(500).optional(),
    /** Stored cleanly as integer minor units (e.g., paise/cents). */
    priceMinor: z.number().int().nonnegative().nullable(),
    currency: CurrencyCodeSchema,
    /** Additive optional v2 garment metadata (zero breakage for existing v1 closets). */
    fabricFinish: FabricFinishSchema.optional(),
    fabricWeight: FabricWeightSchema.optional(),
    pattern: GarmentPatternSchema.optional(),
    collarType: CollarTypeSchema.optional(),
    hardwareMetal: HardwareMetalSchema.optional(),
    condition: GarmentConditionSchema.optional(),
    stylingPreference: StylingPreferenceSchema.optional(),
  })
  .merge(AuditMetaSchema);
export type GarmentItem = z.infer<typeof GarmentItemSchema>;

export const OutfitSchema = z
  .object({
    id: UuidSchema,
    organizationId: UuidSchema,
    ownerUserId: UuidSchema,
    name: z.string().trim().min(1).max(100),
    outerItemId: UuidSchema.nullable(),
    outerState: OuterStateSchema,
    midItemId: UuidSchema.nullable(),
    baseItemId: UuidSchema.nullable(),
    baseTucked: z.boolean(),
    tieItemId: UuidSchema.nullable(),
    bottomItemId: UuidSchema.nullable(),
    shoesItemId: UuidSchema.nullable(),
    soleTone: SoleToneSchema,
  })
  .merge(AuditMetaSchema);
export type Outfit = z.infer<typeof OutfitSchema>;

export const WearLogSchema = z
  .object({
    id: UuidSchema,
    organizationId: UuidSchema,
    ownerUserId: UuidSchema,
    outfitId: UuidSchema.nullable(),
    garmentItemIds: z.array(UuidSchema),
    wornOnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD"),
    note: z.string().max(300).optional(),
  })
  .merge(AuditMetaSchema);
export type WearLog = z.infer<typeof WearLogSchema>;

/**
 * Decoupled and OFF/null by default so Library and + Add Piece stay strictly neutral.
 */
export const ColorProfileSchema = z
  .object({
    id: UuidSchema,
    organizationId: UuidSchema,
    ownerUserId: UuidSchema,
    label: z.string().trim().min(1).max(60),
    season: z.string().trim().min(1).max(60),
    preferredHexes: z.array(HexColorSchema),
    avoidHexes: z.array(HexColorSchema),
    notes: z.string().max(500).optional(),
  })
  .merge(AuditMetaSchema);
export type ColorProfile = z.infer<typeof ColorProfileSchema>;

export const SessionSchema = z.object({
  mode: z.enum(["local", "remote"]),
  organizationId: UuidSchema,
  userId: UuidSchema,
  establishedAt: IsoTimestampSchema,
});
export type Session = z.infer<typeof SessionSchema>;

// --- Persisted Local Database Envelope ---

export const LocalDatabaseSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  organizations: z.array(OrganizationSchema),
  profiles: z.array(UserProfileSchema),
  garments: z.array(GarmentItemSchema),
  outfits: z.array(OutfitSchema),
  wearLogs: z.array(WearLogSchema),
  colorProfiles: z.array(ColorProfileSchema),
  session: SessionSchema.nullable(),
});
export type LocalDatabase = z.infer<typeof LocalDatabaseSchema>;

// --- Export / Import Backup Envelope ---

export const BackupPayloadSchema = z.object({
  format: z.literal("wardrobe-backup"),
  schemaVersion: z.number().int().min(1),
  exportedAt: IsoTimestampSchema,
  organization: OrganizationSchema,
  profile: UserProfileSchema,
  garments: z.array(GarmentItemSchema),
  outfits: z.array(OutfitSchema),
  wearLogs: z.array(WearLogSchema),
  colorProfiles: z.array(ColorProfileSchema),
});
export type BackupPayload = z.infer<typeof BackupPayloadSchema>;
