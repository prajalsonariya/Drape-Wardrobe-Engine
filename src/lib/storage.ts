import {
  DEFAULT_MOODS,
  DEFAULT_OCCASIONS,
  SEED_SAVED_OUTFITS,
  SEED_WARDROBE,
} from "@/data/seedData";
import {
  GarmentItem,
  MoodConfig,
  OccasionConfig,
  SavedOutfit,
} from "@/types/wardrobe";

/**
 * Local-First Storage Adapter (Alpha Build)
 * Structured cleanly so swapping to Supabase later only requires replacing these functions.
 */

const KEYS = {
  items: "wardrobe_alpha_items_v1",
  outfits: "wardrobe_alpha_outfits_v1",
  occasions: "wardrobe_alpha_occasions_v1",
  moods: "wardrobe_alpha_moods_v1",
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export const wardrobeStore = {
  loadItems: (): GarmentItem[] => safeRead(KEYS.items, SEED_WARDROBE),
  saveItems: (items: GarmentItem[]) => safeWrite(KEYS.items, items),

  loadOutfits: (): SavedOutfit[] => safeRead(KEYS.outfits, SEED_SAVED_OUTFITS),
  saveOutfits: (outfits: SavedOutfit[]) => safeWrite(KEYS.outfits, outfits),

  loadOccasions: (): OccasionConfig[] =>
    safeRead(KEYS.occasions, DEFAULT_OCCASIONS),
  saveOccasions: (occasions: OccasionConfig[]) =>
    safeWrite(KEYS.occasions, occasions),

  loadMoods: (): MoodConfig[] => safeRead(KEYS.moods, DEFAULT_MOODS),
  saveMoods: (moods: MoodConfig[]) => safeWrite(KEYS.moods, moods),

  resetAll: () => {
    if (typeof window === "undefined") return;
    Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
  },
};
