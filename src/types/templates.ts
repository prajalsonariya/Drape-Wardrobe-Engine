export type GarmentKey =
  | "outer"
  | "mid"
  | "base"
  | "tie"
  | "bottom"
  | "belt"
  | "shoes";

export type PrimaryGarmentTab =
  | "outer"
  | "mid"
  | "base"
  | "tie"
  | "bottom"
  | "shoes";

export type OuterState = "open" | "closed";

export type TextureType = "plain" | "textured";

export type ViewMode = "outfit" | "solo";

export type SoleTone = "cream" | "white" | "gum" | "tonal";

export const SOLE_TONE_HEX: Record<SoleTone, string> = {
  cream: "#E8E1D4",
  white: "#F4F3F0",
  gum: "#9E7852",
  tonal: "",
};

export type StudioAssetKey =
  // Root / Overshirt / Base / Chinos / Sneakers
  | "jacket_back"
  | "jacket_front"
  | "jacket_original"
  | "jacket_closed_front"
  | "tshirt_layered"
  | "tshirt_original"
  | "tshirt_crewneck"
  | "pants_back"
  | "pants_front"
  | "pants_original"
  | "shoes"
  // Wave 1
  | "shorts_back"
  | "shorts_front"
  | "shorts_original"
  | "blazer_open_back"
  | "blazer_open_front"
  | "blazer_open_original"
  | "blazer_closed_back"
  | "blazer_closed_front"
  | "blazer_closed_original"
  | "formal_shirt"
  | "formal_shirt_under"
  | "linen_shirt"
  | "necktie"
  | "oxford_shoes"
  | "penny_loafers"
  // Wave 2
  | "chelsea_boots"
  | "slides"
  | "zip_open_back"
  | "zip_open_front"
  | "zip_open_original"
  | "zip_closed_back"
  | "zip_closed_front"
  | "zip_closed_original"
  | "crewneck_back"
  | "crewneck_front"
  | "crewneck_original"
  | "jeans_back"
  | "jeans_front"
  | "jeans_original"
  | "oxford_shirt"
  | "polo_shirt"
  | "waistcoat_back"
  | "waistcoat_front"
  | "waistcoat_original"
  // Wave 3
  | "db_coat_closed_back"
  | "db_coat_closed_front"
  | "db_coat_closed_original"
  | "mandarin_shirt"
  | "overcoat_back"
  | "overcoat_front"
  | "overcoat_original"
  // Optional masks / belt
  | "shoes_sole"
  | "jacket_buttons"
  | "belt_layer";

export const DEFAULT_STUDIO_ASSETS: Partial<Record<StudioAssetKey, string>> = {
  // Root
  jacket_back: "/garments/studio/jacket_back.png",
  jacket_front: "/garments/studio/jacket_front.png",
  jacket_original: "/garments/studio/jacket_original.png",
  jacket_closed_front: "/garments/studio/jacket_closed_front.png",
  tshirt_layered: "/garments/studio/tshirt_layered.png",
  tshirt_original: "/garments/studio/tshirt_original.png",
  tshirt_crewneck: "/garments/studio/tshirt_crewneck.png",
  pants_back: "/garments/studio/pants_back.png",
  pants_front: "/garments/studio/pants_front.png",
  pants_original: "/garments/studio/pants_original.png",
  shoes: "/garments/studio/shoes.png",
  // Wave 1
  shorts_back: "/garments/studio/shorts_back.png",
  shorts_front: "/garments/studio/shorts_front.png",
  shorts_original: "/garments/studio/shorts_original.png",
  blazer_open_back: "/garments/studio/blazer_open_back.png",
  blazer_open_front: "/garments/studio/blazer_open_front.png",
  blazer_open_original: "/garments/studio/blazer_open_original.png",
  blazer_closed_back: "/garments/studio/blazer_closed_back.png",
  blazer_closed_front: "/garments/studio/blazer_closed_front.png",
  blazer_closed_original: "/garments/studio/blazer_closed_original.png",
  formal_shirt: "/garments/studio/formal_shirt.png",
  formal_shirt_under: "/garments/studio/formal_shirt_under.png",
  linen_shirt: "/garments/studio/linen_shirt.png",
  necktie: "/garments/studio/necktie.png",
  oxford_shoes: "/garments/studio/oxford_shoes.png",
  penny_loafers: "/garments/studio/penny_loafers.png",
  // Wave 2
  chelsea_boots: "/garments/studio/chelsea_boots.png",
  slides: "/garments/studio/slides.png",
  zip_open_back: "/garments/studio/zip_open_back.png",
  zip_open_front: "/garments/studio/zip_open_front.png",
  zip_open_original: "/garments/studio/zip_open_original.png",
  zip_closed_back: "/garments/studio/zip_closed_back.png",
  zip_closed_front: "/garments/studio/zip_closed_front.png",
  zip_closed_original: "/garments/studio/zip_closed_original.png",
  crewneck_back: "/garments/studio/crewneck_back.png",
  crewneck_front: "/garments/studio/crewneck_front.png",
  crewneck_original: "/garments/studio/crewneck_original.png",
  jeans_back: "/garments/studio/jeans_back.png",
  jeans_front: "/garments/studio/jeans_front.png",
  jeans_original: "/garments/studio/jeans_original.png",
  oxford_shirt: "/garments/studio/oxford_shirt.png",
  polo_shirt: "/garments/studio/polo_shirt.png",
  waistcoat_back: "/garments/studio/waistcoat_back.png",
  waistcoat_front: "/garments/studio/waistcoat_front.png",
  waistcoat_original: "/garments/studio/waistcoat_original.png",
  // Wave 3
  db_coat_closed_back: "/garments/studio/db_coat_closed_back.png",
  db_coat_closed_front: "/garments/studio/db_coat_closed_front.png",
  db_coat_closed_original: "/garments/studio/db_coat_closed_original.png",
  mandarin_shirt: "/garments/studio/mandarin_shirt.png",
  overcoat_back: "/garments/studio/overcoat_back.png",
  overcoat_front: "/garments/studio/overcoat_front.png",
  overcoat_original: "/garments/studio/overcoat_original.png",
};

export interface GarmentStateAssets {
  back?: StudioAssetKey;
  front: StudioAssetKey;
  solo?: StudioAssetKey;
}

export interface GarmentTemplateDef {
  id: string;
  slot: GarmentKey;
  label: string;
  formality: 1 | 2 | 3 | 4 | 5;
  textureType: TextureType;
  suitSetId?: string;
  solo?: StudioAssetKey;
  states: {
    open?: GarmentStateAssets;
    closed?: GarmentStateAssets;
  };
}

export const GARMENT_TEMPLATES: GarmentTemplateDef[] = [
  // OUTERWEAR
  {
    id: "overshirt_default",
    slot: "outer",
    label: "Overshirt",
    formality: 3,
    textureType: "plain",
    solo: "jacket_original",
    states: {
      open: { back: "jacket_back", front: "jacket_front", solo: "jacket_original" },
      closed: { front: "jacket_closed_front", solo: "jacket_closed_front" },
    },
  },
  {
    id: "suit_blazer",
    slot: "outer",
    label: "Blazer",
    formality: 5,
    textureType: "plain",
    suitSetId: "suit-01",
    solo: "blazer_open_original",
    states: {
      open: {
        back: "blazer_open_back",
        front: "blazer_open_front",
        solo: "blazer_open_original",
      },
      closed: {
        back: "blazer_closed_back",
        front: "blazer_closed_front",
        solo: "blazer_closed_original",
      },
    },
  },
  {
    id: "zip_jacket",
    slot: "outer",
    label: "Zip Jacket",
    formality: 3,
    textureType: "plain",
    solo: "zip_open_original",
    states: {
      open: {
        back: "zip_open_back",
        front: "zip_open_front",
        solo: "zip_open_original",
      },
      closed: {
        back: "zip_closed_back",
        front: "zip_closed_front",
        solo: "zip_closed_original",
      },
    },
  },
  {
    id: "db_coat",
    slot: "outer",
    label: "Double-Breasted",
    formality: 5,
    textureType: "plain",
    suitSetId: "suit-01",
    solo: "db_coat_closed_original",
    states: {
      closed: {
        back: "db_coat_closed_back",
        front: "db_coat_closed_front",
        solo: "db_coat_closed_original",
      },
    },
  },
  {
    id: "overcoat",
    slot: "outer",
    label: "Overcoat",
    formality: 4,
    textureType: "textured",
    solo: "overcoat_original",
    states: {
      open: {
        back: "overcoat_back",
        front: "overcoat_front",
        solo: "overcoat_original",
      },
    },
  },

  // MID LAYER (between base and outer)
  {
    id: "waistcoat_01",
    slot: "mid",
    label: "Waistcoat",
    formality: 5,
    textureType: "plain",
    suitSetId: "suit-01",
    solo: "waistcoat_original",
    states: {
      open: {
        back: "waistcoat_back",
        front: "waistcoat_front",
        solo: "waistcoat_original",
      },
    },
  },
  {
    id: "crewneck_sweater",
    slot: "mid",
    label: "Crewneck",
    formality: 3,
    textureType: "textured",
    solo: "crewneck_original",
    states: {
      open: {
        back: "crewneck_back",
        front: "crewneck_front",
        solo: "crewneck_original",
      },
    },
  },

  // BASE TOPS
  {
    id: "tshirt_default",
    slot: "base",
    label: "Plain Tee",
    formality: 2,
    textureType: "plain",
    solo: "tshirt_original",
    states: {
      open: { front: "tshirt_layered", solo: "tshirt_original" },
    },
  },
  {
    id: "formal_dress_shirt",
    slot: "base",
    label: "Formal Shirt",
    formality: 5,
    textureType: "plain",
    solo: "formal_shirt",
    states: {
      open: { front: "formal_shirt_under", solo: "formal_shirt" },
    },
  },
  {
    id: "linen_shirt",
    slot: "base",
    label: "Linen Shirt",
    formality: 3,
    textureType: "textured",
    solo: "linen_shirt",
    states: {
      open: { front: "linen_shirt", solo: "linen_shirt" },
    },
  },
  {
    id: "oxford_shirt",
    slot: "base",
    label: "Oxford Shirt",
    formality: 4,
    textureType: "textured",
    solo: "oxford_shirt",
    states: {
      open: { front: "oxford_shirt", solo: "oxford_shirt" },
    },
  },
  {
    id: "polo_shirt",
    slot: "base",
    label: "Polo",
    formality: 3,
    textureType: "textured",
    solo: "polo_shirt",
    states: {
      open: { front: "polo_shirt", solo: "polo_shirt" },
    },
  },
  {
    id: "mandarin_shirt",
    slot: "base",
    label: "Mandarin",
    formality: 4,
    textureType: "plain",
    solo: "mandarin_shirt",
    states: {
      open: { front: "mandarin_shirt", solo: "mandarin_shirt" },
    },
  },

  // TIE (above shirt/tee, behind waistcoat front & blazer front)
  {
    id: "silk_tie",
    slot: "tie",
    label: "Necktie",
    formality: 5,
    textureType: "plain",
    solo: "necktie",
    states: {
      open: { front: "necktie", solo: "necktie" },
    },
  },

  // BOTTOMS
  {
    id: "chinos_default",
    slot: "bottom",
    label: "Chinos",
    formality: 3,
    textureType: "plain",
    suitSetId: "suit-01",
    solo: "pants_original",
    states: {
      open: { back: "pants_back", front: "pants_front", solo: "pants_original" },
    },
  },
  {
    id: "suit_trousers",
    slot: "bottom",
    label: "Suit Trousers",
    formality: 5,
    textureType: "plain",
    suitSetId: "suit-01",
    solo: "pants_original",
    states: {
      open: { back: "pants_back", front: "pants_front", solo: "pants_original" },
    },
  },
  {
    id: "jeans",
    slot: "bottom",
    label: "Jeans",
    formality: 2,
    textureType: "textured",
    solo: "jeans_original",
    states: {
      open: { back: "jeans_back", front: "jeans_front", solo: "jeans_original" },
    },
  },
  {
    id: "chino_shorts",
    slot: "bottom",
    label: "Shorts",
    formality: 2,
    textureType: "plain",
    solo: "shorts_original",
    states: {
      open: { back: "shorts_back", front: "shorts_front", solo: "shorts_original" },
    },
  },

  // BELT (optional, tucked only)
  {
    id: "leather_belt",
    slot: "belt",
    label: "Belt",
    formality: 4,
    textureType: "plain",
    states: {
      open: { front: "belt_layer" },
    },
  },

  // SHOES
  {
    id: "minimal_sneakers",
    slot: "shoes",
    label: "Sneakers",
    formality: 2,
    textureType: "plain",
    solo: "shoes",
    states: {
      open: { front: "shoes", solo: "shoes" },
    },
  },
  {
    id: "oxford_shoes",
    slot: "shoes",
    label: "Oxfords",
    formality: 5,
    textureType: "plain",
    solo: "oxford_shoes",
    states: {
      open: { front: "oxford_shoes", solo: "oxford_shoes" },
    },
  },
  {
    id: "penny_loafers",
    slot: "shoes",
    label: "Loafers",
    formality: 4,
    textureType: "plain",
    solo: "penny_loafers",
    states: {
      open: { front: "penny_loafers", solo: "penny_loafers" },
    },
  },
  {
    id: "chelsea_boots",
    slot: "shoes",
    label: "Chelsea Boots",
    formality: 4,
    textureType: "plain",
    solo: "chelsea_boots",
    states: {
      open: { front: "chelsea_boots", solo: "chelsea_boots" },
    },
  },
  {
    id: "slides",
    slot: "shoes",
    label: "Slides",
    formality: 1,
    textureType: "plain",
    solo: "slides",
    states: {
      open: { front: "slides", solo: "slides" },
    },
  },
];

export function getTemplateDef(id: string): GarmentTemplateDef | undefined {
  return GARMENT_TEMPLATES.find((t) => t.id === id);
}
