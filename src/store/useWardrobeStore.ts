"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { DEEP_AUTUMN_PRESET } from "@/config/seasonPresets";
import {
  CalendarEntry,
  ClosetItem,
  ColorSeasonConfig,
  GarmentSlot,
  MaterialRegistryEntry,
  OccasionId,
  OutfitBoard,
  SavedOutfitRecord,
  VetoedComboRecord,
} from "@/types/studio";
import { getBoardSignature } from "@/engine/outfitRecommender";

function daysAgoIso(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

const SEED_ITEMS: ClosetItem[] = [
  // OUTERWEAR (3)
  {
    id: "outer-espresso-suede",
    name: "Espresso Suede Overshirt",
    category: "outer",
    colorHex: "#4A3326",
    colorName: "Espresso Brown",
    fabricId: "brushed-suede",
    fit: "regular",
    occasions: ["errand", "friends", "serious"],
    price: 4800,
    wearDates: [daysAgoIso(3), daysAgoIso(9), daysAgoIso(15), daysAgoIso(22)],
    createdAt: daysAgoIso(120),
    template: "jacket",
  },
  {
    id: "outer-forest-cord",
    name: "Forest Corduroy Jacket",
    category: "outer",
    colorHex: "#263C2E",
    colorName: "Forest Green",
    fabricId: "corduroy",
    fit: "relaxed",
    occasions: ["errand", "friends"],
    price: 3900,
    wearDates: [daysAgoIso(19)],
    createdAt: daysAgoIso(95),
    template: "jacket",
  },
  {
    id: "outer-navy-blazer",
    name: "Deep Navy Suit Blazer",
    category: "outer",
    colorHex: "#1C2638",
    colorName: "Deep Navy",
    fabricId: "wool-twill",
    fit: "tailored",
    occasions: ["serious"],
    price: 12500,
    wearDates: [daysAgoIso(28), daysAgoIso(52)],
    createdAt: daysAgoIso(210),
    template: "blazer",
  },

  // TOPS — Backed by real high-texture /models/tshirt.glb and /models/realistic_dress_shirt.glb
  {
    id: "top-cream-tee",
    name: "Warm Cream Heavy Tee",
    category: "tops",
    colorHex: "#EAE2D3",
    colorName: "Warm Cream",
    fabricId: "heavy-cotton",
    fit: "regular",
    occasions: ["home", "errand", "friends"],
    price: 1200,
    wearDates: [
      daysAgoIso(3),
      daysAgoIso(7),
      daysAgoIso(11),
      daysAgoIso(16),
      daysAgoIso(20),
      daysAgoIso(24),
      daysAgoIso(29),
      daysAgoIso(34),
      daysAgoIso(39),
      daysAgoIso(44),
      daysAgoIso(50),
    ],
    createdAt: daysAgoIso(180),
    template: "tee",
    modelUrl: "/models/tshirt.glb",
  },
  {
    id: "top-espresso-tee",
    name: "Espresso Crewneck Tee",
    category: "tops",
    colorHex: "#4A3326",
    colorName: "Espresso Brown",
    fabricId: "heavy-cotton",
    fit: "regular",
    occasions: ["home", "errand", "friends"],
    price: 1200,
    wearDates: [daysAgoIso(12), daysAgoIso(21), daysAgoIso(33)],
    createdAt: daysAgoIso(140),
    template: "tee",
    modelUrl: "/models/tshirt.glb",
  },
  {
    id: "top-olive-tee",
    name: "Olive Green Heavy Tee",
    category: "tops",
    colorHex: "#4A583E",
    colorName: "Olive Green",
    fabricId: "heavy-cotton",
    fit: "relaxed",
    occasions: ["home", "errand", "friends"],
    price: 1200,
    wearDates: [daysAgoIso(26)],
    createdAt: daysAgoIso(60),
    template: "tee",
    modelUrl: "/models/tshirt.glb",
  },
  {
    id: "top-burgundy-tee",
    name: "Burgundy Plain Tee",
    category: "tops",
    colorHex: "#5C222E",
    colorName: "Burgundy",
    fabricId: "heavy-cotton",
    fit: "slim",
    occasions: ["errand", "friends"],
    price: 1200,
    wearDates: [],
    createdAt: daysAgoIso(10),
    template: "tee",
    modelUrl: "/models/tshirt.glb",
  },
  {
    id: "top-charcoal-tee",
    name: "Charcoal Home Graphic Tee",
    category: "tops",
    colorHex: "#2B2E34",
    colorName: "Charcoal",
    fabricId: "heavy-cotton",
    fit: "relaxed",
    occasions: ["home", "errand"],
    price: 900,
    wearDates: [daysAgoIso(2), daysAgoIso(5), daysAgoIso(8), daysAgoIso(14)],
    createdAt: daysAgoIso(160),
    template: "tee",
    modelUrl: "/models/tshirt.glb",
    isGraphic: true,
  },
  {
    id: "top-cream-shirt",
    name: "Warm Cream Dress Shirt",
    category: "tops",
    colorHex: "#EAE2D3",
    colorName: "Warm Cream",
    fabricId: "crisp-linen",
    fit: "tailored",
    occasions: ["friends", "serious"],
    price: 2800,
    wearDates: [daysAgoIso(18), daysAgoIso(36)],
    createdAt: daysAgoIso(150),
    template: "shirt",
    modelUrl: "/models/realistic_dress_shirt.glb",
  },
  {
    id: "top-teal-shirt",
    name: "Deep Teal Oxford Shirt",
    category: "tops",
    colorHex: "#1E494E",
    colorName: "Deep Teal",
    fabricId: "crisp-linen",
    fit: "slim",
    occasions: ["friends", "serious"],
    price: 2600,
    wearDates: [daysAgoIso(40)],
    createdAt: daysAgoIso(75),
    template: "shirt",
    modelUrl: "/models/realistic_dress_shirt.glb",
  },

  // BOTTOMS (4)
  {
    id: "bottom-charcoal-twill",
    name: "Charcoal Wool Trousers",
    category: "bottoms",
    colorHex: "#2B2E34",
    colorName: "Charcoal",
    fabricId: "wool-twill",
    fit: "tailored",
    occasions: ["errand", "friends", "serious"],
    price: 4200,
    wearDates: [
      daysAgoIso(3),
      daysAgoIso(7),
      daysAgoIso(12),
      daysAgoIso(17),
      daysAgoIso(21),
      daysAgoIso(27),
      daysAgoIso(31),
      daysAgoIso(36),
      daysAgoIso(41),
      daysAgoIso(48),
    ],
    createdAt: daysAgoIso(200),
    template: "pants",
  },
  {
    id: "bottom-beige-chino",
    name: "Beige Straight Chinos",
    category: "bottoms",
    colorHex: "#C8B99F",
    colorName: "Beige",
    fabricId: "heavy-cotton",
    fit: "regular",
    occasions: ["errand", "friends"],
    price: 2900,
    wearDates: [daysAgoIso(15), daysAgoIso(29)],
    createdAt: daysAgoIso(130),
    template: "pants",
  },
  {
    id: "bottom-navy-suit-pant",
    name: "Deep Navy Suit Trousers",
    category: "bottoms",
    colorHex: "#1C2638",
    colorName: "Deep Navy",
    fabricId: "wool-twill",
    fit: "tailored",
    occasions: ["serious"],
    price: 5500,
    wearDates: [daysAgoIso(28), daysAgoIso(52)],
    createdAt: daysAgoIso(210),
    template: "pants",
  },
  {
    id: "bottom-khaki-shorts",
    name: "Beige Cotton Shorts",
    category: "bottoms",
    colorHex: "#B5A58B",
    colorName: "Beige",
    fabricId: "heavy-cotton",
    fit: "relaxed",
    occasions: ["home", "errand"],
    price: 1600,
    wearDates: [daysAgoIso(2), daysAgoIso(5)],
    createdAt: daysAgoIso(90),
    template: "shorts",
  },

  // SHOES (2)
  {
    id: "shoes-cream-sneaker",
    name: "Warm Cream Leather Sneakers",
    category: "shoes",
    colorHex: "#E5DFD3",
    colorName: "Warm Cream",
    fabricId: "full-grain-leather",
    fit: "regular",
    occasions: ["home", "errand", "friends"],
    price: 6800,
    wearDates: [daysAgoIso(3), daysAgoIso(7), daysAgoIso(12), daysAgoIso(15)],
    createdAt: daysAgoIso(190),
    template: "sneakers",
  },
  {
    id: "shoes-espresso-derby",
    name: "Espresso Leather Derbies",
    category: "shoes",
    colorHex: "#3A251B",
    colorName: "Espresso Brown",
    fabricId: "full-grain-leather",
    fit: "tailored",
    occasions: ["friends", "serious"],
    price: 9200,
    wearDates: [daysAgoIso(28)],
    createdAt: daysAgoIso(210),
    template: "formal-shoes",
  },
];

const SEED_CALENDAR: CalendarEntry[] = [
  {
    date: daysAgoIso(3),
    occasionId: "friends",
    board: {
      outerId: "outer-espresso-suede",
      topId: "top-cream-tee",
      bottomId: "bottom-charcoal-twill",
      shoesId: "shoes-cream-sneaker",
    },
    status: "worn",
    note: "Coffee catch-up",
  },
  {
    date: daysAgoIso(7),
    occasionId: "errand",
    board: {
      outerId: null,
      topId: "top-cream-tee",
      bottomId: "bottom-charcoal-twill",
      shoesId: "shoes-cream-sneaker",
    },
    status: "worn",
  },
  {
    date: daysAgoIso(12),
    occasionId: "friends",
    board: {
      outerId: null,
      topId: "top-espresso-tee",
      bottomId: "bottom-charcoal-twill",
      shoesId: "shoes-cream-sneaker",
    },
    status: "worn",
    note: "Dinner",
  },
];

const SEED_SAVED: SavedOutfitRecord[] = [
  {
    id: "saved-1",
    name: "Espresso Suede & Cream",
    occasionId: "friends",
    board: {
      outerId: "outer-espresso-suede",
      topId: "top-cream-tee",
      bottomId: "bottom-charcoal-twill",
      shoesId: "shoes-cream-sneaker",
    },
    createdAt: daysAgoIso(10),
  },
  {
    id: "saved-2",
    name: "Navy Suit Formal",
    occasionId: "serious",
    board: {
      outerId: "outer-navy-blazer",
      topId: "top-cream-shirt",
      bottomId: "bottom-navy-suit-pant",
      shoesId: "shoes-espresso-derby",
    },
    createdAt: daysAgoIso(28),
  },
];

export interface WardrobeStore {
  occasionId: OccasionId;
  items: ClosetItem[];
  savedOutfits: SavedOutfitRecord[];
  vetoedCombos: VetoedComboRecord[];
  calendarLogs: CalendarEntry[];
  materialRegistry: Record<string, MaterialRegistryEntry[]>;
  seasonConfig: ColorSeasonConfig;

  setOccasionId: (id: OccasionId) => void;
  addItem: (item: ClosetItem) => void;
  updateItem: (id: string, patch: Partial<ClosetItem>) => void;
  deleteItem: (id: string) => void;
  logItemWear: (id: string, date?: string) => void;

  wearOutfitToday: (board: OutfitBoard, occasionId: OccasionId, note?: string) => void;
  scheduleOutfit: (date: string, board: OutfitBoard, occasionId: OccasionId, note?: string) => void;
  removeCalendarEntry: (date: string) => void;

  saveOutfit: (name: string, board: OutfitBoard, occasionId: OccasionId) => void;
  deleteSavedOutfit: (id: string) => void;
  vetoOutfit: (board: OutfitBoard) => void;
  removeVeto: (id: string) => void;

  registerModelMaterials: (key: string, entries: MaterialRegistryEntry[]) => void;
  toggleMaterialCloth: (key: string, matName: string) => void;
  setMaterialSlot: (key: string, matName: string, slot: GarmentSlot) => void;

  setSeasonConfig: (config: ColorSeasonConfig) => void;
  resetSeasonConfig: () => void;
}

export const useWardrobeStore = create<WardrobeStore>()(
  persist(
    (set, get) => ({
      occasionId: "friends",
      items: SEED_ITEMS,
      savedOutfits: SEED_SAVED,
      vetoedCombos: [],
      calendarLogs: SEED_CALENDAR,
      materialRegistry: {},
      seasonConfig: DEEP_AUTUMN_PRESET,

      setOccasionId: (occasionId) => set({ occasionId }),

      addItem: (item) =>
        set((s) => ({ items: [item, ...s.items] })),

      updateItem: (id, patch) =>
        set((s) => ({
          items: s.items.map((item) =>
            item.id === id ? { ...item, ...patch } : item
          ),
        })),

      deleteItem: (id) =>
        set((s) => ({
          items: s.items.filter((item) => item.id !== id),
        })),

      logItemWear: (id, date) => {
        const iso = date ?? new Date().toISOString().slice(0, 10);
        set((s) => ({
          items: s.items.map((item) =>
            item.id === id
              ? { ...item, wearDates: [...item.wearDates, iso] }
              : item
          ),
        }));
      },

      wearOutfitToday: (board, occasionId, note) => {
        const today = new Date().toISOString().slice(0, 10);
        const ids = new Set(
          [board.outerId, board.topId, board.bottomId, board.shoesId].filter(
            Boolean
          ) as string[]
        );
        set((s) => {
          const filtered = s.calendarLogs.filter((e) => e.date !== today);
          return {
            items: s.items.map((item) =>
              ids.has(item.id)
                ? { ...item, wearDates: [...item.wearDates, today] }
                : item
            ),
            calendarLogs: [
              { date: today, occasionId, board, status: "worn", note },
              ...filtered,
            ],
          };
        });
      },

      scheduleOutfit: (date, board, occasionId, note) =>
        set((s) => ({
          calendarLogs: [
            { date, occasionId, board, status: "planned", note },
            ...s.calendarLogs.filter((e) => e.date !== date),
          ],
        })),

      removeCalendarEntry: (date) =>
        set((s) => ({
          calendarLogs: s.calendarLogs.filter((e) => e.date !== date),
        })),

      saveOutfit: (name, board, occasionId) => {
        const sig = getBoardSignature(board);
        const exists = get().savedOutfits.some(
          (o) => getBoardSignature(o.board) === sig
        );
        if (exists) return;
        set((s) => ({
          savedOutfits: [
            {
              id: `saved-${Date.now()}`,
              name,
              occasionId,
              board,
              createdAt: new Date().toISOString().slice(0, 10),
            },
            ...s.savedOutfits,
          ],
        }));
      },

      deleteSavedOutfit: (id) =>
        set((s) => ({
          savedOutfits: s.savedOutfits.filter((o) => o.id !== id),
        })),

      vetoOutfit: (board) => {
        const sig = getBoardSignature(board);
        if (get().vetoedCombos.some((v) => v.signature === sig)) return;
        set((s) => ({
          vetoedCombos: [
            {
              id: `veto-${Date.now()}`,
              signature: sig,
              board,
              createdAt: new Date().toISOString().slice(0, 10),
            },
            ...s.vetoedCombos,
          ],
        }));
      },

      removeVeto: (id) =>
        set((s) => ({
          vetoedCombos: s.vetoedCombos.filter((v) => v.id !== id),
        })),

      registerModelMaterials: (key, entries) =>
        set((s) => {
          const existing = s.materialRegistry[key];
          if (existing && existing.length === entries.length) return s;
          return {
            materialRegistry: { ...s.materialRegistry, [key]: entries },
          };
        }),

      toggleMaterialCloth: (key, matName) =>
        set((s) => ({
          materialRegistry: {
            ...s.materialRegistry,
            [key]: (s.materialRegistry[key] ?? []).map((m) =>
              m.name === matName ? { ...m, isCloth: !m.isCloth } : m
            ),
          },
        })),

      setMaterialSlot: (key, matName, slot) =>
        set((s) => ({
          materialRegistry: {
            ...s.materialRegistry,
            [key]: (s.materialRegistry[key] ?? []).map((m) =>
              m.name === matName ? { ...m, slot } : m
            ),
          },
        })),

      setSeasonConfig: (seasonConfig) => set({ seasonConfig }),
      resetSeasonConfig: () => set({ seasonConfig: DEEP_AUTUMN_PRESET }),
    }),
    {
      name: "wardrobe_editorial_v2",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        occasionId: state.occasionId,
        items: state.items.map((item) => ({
          ...item,
          // Don't persist ephemeral blob URLs across reloads
          modelUrl: item.modelUrl?.startsWith("blob:")
            ? undefined
            : item.modelUrl,
        })),
        savedOutfits: state.savedOutfits,
        vetoedCombos: state.vetoedCombos,
        calendarLogs: state.calendarLogs,
        materialRegistry: state.materialRegistry,
        seasonConfig: state.seasonConfig,
      }),
    }
  )
);
