import { z } from "zod";
import { HexColorSchema, IsoTimestampSchema, UuidSchema } from "./schemas";

/**
 * Full Professional Color Analysis Rulebook Schema (Zod-validated)
 * Strictly decoupled and OFF (`isEnabled: false`) until explicitly saved & activated.
 */

export const ContrastLevelSchema = z.enum([
  "low",
  "low_medium",
  "medium",
  "medium_high",
  "high",
]);
export type ContrastLevel = z.infer<typeof ContrastLevelSchema>;

export const MetalOptionSchema = z.enum([
  "gold",
  "brushed_gold",
  "brass",
  "bronze",
  "silver",
  "gunmetal",
  "matte_black",
]);
export type MetalOption = z.infer<typeof MetalOptionSchema>;

export const StylingOccasionSchema = z.enum([
  "home",
  "errand",
  "friends",
  "smart_casual",
  "serious",
  "evening",
]);
export type StylingOccasion = z.infer<typeof StylingOccasionSchema>;

export const OuterwearRuleSchema = z.enum(["none", "optional", "required"]);
export type OuterwearRule = z.infer<typeof OuterwearRuleSchema>;

export const RoomIntentSchema = z.enum([
  "auto",
  "authority",
  "warmth",
  "focus",
  "ease",
  "stand_out",
]);
export type RoomIntent = z.infer<typeof RoomIntentSchema>;

export const DressMeModeSchema = z.enum([
  "best_match",
  "balanced",
  "full_closet",
]);
export type DressMeMode = z.infer<typeof DressMeModeSchema>;

export const PersonaArchetypeIdSchema = z.enum([
  "quiet_executive",
  "warm_founder",
  "minimalist_precision",
  "creative_strategist",
  "relaxed_pragmatist",
  "creative_minimalist",
  "architectural_modern",
  "diplomatic_advisor",
  "academic_refined",
  "cultural_contemporary",
  "editorial_bold",
  "balanced_classic",
]);
export type PersonaArchetypeId = z.infer<typeof PersonaArchetypeIdSchema>;

export const CulturalContextSchema = z.enum([
  "global_minimalist",
  "western_corporate",
  "south_asian",
]);
export type CulturalContext = z.infer<typeof CulturalContextSchema>;

export const ClimateBiasSchema = z.enum(["mild", "hot_humid", "cold"]);
export type ClimateBias = z.infer<typeof ClimateBiasSchema>;

export const FaceShapeSchema = z.enum([
  "oval",
  "round",
  "oblong",
  "square",
  "unspecified",
]);
export type FaceShape = z.infer<typeof FaceShapeSchema>;

export const ProfileOverrideNotesSchema = z.object({
  belowWaistBlackAllowed: z.boolean().optional(),
  forceAllowIds: z.array(z.string()).optional(),
});
export type ProfileOverrideNotes = z.infer<typeof ProfileOverrideNotesSchema>;

export const PaletteSwatchSchema = z.object({
  name: z.string().trim().min(1).max(60),
  hex: HexColorSchema,
  approx: z.boolean().optional(),
});
export type PaletteSwatch = z.infer<typeof PaletteSwatchSchema>;

export const HardAvoidSwatchSchema = PaletteSwatchSchema.extend({
  reason: z.string().trim().min(1).max(160),
});
export type HardAvoidSwatch = z.infer<typeof HardAvoidSwatchSchema>;

export const OccasionRuleSchema = z.object({
  formalityRange: z.tuple([
    z.number().int().min(1).max(5),
    z.number().int().min(1).max(5),
  ]),
  outerwear: OuterwearRuleSchema,
  contrastBias: z.enum(["lower", "neutral", "higher"]).default("neutral"),
});
export type OccasionRule = z.infer<typeof OccasionRuleSchema>;

export const ColorProfileV2Schema = z.object({
  id: UuidSchema,
  organizationId: UuidSchema,
  userId: UuidSchema,
  isEnabled: z.boolean().default(false),
  consultantName: z.string().trim().max(80).default(""),
  agencyName: z.string().trim().max(80).default(""),
  seasonLabel: z.string().trim().min(1).max(60),
  axes: z.object({
    /** -1 (cool) to +1 (warm) */
    temperature: z.number().min(-1).max(1),
    /** OKLab/OKLCH lightness range [minL, maxL] in 0..1 */
    valueRange: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
    /** OKLCH chroma range [minC, maxC] in 0..0.4 */
    chromaRange: z.tuple([
      z.number().min(0).max(0.4),
      z.number().min(0).max(0.4),
    ]),
  }),
  contrastLevel: ContrastLevelSchema,
  palette: z.object({
    coreNeutrals: z.array(PaletteSwatchSchema),
    lightBases: z.array(PaletteSwatchSchema),
    powerAccents: z.array(PaletteSwatchSchema),
    hardAvoids: z.array(HardAvoidSwatchSchema),
  }),
  rules: z.object({
    strictNearFace: z.boolean().default(true),
    relaxedBelowWaist: z.boolean().default(true),
    metals: z.array(MetalOptionSchema),
    preferredLeathers: z.array(z.string().trim().min(1).max(40)),
    defaultTucked: z.boolean().default(false),
    preferLayering: z.boolean().default(true),
    consultantNotes: z.string().max(1000).default(""),
  }),
  occasionRules: z.record(StylingOccasionSchema, OccasionRuleSchema),
  /** Additive optional v2 scientific & contextual fields (safe defaults for v1 dossiers). */
  oliveFlag: z.boolean().optional().default(false),
  personaArchetype: PersonaArchetypeIdSchema.optional().default("balanced_classic"),
  culturalContext: CulturalContextSchema.optional().default("global_minimalist"),
  climateBias: ClimateBiasSchema.optional().default("mild"),
  faceShape: FaceShapeSchema.optional().default("unspecified"),
  overrideNotes: ProfileOverrideNotesSchema.optional().default({}),
  updatedAt: IsoTimestampSchema,
});
export type ColorProfileV2 = z.infer<typeof ColorProfileV2Schema>;

export const ColorProfileDossierSchema = z.object({
  format: z.enum(["wardrobe-color-profile", "drape-color-profile"]),
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  exportedAt: IsoTimestampSchema,
  profile: ColorProfileV2Schema,
});
export type ColorProfileDossier = z.infer<typeof ColorProfileDossierSchema>;

export const DEFAULT_OCCASION_RULES: Record<StylingOccasion, OccasionRule> = {
  home: { formalityRange: [1, 2], outerwear: "none", contrastBias: "lower" },
  errand: { formalityRange: [1, 3], outerwear: "optional", contrastBias: "neutral" },
  friends: { formalityRange: [2, 4], outerwear: "optional", contrastBias: "neutral" },
  smart_casual: { formalityRange: [3, 4], outerwear: "optional", contrastBias: "higher" },
  serious: { formalityRange: [4, 5], outerwear: "required", contrastBias: "higher" },
  evening: { formalityRange: [3, 5], outerwear: "optional", contrastBias: "higher" },
};

export interface SeasonPresetTemplate {
  id: string;
  label: string;
  family: "Spring" | "Summer" | "Autumn" | "Winter";
  axes: ColorProfileV2["axes"];
  contrastLevel: ContrastLevel;
  palette: ColorProfileV2["palette"];
  metals: MetalOption[];
  preferredLeathers: string[];
}

const AVOID_ICY_COOL: HardAvoidSwatch[] = [
  { name: "Icy Baby Blue", hex: "#BDD8EC", reason: "Too cool and pastel for warm depth" },
  { name: "Pale Mint", hex: "#BCE3D2", reason: "Washes out warm undertones" },
  { name: "Cool Light Grey", hex: "#C8CDD3", reason: "Appears flat and sterile near face" },
  { name: "Neon Lime", hex: "#A8F02B", reason: "Overpowers natural harmony" },
];

const AVOID_WARM_EARTH: HardAvoidSwatch[] = [
  { name: "Warm Camel", hex: "#C29560", reason: "Clashes with cool undertone" },
  { name: "Rust Orange", hex: "#A94F2A", reason: "Creates harsh yellow cast near face" },
  { name: "Mustard Yellow", hex: "#C49A2E", reason: "Overly warm for cool complexion" },
];

const AVOID_HARSH_DARK: HardAvoidSwatch[] = [
  { name: "Jet Black", hex: "#111214", reason: "Too heavy for light delicate value" },
  { name: "Heavy Charcoal", hex: "#282A2E", reason: "Overpowers light coloring" },
];

const AVOID_LOUD_NEON: HardAvoidSwatch[] = [
  { name: "Electric Magenta", hex: "#E0268B", reason: "Too saturated for muted harmony" },
  { name: "Neon Cyan", hex: "#18D8E6", reason: "Overpowers soft natural chroma" },
];

/**
 * 12-Season Scientific Starting Templates.
 * Strictly editable blueprints inside the Consultant Intake Builder.
 * Nothing is auto-enabled until explicitly saved & activated.
 */
export const TWELVE_SEASON_PRESETS: SeasonPresetTemplate[] = [
  {
    id: "deep_autumn",
    label: "Deep Autumn",
    family: "Autumn",
    axes: { temperature: 0.6, valueRange: [0.22, 0.88], chromaRange: [0.03, 0.14] },
    contrastLevel: "medium_high",
    palette: {
      coreNeutrals: [
        { name: "Espresso Brown", hex: "#3B2820", approx: true },
        { name: "Charcoal Grey", hex: "#34373B", approx: true },
        { name: "Deep Navy", hex: "#1F2B3E", approx: true },
        { name: "Sand / Beige", hex: "#C8B89E", approx: true },
        { name: "Warm Taupe / Stone", hex: "#A89B8B", approx: true },
      ],
      lightBases: [
        { name: "Warm Cream", hex: "#EFE7DA", approx: true },
        { name: "Ivory / Off-White", hex: "#F2ECE1", approx: true },
      ],
      powerAccents: [
        { name: "Olive Green", hex: "#525B40", approx: true },
        { name: "Forest Green", hex: "#284034", approx: true },
        { name: "Deep Burgundy", hex: "#5B2331", approx: true },
        { name: "Rust / Terracotta", hex: "#8D462F", approx: true },
        { name: "Deep Teal", hex: "#1F4B52", approx: true },
      ],
      hardAvoids: [
        { name: "Icy Baby Blue", hex: "#BBD4E8", reason: "Cool undertone washes out golden-olive skin", approx: true },
        { name: "Pastel Lavender", hex: "#CBC2DA", reason: "Too cool and pale; reduces natural facial contrast", approx: true },
        { name: "Pale Mint", hex: "#CBE3D6", reason: "Reads chalky against warm medium skin", approx: true },
        { name: "Cool Light Grey", hex: "#C2C6CC", reason: "Looks flat and can emphasize dullness near face", approx: true },
        { name: "Neon Shades", hex: "#39FF14", reason: "Excessive chroma overpowers natural features", approx: true },
      ],
    },
    metals: ["matte_black", "gunmetal", "bronze", "brushed_gold"],
    preferredLeathers: ["espresso", "dark_brown", "tan", "cognac", "off_white"],
  },
  {
    id: "true_autumn",
    label: "True Autumn",
    family: "Autumn",
    axes: { temperature: 0.85, valueRange: [0.28, 0.82], chromaRange: [0.04, 0.18] },
    contrastLevel: "medium",
    palette: {
      coreNeutrals: [
        { name: "Dark Chocolate", hex: "#4B3527" },
        { name: "Moss Olive", hex: "#545E3E" },
        { name: "Warm Taupe", hex: "#8B7B69" },
      ],
      lightBases: [
        { name: "Ecru", hex: "#EFE6D5" },
        { name: "Sand", hex: "#D1BFA0" },
      ],
      powerAccents: [
        { name: "Terracotta", hex: "#A45333" },
        { name: "Deep Mustard", hex: "#9B7B2E" },
        { name: "Warm Teal", hex: "#2B5B5E" },
      ],
      hardAvoids: AVOID_ICY_COOL,
    },
    metals: ["gold", "brass"],
    preferredLeathers: ["Cognac", "Chestnut", "Tan Suede"],
  },
  {
    id: "soft_autumn",
    label: "Soft Autumn",
    family: "Autumn",
    axes: { temperature: 0.35, valueRange: [0.35, 0.85], chromaRange: [0.01, 0.11] },
    contrastLevel: "low",
    palette: {
      coreNeutrals: [
        { name: "Soft Taupe", hex: "#887D72" },
        { name: "Sage Olive", hex: "#67725E" },
        { name: "Muted Cocoa", hex: "#6B5648" },
      ],
      lightBases: [
        { name: "Oatmeal", hex: "#E5DDD0" },
        { name: "Warm Greige", hex: "#CFC7BC" },
      ],
      powerAccents: [
        { name: "Muted Terracotta", hex: "#9B624E" },
        { name: "Dusty Teal", hex: "#47696B" },
      ],
      hardAvoids: AVOID_LOUD_NEON,
    },
    metals: ["brass", "gold"],
    preferredLeathers: ["Sand Suede", "Muted Brown"],
  },
  {
    id: "deep_winter",
    label: "Deep Winter",
    family: "Winter",
    axes: { temperature: -0.45, valueRange: [0.12, 0.92], chromaRange: [0.01, 0.2] },
    contrastLevel: "high",
    palette: {
      coreNeutrals: [
        { name: "Obsidian Black", hex: "#141517" },
        { name: "Charcoal", hex: "#2B2E34" },
        { name: "Midnight Navy", hex: "#192236" },
      ],
      lightBases: [
        { name: "Crisp White", hex: "#F4F5F6" },
        { name: "Cool Stone", hex: "#C8CDD4" },
      ],
      powerAccents: [
        { name: "Oxblood", hex: "#5A1F2D" },
        { name: "Emerald Pine", hex: "#194338" },
        { name: "Deep Plum", hex: "#3E2645" },
      ],
      hardAvoids: AVOID_WARM_EARTH,
    },
    metals: ["silver", "gunmetal"],
    preferredLeathers: ["Black", "Cordovan", "Cool Espresso"],
  },
  {
    id: "true_winter",
    label: "True Winter",
    family: "Winter",
    axes: { temperature: -0.85, valueRange: [0.12, 0.96], chromaRange: [0.01, 0.24] },
    contrastLevel: "high",
    palette: {
      coreNeutrals: [
        { name: "Pure Black", hex: "#121315" },
        { name: "Slate Charcoal", hex: "#323741" },
        { name: "True Navy", hex: "#1B2A4A" },
      ],
      lightBases: [
        { name: "Optic White", hex: "#F7F8FA" },
        { name: "Ice Grey", hex: "#D5D9E0" },
      ],
      powerAccents: [
        { name: "Cobalt", hex: "#1E4B94" },
        { name: "True Crimson", hex: "#8B1F34" },
      ],
      hardAvoids: AVOID_WARM_EARTH,
    },
    metals: ["silver", "gunmetal"],
    preferredLeathers: ["Black", "Slate"],
  },
  {
    id: "bright_winter",
    label: "Bright Winter",
    family: "Winter",
    axes: { temperature: -0.45, valueRange: [0.14, 0.96], chromaRange: [0.03, 0.26] },
    contrastLevel: "high",
    palette: {
      coreNeutrals: [
        { name: "Black", hex: "#141517" },
        { name: "Clean Navy", hex: "#1A2B4C" },
        { name: "Graphite", hex: "#3D424C" },
      ],
      lightBases: [
        { name: "Pure White", hex: "#F6F7F8" },
        { name: "Cool Silver", hex: "#CFD4DC" },
      ],
      powerAccents: [
        { name: "Sapphire", hex: "#1C53A8" },
        { name: "Jewel Teal", hex: "#176B78" },
      ],
      hardAvoids: AVOID_WARM_EARTH,
    },
    metals: ["silver", "gunmetal"],
    preferredLeathers: ["Black", "Navy"],
  },
  {
    id: "soft_summer",
    label: "Soft Summer",
    family: "Summer",
    axes: { temperature: -0.35, valueRange: [0.36, 0.88], chromaRange: [0.01, 0.1] },
    contrastLevel: "low",
    palette: {
      coreNeutrals: [
        { name: "Dusty Slate", hex: "#545C68" },
        { name: "Soft Navy", hex: "#344256" },
        { name: "Cool Taupe", hex: "#868280" },
      ],
      lightBases: [
        { name: "Soft White", hex: "#ECEEEF" },
        { name: "Fog Grey", hex: "#CDD1D6" },
      ],
      powerAccents: [
        { name: "Eucalyptus", hex: "#5C7973" },
        { name: "Dusty Mauve", hex: "#7C5F6B" },
      ],
      hardAvoids: AVOID_LOUD_NEON,
    },
    metals: ["silver", "gunmetal"],
    preferredLeathers: ["Cool Taupe", "Soft Charcoal"],
  },
  {
    id: "true_summer",
    label: "True Summer",
    family: "Summer",
    axes: { temperature: -0.75, valueRange: [0.32, 0.9], chromaRange: [0.02, 0.14] },
    contrastLevel: "medium",
    palette: {
      coreNeutrals: [
        { name: "Steel Navy", hex: "#2E3E56" },
        { name: "Pewter Grey", hex: "#5C6470" },
      ],
      lightBases: [
        { name: "Alabaster", hex: "#EFF1F4" },
        { name: "Dove Grey", hex: "#C6CCD4" },
      ],
      powerAccents: [
        { name: "Slate Blue", hex: "#4D6D8C" },
        { name: "Cool Berry", hex: "#7A3B52" },
      ],
      hardAvoids: AVOID_WARM_EARTH,
    },
    metals: ["silver"],
    preferredLeathers: ["Cool Grey", "Dark Navy", "Black"],
  },
  {
    id: "light_summer",
    label: "Light Summer",
    family: "Summer",
    axes: { temperature: -0.35, valueRange: [0.5, 0.95], chromaRange: [0.01, 0.12] },
    contrastLevel: "low",
    palette: {
      coreNeutrals: [
        { name: "Blue Grey", hex: "#748192" },
        { name: "Soft Stone", hex: "#ACAAB0" },
      ],
      lightBases: [
        { name: "Mist White", hex: "#F2F4F6" },
        { name: "Pale Grey", hex: "#D9DDE2" },
      ],
      powerAccents: [
        { name: "Chambray", hex: "#6E8FAD" },
        { name: "Soft Sage", hex: "#7E9A92" },
      ],
      hardAvoids: AVOID_HARSH_DARK,
    },
    metals: ["silver"],
    preferredLeathers: ["Stone", "Light Taupe"],
  },
  {
    id: "light_spring",
    label: "Light Spring",
    family: "Spring",
    axes: { temperature: 0.45, valueRange: [0.52, 0.95], chromaRange: [0.02, 0.15] },
    contrastLevel: "low",
    palette: {
      coreNeutrals: [
        { name: "Light Khaki", hex: "#B9A98E" },
        { name: "Warm Sand", hex: "#C9BBA3" },
      ],
      lightBases: [
        { name: "Ivory", hex: "#F6F1E6" },
        { name: "Soft Cream", hex: "#EFE7D8" },
      ],
      powerAccents: [
        { name: "Soft Chambray", hex: "#6C8FA8" },
        { name: "Warm Sage", hex: "#829A78" },
      ],
      hardAvoids: AVOID_HARSH_DARK,
    },
    metals: ["gold"],
    preferredLeathers: ["Natural Tan", "Sand Suede"],
  },
  {
    id: "true_spring",
    label: "True Spring",
    family: "Spring",
    axes: { temperature: 0.85, valueRange: [0.38, 0.92], chromaRange: [0.04, 0.2] },
    contrastLevel: "medium",
    palette: {
      coreNeutrals: [
        { name: "Camel", hex: "#A58158" },
        { name: "Warm Navy", hex: "#283A52" },
      ],
      lightBases: [
        { name: "Warm Ivory", hex: "#F4ECD9" },
        { name: "Linen Beige", hex: "#D6C5A5" },
      ],
      powerAccents: [
        { name: "Warm Green", hex: "#3E6B48" },
        { name: "Coral Rust", hex: "#B85C42" },
      ],
      hardAvoids: AVOID_ICY_COOL,
    },
    metals: ["gold", "brass"],
    preferredLeathers: ["Tan", "Honey Cognac"],
  },
  {
    id: "bright_spring",
    label: "Bright Spring",
    family: "Spring",
    axes: { temperature: 0.45, valueRange: [0.24, 0.94], chromaRange: [0.04, 0.24] },
    contrastLevel: "high",
    palette: {
      coreNeutrals: [
        { name: "Dark Navy", hex: "#1E2D45" },
        { name: "Warm Charcoal", hex: "#333333" },
      ],
      lightBases: [
        { name: "Warm White", hex: "#F6F3EC" },
        { name: "Light Stone", hex: "#D7D2C8" },
      ],
      powerAccents: [
        { name: "Clear Teal", hex: "#1F6E78" },
        { name: "Warm Terracotta", hex: "#B04E35" },
      ],
      hardAvoids: AVOID_LOUD_NEON,
    },
    metals: ["gold", "brass"],
    preferredLeathers: ["Cognac", "Dark Brown"],
  },
];
