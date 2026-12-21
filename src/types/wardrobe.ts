export type GarmentCategory =
  | "top"
  | "outerwear"
  | "bottom"
  | "socks"
  | "shoes"
  | "accessory";

export type GarmentTemplate =
  | "tee"
  | "shirt"
  | "jacket"
  | "blazer"
  | "pants"
  | "shorts"
  | "sneakers"
  | "formal-shoes"
  | "socks"
  | "accessory";

export type FitType = "slim" | "regular" | "relaxed" | "tailored";

export type TextureType =
  | "cotton"
  | "heavy-cotton"
  | "linen"
  | "denim"
  | "corduroy"
  | "suede"
  | "wool"
  | "twill"
  | "knit"
  | "leather";

export type AccessoryKind = "watch" | "belt" | "sunglasses" | "ring" | "chain";

export interface GarmentItem {
  id: string;
  name: string;
  category: GarmentCategory;
  template: GarmentTemplate;
  colorHex: string;
  colorName: string;
  fit: FitType;
  texture: TextureType;
  isGraphic: boolean;
  /** Shirts that can be worn standalone OR unbuttoned over a tee */
  canLayerOverTee?: boolean;
  /** 1 = Home/Lounge, 2 = Quick Errand, 3 = Casual/Friends, 4 = Smart Casual, 5 = Formal/Suit */
  formality: 1 | 2 | 3 | 4 | 5;
  /** Optional shared ID linking a stitched suit blazer + suit trousers */
  suitSetId?: string;
  accessoryKind?: AccessoryKind;
  lastWornAt?: string;
  wearCount: number;
  favorite?: boolean;
}

export interface OccasionConfig {
  id: string;
  label: string;
  description: string;
  minFormality: 1 | 2 | 3 | 4 | 5;
  maxFormality: 1 | 2 | 3 | 4 | 5;
  allowGraphic: boolean;
  allowShorts: boolean;
}

export interface MoodConfig {
  id: string;
  label: string;
  description: string;
  preferredContrast: "low" | "medium" | "high";
  preferredWarmth: "cool" | "neutral" | "warm" | "any";
  preferLayering: boolean;
}

export type OutfitRating = "love" | "ok" | "veto" | "unrated";

export interface OutfitSelection {
  topId: string | null;
  outerwearId: string | null;
  bottomId: string | null;
  socksId: string | null;
  shoesId: string | null;
  accessoryIds: string[];
  layeringOn: boolean;
}

export interface SavedOutfit {
  id: string;
  name: string;
  selection: OutfitSelection;
  occasionId: string;
  moodId: string;
  rating: OutfitRating;
  plannedDate?: string; // YYYY-MM-DD
  wornDates: string[];
  createdAt: string;
}

export interface OutfitEvaluation {
  score: number; // 0-100
  verdict: "Lock It In" | "Solid Choice" | "Bold Experiment" | "Think Twice";
  verdictTone: "emerald" | "sky" | "indigo" | "rose";
  harmonyLabel: string;
  psychologyRead: string;
  breakdown: {
    colorHarmony: number;
    textureAndFit: number;
    occasionMatch: number;
    moodAlignment: number;
  };
  warnings: string[];
  tips: string[];
  palette: { hex: string; label: string; weight: number }[];
  suggestedSocksId: string | null;
  suggestedShoesId: string | null;
  suggestedAccessoryIds: string[];
}
