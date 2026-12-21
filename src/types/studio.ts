export type GarmentSlot = "base" | "outer" | "bottom" | "belt" | "footwear";

export type ClosetCategory = "outer" | "tops" | "bottoms" | "shoes";

export type ClosetTemplate =
  | "tee"
  | "shirt"
  | "jacket"
  | "blazer"
  | "pants"
  | "shorts"
  | "sneakers"
  | "formal-shoes";

export type FitKind = "slim" | "regular" | "relaxed" | "tailored";

export type FabricId =
  | "heavy-cotton"
  | "brushed-suede"
  | "crisp-linen"
  | "wool-twill"
  | "corduroy"
  | "full-grain-leather";

export type CameraPresetId = "upper" | "full" | "back" | "detail";

export type LightingPresetId = "neutral" | "daylight" | "cafe" | "rim";

export type OccasionId = "home" | "errand" | "friends" | "serious";

export interface FabricPreset {
  id: FabricId;
  label: string;
  roughness: number;
  sheen: number;
  sheenRoughness: number;
  weaveScale: number;
  bumpScale: number;
  metalness: number;
}

export interface SlotState {
  colorHex: string;
  fabricId: FabricId;
  roughness: number;
  sheen: number;
  sheenRoughness: number;
  weaveScale: number;
  visible: boolean;
  locked: boolean;
}

export interface MaterialRegistryEntry {
  name: string;
  slot: GarmentSlot;
  isCloth: boolean;
}

export interface SeasonShade {
  name: string;
  hex: string;
  note?: string;
  reason?: string;
}

export interface ColorSeasonConfig {
  id: string;
  clientName: string;
  season: string;
  clientProfile: string;
  bestShades: SeasonShade[];
  avoidShades: SeasonShade[];
}

export interface ClosetItem {
  id: string;
  name: string;
  category: ClosetCategory;
  colorHex: string;
  colorName: string;
  fabricId: FabricId;
  fit: FitKind;
  occasions: OccasionId[];
  price?: number;
  wearDates: string[]; // YYYY-MM-DD
  createdAt: string;
  template: ClosetTemplate;
  modelUrl?: string;
  photoDataUrl?: string;
  materialOverrides?: {
    roughness: number;
    sheen: number;
    sheenRoughness: number;
    weaveScale: number;
  };
  isGraphic?: boolean;
}

export interface OutfitBoard {
  outerId: string | null;
  topId: string;
  bottomId: string;
  shoesId: string;
}

export interface SavedOutfitRecord {
  id: string;
  name: string;
  occasionId: OccasionId;
  board: OutfitBoard;
  createdAt: string;
}

export interface VetoedComboRecord {
  id: string;
  signature: string;
  board: OutfitBoard;
  createdAt: string;
}

export interface CalendarEntry {
  date: string; // YYYY-MM-DD
  occasionId: OccasionId;
  board: OutfitBoard;
  status: "worn" | "planned";
  note?: string;
}
