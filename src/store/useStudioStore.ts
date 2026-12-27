"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  GarmentKey,
  OuterState,
  PrimaryGarmentTab,
  SoleTone,
  StudioAssetKey,
  ViewMode,
  getTemplateDef,
} from "@/types/templates";
import {
  GarmentItem,
  Organization,
  Outfit,
  StylingPreference,
  UserProfile,
  WearLog,
} from "@/core/domain/schemas";
import {
  ColorProfileV2,
  DressMeMode,
  RoomIntent,
  StylingOccasion,
} from "@/core/domain/colorProfile";
import { StylistBrief } from "@/core/knowledge/types";
import {
  buildOutfitSignature,
  generateOutfitRecipes,
} from "@/core/styling/outfitEngine";
import {
  createAuditMeta,
  majorToMinor,
  minorToMajor,
  newUuid,
} from "@/core/domain/invariants";
import { Result, logger } from "@/core/domain/result";
import { getAppServices } from "@/infrastructure/container";

export type {
  GarmentKey,
  OuterState,
  PrimaryGarmentTab,
  SoleTone,
  StudioAssetKey,
  ViewMode,
} from "@/types/templates";
export { DEFAULT_STUDIO_ASSETS, SOLE_TONE_HEX } from "@/types/templates";

export type AppTab = "outfit" | "library" | "solo";

export type ItemOwnership = "owned" | "wishlist";

export type SceneMoodId =
  | "gallery"
  | "spotlight"
  | "daylight"
  | "golden"
  | "evening";

export interface LibraryItem {
  id: string;
  name: string;
  slot: PrimaryGarmentTab;
  templateId: string;
  hex: string;
  status: ItemOwnership;
  stylingPreference?: StylingPreference;
  notes?: string;
  price?: number;
  createdAt: string;
}

export interface SavedOutfitV2 {
  id: string;
  name: string;
  outerItemId: string | null;
  outerState: OuterState;
  midItemId: string | null;
  baseItemId: string | null;
  baseTucked: boolean;
  tieItemId: string | null;
  bottomItemId: string | null;
  shoesItemId: string | null;
  soleTone: SoleTone;
  createdAt: string;
}

export interface NeutralSwatch {
  name: string;
  hex: string;
}

export const NEUTRAL_SWATCHES: NeutralSwatch[] = [
  { name: "Warm Cream", hex: "#EAE2D3" },
  { name: "Off-White", hex: "#F4F2EE" },
  { name: "Beige", hex: "#C8B99F" },
  { name: "Stone", hex: "#9E978E" },
  { name: "Espresso", hex: "#4A3326" },
  { name: "Charcoal", hex: "#2B2E34" },
  { name: "Deep Navy", hex: "#1C2638" },
  { name: "Olive", hex: "#4A583E" },
  { name: "Forest Green", hex: "#263C2E" },
  { name: "Burgundy", hex: "#5C222E" },
  { name: "Rust", hex: "#944830" },
  { name: "Deep Teal", hex: "#1E494E" },
  { name: "Obsidian Black", hex: "#141517" },
];

export interface OutfitState {
  outer: {
    enabled: boolean;
    state: OuterState;
    templateId: string;
    hex: string;
    itemId?: string | null;
  };
  mid: {
    enabled: boolean;
    templateId: string;
    hex: string;
    itemId?: string | null;
  };
  base: {
    templateId: string;
    hex: string;
    tucked: boolean;
    itemId?: string | null;
  };
  tie: {
    enabled: boolean;
    templateId: string;
    hex: string;
    itemId?: string | null;
  };
  bottom: {
    templateId: string;
    hex: string;
    itemId?: string | null;
  };
  belt: {
    enabled: boolean;
    templateId: string;
    hex: string;
  };
  shoes: {
    templateId: string;
    hex: string;
    itemId?: string | null;
  };
}

export interface ShaderParams {
  foldContrast: number;
  shadowRichness: number;
  castShadowOpacity: number;
  interiorOcclusion: number;
  highlightLift: number;
  seamPop: number;
  edgeCleanup: number;
}

export const DEFAULT_SHADER_PARAMS: ShaderParams = {
  foldContrast: 2.15,
  shadowRichness: 0.78,
  castShadowOpacity: 0.45,
  interiorOcclusion: 0.62,
  highlightLift: 0.14,
  seamPop: 0.42,
  edgeCleanup: 0.5,
};

// Preview template defaults used in Solo mode before any Library items exist
export const DEFAULT_OUTFIT: OutfitState = {
  outer: {
    enabled: true,
    state: "open",
    templateId: "overshirt_default",
    hex: "#4A3326",
    itemId: null,
  },
  mid: {
    enabled: false,
    templateId: "waistcoat_01",
    hex: "#1C2638",
    itemId: null,
  },
  base: {
    templateId: "tshirt_default",
    hex: "#EAE2D3",
    tucked: false,
    itemId: null,
  },
  tie: {
    enabled: false,
    templateId: "silk_tie",
    hex: "#5C222E",
    itemId: null,
  },
  bottom: {
    templateId: "chinos_default",
    hex: "#2B2E34",
    itemId: null,
  },
  belt: {
    enabled: true,
    templateId: "leather_belt",
    hex: "#3A251B",
  },
  shoes: {
    templateId: "minimal_sneakers",
    hex: "#E5DFD3",
    itemId: null,
  },
};

export const SCENE_MOODS: {
  id: SceneMoodId;
  label: string;
  isDark: boolean;
  bgStyle: string;
  stageStyle: string;
}[] = [
  {
    id: "gallery",
    label: "Gallery",
    isDark: false,
    bgStyle: "#F4F2EE",
    stageStyle: "#ECE8E1",
  },
  {
    id: "spotlight",
    label: "Spotlight",
    isDark: true,
    bgStyle: "#161513",
    stageStyle:
      "radial-gradient(ellipse 68% 60% at 50% 22%, #312E29 0%, #1D1C1A 65%, #151412 100%)",
  },
  {
    id: "daylight",
    label: "Natural Daylight",
    isDark: false,
    bgStyle: "#EEF1F4",
    stageStyle: "linear-gradient(180deg, #E8EDF1 0%, #F3F5F6 100%)",
  },
  {
    id: "golden",
    label: "Golden Hour",
    isDark: false,
    bgStyle: "#F2E9DB",
    stageStyle: "linear-gradient(180deg, #EFE3D2 0%, #F7EFE3 100%)",
  },
  {
    id: "evening",
    label: "Evening",
    isDark: true,
    bgStyle: "#121418",
    stageStyle:
      "radial-gradient(ellipse 70% 55% at 50% 40%, #232730 0%, #15171C 72%, #101216 100%)",
  },
];

interface StudioStore {
  appTab: AppTab;
  library: LibraryItem[];
  savedOutfits: SavedOutfitV2[];
  activeLibraryItemId: string | null;

  // Local SaaS session state (backed by src/core/services via IndexedDB)
  activeOrganization: Organization | null;
  activeProfile: UserProfile | null;
  profiles: UserProfile[];
  servicesReady: boolean;

  // Module 2: Personalized Color Profile & Dress Me Engine
  colorProfile: ColorProfileV2 | null;
  wearLogs: WearLog[];
  vetoedSignatures: string[];
  lockedSlots: Partial<Record<PrimaryGarmentTab, string>>;
  activeOccasion: StylingOccasion;
  roomIntent: RoomIntent;
  dressMeMode: DressMeMode;
  lastRecipeCaption: string | null;
  lastRecipeBrief: StylistBrief | null;

  outfit: OutfitState;
  soleTone: SoleTone;
  selectedGarment: PrimaryGarmentTab;
  compareOriginal: boolean;
  suitSynced: boolean;
  shaderParams: ShaderParams;
  assetOverrides: Partial<Record<StudioAssetKey, string>>;

  sceneMood: SceneMoodId;
  environmentOnClothes: boolean;

  hydrateFromServices: () => Promise<void>;
  createLocalProfile: (input: {
    username: string;
    displayName?: string;
    organizationName?: string;
  }) => Promise<Result<UserProfile>>;
  switchLocalProfile: (profileId: string) => Promise<Result<void>>;
  updateLocalProfile: (patch: {
    username?: string;
    displayName?: string;
  }) => Promise<Result<UserProfile>>;
  updateWorkspaceName: (name: string) => Promise<Result<Organization>>;

  setAppTab: (tab: AppTab) => void;
  setSelectedGarment: (g: PrimaryGarmentTab) => void;
  setCompareOriginal: (v: boolean) => void;
  setSoleTone: (t: SoleTone) => void;
  setSceneMood: (m: SceneMoodId) => void;
  setEnvironmentOnClothes: (v: boolean) => void;

  // Library CRUD (strictly neutral — zero judgments)
  addLibraryItem: (item: Omit<LibraryItem, "id" | "createdAt">) => LibraryItem;
  updateLibraryItem: (
    id: string,
    patch: Partial<Omit<LibraryItem, "id" | "createdAt">>
  ) => void;
  deleteLibraryItem: (id: string) => void;
  openLibraryItemInSolo: (id: string) => void;
  clearActiveLibraryItem: () => void;
  wearLibraryItemInOutfit: (item: LibraryItem) => void;
  duplicateLibraryItem: (id: string, newHex?: string) => void;

  // Outfit manipulation
  setGarmentHex: (g: GarmentKey, hex: string) => void;
  setGarmentTemplate: (g: GarmentKey, templateId: string) => void;
  toggleOuterEnabled: () => void;
  setOuterState: (state: OuterState) => void;
  toggleBaseTucked: () => void;
  toggleMidEnabled: () => void;
  toggleTieEnabled: () => void;
  wearFullSuit: () => void;
  mixSeparates: () => void;

  // Saved Outfits
  saveCurrentOutfit: (name: string) => void;
  loadSavedOutfit: (id: string) => void;
  deleteSavedOutfit: (id: string) => void;

  // Shader Lab & Overrides
  setShaderParam: <K extends keyof ShaderParams>(
    key: K,
    value: ShaderParams[K]
  ) => void;
  resetShaderParams: () => void;
  setAssetOverride: (key: StudioAssetKey, url: string) => void;
  clearAssetOverride: (key: StudioAssetKey) => void;

  // Module 2 actions
  setColorProfile: (profile: ColorProfileV2) => void;
  clearColorProfile: () => void;
  setActiveOccasion: (occ: StylingOccasion) => void;
  setRoomIntent: (intent: RoomIntent) => void;
  setDressMeMode: (mode: DressMeMode) => void;
  toggleLockSlot: (slot: PrimaryGarmentTab) => void;
  dressMe: (shuffleIdx?: number) => string | null;
  styleLibraryItem: (id: string) => string | null;
  wearToday: () => void;
  vetoCurrentOutfit: () => void;
}

function garmentToLibraryItem(g: GarmentItem): LibraryItem {
  return {
    id: g.id,
    name: g.name,
    slot: g.slot,
    templateId: g.templateId,
    hex: g.hex,
    status: g.status,
    stylingPreference: g.stylingPreference,
    notes: g.notes,
    price: minorToMajor(g.priceMinor),
    createdAt: g.createdAt.slice(0, 10),
  };
}

function outfitToSavedV2(o: Outfit): SavedOutfitV2 {
  return {
    id: o.id,
    name: o.name,
    outerItemId: o.outerItemId,
    outerState: o.outerState,
    midItemId: o.midItemId,
    baseItemId: o.baseItemId,
    baseTucked: o.baseTucked,
    tieItemId: o.tieItemId,
    bottomItemId: o.bottomItemId,
    shoesItemId: o.shoesItemId,
    soleTone: o.soleTone,
    createdAt: o.createdAt.slice(0, 10),
  };
}

function patchOutfitSlot(
  outfit: OutfitState,
  slot: PrimaryGarmentTab,
  patch: {
    templateId?: string;
    hex?: string;
    itemId?: string | null;
    enabled?: boolean;
  }
): OutfitState {
  if (slot === "outer") {
    return { ...outfit, outer: { ...outfit.outer, ...patch } };
  }
  if (slot === "mid") {
    return { ...outfit, mid: { ...outfit.mid, ...patch } };
  }
  if (slot === "tie") {
    return { ...outfit, tie: { ...outfit.tie, ...patch } };
  }
  const { enabled: _ignored, ...basePatch } = patch;
  void _ignored;
  if (slot === "base") {
    return { ...outfit, base: { ...outfit.base, ...basePatch } };
  }
  if (slot === "bottom") {
    return { ...outfit, bottom: { ...outfit.bottom, ...basePatch } };
  }
  return { ...outfit, shoes: { ...outfit.shoes, ...basePatch } };
}

export const useStudioStore = create<StudioStore>()(
  persist(
    (set, get) => ({
      appTab: "outfit",
      library: [], // COMPLETELY EMPTY ON FIRST LAUNCH
      savedOutfits: [], // COMPLETELY EMPTY ON FIRST LAUNCH
      activeLibraryItemId: null,

      activeOrganization: null,
      activeProfile: null,
      profiles: [],
      servicesReady: false,

      colorProfile: null,
      wearLogs: [],
      vetoedSignatures: [],
      lockedSlots: {},
      activeOccasion: "friends",
      roomIntent: "auto",
      dressMeMode: "balanced",
      lastRecipeCaption: null,
      lastRecipeBrief: null,

      outfit: DEFAULT_OUTFIT,
      soleTone: "cream",
      selectedGarment: "base",
      compareOriginal: false,
      suitSynced: false,
      shaderParams: DEFAULT_SHADER_PARAMS,
      assetOverrides: {},

      sceneMood: "gallery",
      environmentOnClothes: false,

      hydrateFromServices: async () => {
        const services = getAppServices();
        const snapRes = await services.profiles.getSnapshot();
        if (!snapRes.ok) {
          logger.warn("useStudioStore", "Failed to load profile snapshot", snapRes.error);
          set({ servicesReady: true });
          return;
        }
        const snap = snapRes.value;
        if (!snap.activeProfile) {
          set({
            activeOrganization: snap.activeOrganization,
            activeProfile: null,
            profiles: snap.profiles,
            servicesReady: true,
          });
          return;
        }
        const dataRes = await services.wardrobe.loadScopeState({
          organizationId: snap.activeProfile.organizationId,
          userId: snap.activeProfile.id,
        });
        if (!dataRes.ok) {
          logger.warn("useStudioStore", "Failed to load scoped wardrobe", dataRes.error);
          set({
            activeOrganization: snap.activeOrganization,
            activeProfile: snap.activeProfile,
            profiles: snap.profiles,
            servicesReady: true,
          });
          return;
        }
        set({
          activeOrganization: snap.activeOrganization,
          activeProfile: snap.activeProfile,
          profiles: snap.profiles,
          library: dataRes.value.garments.map(garmentToLibraryItem),
          savedOutfits: dataRes.value.outfits.map(outfitToSavedV2),
          servicesReady: true,
        });
      },

      createLocalProfile: async (input) => {
        const res = await getAppServices().profiles.createLocalProfile(input);
        if (!res.ok) return res;
        await get().hydrateFromServices();
        set({ activeLibraryItemId: null, outfit: DEFAULT_OUTFIT });
        return { ok: true, value: res.value.profile };
      },

      switchLocalProfile: async (profileId) => {
        const res = await getAppServices().profiles.switchProfile(profileId);
        if (!res.ok) return res;
        await get().hydrateFromServices();
        set({ activeLibraryItemId: null, outfit: DEFAULT_OUTFIT });
        return { ok: true, value: undefined };
      },

      updateLocalProfile: async (patch) => {
        const active = get().activeProfile;
        if (!active) {
          return {
            ok: false,
            error: { code: "NOT_FOUND", message: "No active profile" },
          };
        }
        const res = await getAppServices().profiles.updateProfile(active.id, patch);
        if (!res.ok) return res;
        await get().hydrateFromServices();
        return res;
      },

      updateWorkspaceName: async (name) => {
        const org = get().activeOrganization;
        if (!org) {
          return {
            ok: false,
            error: { code: "NOT_FOUND", message: "No active workspace" },
          };
        }
        const res = await getAppServices().profiles.updateOrganizationName(org.id, name);
        if (!res.ok) return res;
        await get().hydrateFromServices();
        return res;
      },

      setAppTab: (appTab) => set({ appTab }),
      setSelectedGarment: (selectedGarment) => set({ selectedGarment }),
      setCompareOriginal: (compareOriginal) => set({ compareOriginal }),
      setSoleTone: (soleTone) => set({ soleTone }),
      setSceneMood: (sceneMood) => set({ sceneMood }),
      setEnvironmentOnClothes: (environmentOnClothes) =>
        set({ environmentOnClothes }),

      addLibraryItem: (input) => {
        const newItem: LibraryItem = {
          ...input,
          hex: input.hex.toUpperCase(),
          id: newUuid(),
          createdAt: new Date().toISOString().slice(0, 10),
        };
        set((s) => {
          const currentSlotItemId = s.outfit[newItem.slot].itemId;
          const nextOutfit = !currentSlotItemId
            ? patchOutfitSlot(s.outfit, newItem.slot, {
                templateId: newItem.templateId,
                hex: newItem.hex,
                itemId: newItem.id,
                enabled:
                  newItem.slot === "outer" ||
                  newItem.slot === "mid" ||
                  newItem.slot === "tie"
                    ? true
                    : undefined,
              })
            : s.outfit;
          return {
            library: [newItem, ...s.library],
            outfit: nextOutfit,
          };
        });
        const profile = get().activeProfile;
        if (profile) {
          void getAppServices().wardrobe.addGarment(
            { organizationId: profile.organizationId, userId: profile.id },
            {
              id: newItem.id,
              name: newItem.name,
              slot: newItem.slot,
              templateId: newItem.templateId,
              hex: newItem.hex,
              status: newItem.status,
              stylingPreference: newItem.stylingPreference,
              notes: newItem.notes,
              priceMajor: newItem.price,
              currency: "INR",
            }
          );
        }
        return newItem;
      },

      updateLibraryItem: (id, patch) => {
        set((s) => {
          const upperPatch = patch.hex
            ? { ...patch, hex: patch.hex.toUpperCase() }
            : patch;
          const nextLibrary = s.library.map((item) =>
            item.id === id ? { ...item, ...upperPatch } : item
          );
          const updated = nextLibrary.find((i) => i.id === id);
          let nextOutfit = s.outfit;
          if (updated && s.outfit[updated.slot].itemId === id) {
            nextOutfit = patchOutfitSlot(s.outfit, updated.slot, {
              templateId: updated.templateId,
              hex: updated.hex,
            });
          }
          return { library: nextLibrary, outfit: nextOutfit };
        });
        const profile = get().activeProfile;
        if (profile) {
          void getAppServices().wardrobe.updateGarment(
            { organizationId: profile.organizationId, userId: profile.id },
            id,
            {
              ...(patch.name !== undefined ? { name: patch.name } : {}),
              ...(patch.hex !== undefined ? { hex: patch.hex.toUpperCase() } : {}),
              ...(patch.status !== undefined ? { status: patch.status } : {}),
              ...(patch.stylingPreference !== undefined
                ? { stylingPreference: patch.stylingPreference }
                : {}),
              ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
              ...(patch.templateId !== undefined
                ? { templateId: patch.templateId }
                : {}),
              ...(patch.price !== undefined
                ? { priceMinor: majorToMinor(patch.price) }
                : {}),
            }
          );
        }
      },

      deleteLibraryItem: (id) => {
        set((s) => {
          const nextLibrary = s.library.filter((i) => i.id !== id);
          let nextOutfit = s.outfit;
          (
            ["outer", "mid", "base", "tie", "bottom", "shoes"] as PrimaryGarmentTab[]
          ).forEach((slot) => {
            if (nextOutfit[slot].itemId === id) {
              const fallback = nextLibrary.find((i) => i.slot === slot);
              nextOutfit = patchOutfitSlot(nextOutfit, slot, {
                itemId: fallback?.id ?? null,
                templateId: fallback?.templateId ?? nextOutfit[slot].templateId,
                hex: fallback?.hex ?? nextOutfit[slot].hex,
              });
            }
          });
          return {
            library: nextLibrary,
            outfit: nextOutfit,
            activeLibraryItemId:
              s.activeLibraryItemId === id ? null : s.activeLibraryItemId,
          };
        });
        const profile = get().activeProfile;
        if (profile) {
          void getAppServices().wardrobe.deleteGarment(
            { organizationId: profile.organizationId, userId: profile.id },
            id
          );
        }
      },

      openLibraryItemInSolo: (id) => {
        const item = get().library.find((i) => i.id === id);
        if (!item) return;
        set((s) => ({
          appTab: "solo",
          selectedGarment: item.slot,
          activeLibraryItemId: id,
          outfit: {
            ...s.outfit,
            [item.slot]: {
              ...s.outfit[item.slot],
              templateId: item.templateId,
              hex: item.hex,
              itemId: item.id,
            },
          },
        }));
      },

      clearActiveLibraryItem: () => set({ activeLibraryItemId: null }),

      wearLibraryItemInOutfit: (item) =>
        set((s) => ({
          appTab: "outfit",
          selectedGarment: item.slot,
          outfit: {
            ...s.outfit,
            [item.slot]: {
              ...s.outfit[item.slot],
              templateId: item.templateId,
              hex: item.hex,
              itemId: item.id,
              ...(item.slot === "outer" ||
              item.slot === "mid" ||
              item.slot === "tie"
                ? { enabled: true }
                : {}),
            },
          },
        })),

      duplicateLibraryItem: (id, newHex) => {
        const orig = get().library.find((i) => i.id === id);
        if (!orig) return;
        const copy: LibraryItem = {
          ...orig,
          id: newUuid(),
          name: `${orig.name} (Copy)`,
          hex: (newHex ?? orig.hex).toUpperCase(),
          createdAt: new Date().toISOString().slice(0, 10),
        };
        set((s) => ({
          library: [copy, ...s.library],
          activeLibraryItemId: copy.id,
        }));
        const profile = get().activeProfile;
        if (profile) {
          void getAppServices().wardrobe.addGarment(
            { organizationId: profile.organizationId, userId: profile.id },
            {
              id: copy.id,
              name: copy.name,
              slot: copy.slot,
              templateId: copy.templateId,
              hex: copy.hex,
              status: copy.status,
              stylingPreference: copy.stylingPreference,
              notes: copy.notes,
              priceMajor: copy.price,
              currency: "INR",
            }
          );
        }
      },

      setGarmentHex: (g, hex) =>
        set((s) => {
          const upper = hex.toUpperCase();
          // Also sync active Library item when editing in Solo
          let nextLibrary = s.library;
          if (s.appTab === "solo" && s.activeLibraryItemId) {
            nextLibrary = s.library.map((item) =>
              item.id === s.activeLibraryItemId ? { ...item, hex: upper } : item
            );
          }
          if (
            s.appTab === "outfit" &&
            s.suitSynced &&
            (g === "outer" || g === "bottom" || g === "mid")
          ) {
            return {
              library: nextLibrary,
              outfit: {
                ...s.outfit,
                outer: { ...s.outfit.outer, hex: upper },
                bottom: { ...s.outfit.bottom, hex: upper },
                mid: { ...s.outfit.mid, hex: upper },
              },
            };
          }
          return {
            library: nextLibrary,
            outfit: {
              ...s.outfit,
              [g]: { ...s.outfit[g], hex: upper },
            },
          };
        }),

      setGarmentTemplate: (g, templateId) =>
        set((s) => {
          const def = getTemplateDef(templateId);
          if (g === "outer" && def) {
            const nextState: OuterState =
              s.outfit.outer.state === "closed" && def.states.closed
                ? "closed"
                : def.states.open
                ? "open"
                : "closed";
            return {
              outfit: {
                ...s.outfit,
                outer: { ...s.outfit.outer, templateId, state: nextState },
              },
            };
          }
          return {
            outfit: {
              ...s.outfit,
              [g]: { ...s.outfit[g], templateId },
            },
          };
        }),

      toggleOuterEnabled: () =>
        set((s) => ({
          outfit: {
            ...s.outfit,
            outer: { ...s.outfit.outer, enabled: !s.outfit.outer.enabled },
          },
        })),

      setOuterState: (state) =>
        set((s) => ({
          outfit: {
            ...s.outfit,
            outer: { ...s.outfit.outer, state },
          },
        })),

      toggleBaseTucked: () =>
        set((s) => ({
          outfit: {
            ...s.outfit,
            base: { ...s.outfit.base, tucked: !s.outfit.base.tucked },
          },
        })),

      toggleMidEnabled: () =>
        set((s) => ({
          outfit: {
            ...s.outfit,
            mid: { ...s.outfit.mid, enabled: !s.outfit.mid.enabled },
          },
        })),

      toggleTieEnabled: () =>
        set((s) => ({
          outfit: {
            ...s.outfit,
            tie: { ...s.outfit.tie, enabled: !s.outfit.tie.enabled },
          },
        })),

      wearFullSuit: () =>
        set((s) => {
          const hex = s.outfit.outer.hex;
          return {
            suitSynced: true,
            outfit: {
              ...s.outfit,
              outer: {
                ...s.outfit.outer,
                enabled: true,
                templateId:
                  s.outfit.outer.templateId === "db_coat"
                    ? "db_coat"
                    : "suit_blazer",
                state:
                  s.outfit.outer.templateId === "db_coat" ? "closed" : "open",
                hex,
              },
              mid: {
                ...s.outfit.mid,
                enabled: true,
                templateId: "waistcoat_01",
                hex,
              },
              base: {
                ...s.outfit.base,
                templateId: "formal_dress_shirt",
                tucked: true,
              },
              bottom: {
                ...s.outfit.bottom,
                templateId: "suit_trousers",
                hex,
              },
              shoes: {
                ...s.outfit.shoes,
                templateId: "oxford_shoes",
              },
            },
          };
        }),

      mixSeparates: () => set({ suitSynced: false }),

      saveCurrentOutfit: (name) => {
        const s = get();
        const record: SavedOutfitV2 = {
          id: newUuid(),
          name: name.trim() || `Outfit ${s.savedOutfits.length + 1}`,
          outerItemId: s.outfit.outer.enabled ? s.outfit.outer.itemId ?? null : null,
          outerState: s.outfit.outer.state,
          midItemId: s.outfit.mid.enabled ? s.outfit.mid.itemId ?? null : null,
          baseItemId: s.outfit.base.itemId ?? null,
          baseTucked: s.outfit.base.tucked,
          tieItemId: s.outfit.tie.enabled ? s.outfit.tie.itemId ?? null : null,
          bottomItemId: s.outfit.bottom.itemId ?? null,
          shoesItemId: s.outfit.shoes.itemId ?? null,
          soleTone: s.soleTone,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        set({ savedOutfits: [record, ...s.savedOutfits] });
        if (s.activeProfile) {
          void getAppServices().wardrobe.saveOutfit(
            {
              organizationId: s.activeProfile.organizationId,
              userId: s.activeProfile.id,
            },
            {
              id: record.id,
              name: record.name,
              outerItemId: record.outerItemId,
              outerState: record.outerState,
              midItemId: record.midItemId,
              baseItemId: record.baseItemId,
              baseTucked: record.baseTucked,
              tieItemId: record.tieItemId,
              bottomItemId: record.bottomItemId,
              shoesItemId: record.shoesItemId,
              soleTone: record.soleTone,
            }
          );
        }
      },

      loadSavedOutfit: (id) => {
        const s = get();
        const fit = s.savedOutfits.find((f) => f.id === id);
        if (!fit) return;
        const find = (itemId: string | null) =>
          itemId ? s.library.find((i) => i.id === itemId) : undefined;
        const outer = find(fit.outerItemId);
        const mid = find(fit.midItemId);
        const base = find(fit.baseItemId);
        const tie = find(fit.tieItemId);
        const bottom = find(fit.bottomItemId);
        const shoes = find(fit.shoesItemId);

        set({
          appTab: "outfit",
          soleTone: fit.soleTone,
          outfit: {
            ...s.outfit,
            outer: {
              ...s.outfit.outer,
              enabled: Boolean(outer),
              state: fit.outerState,
              itemId: outer?.id ?? null,
              templateId: outer?.templateId ?? s.outfit.outer.templateId,
              hex: outer?.hex ?? s.outfit.outer.hex,
            },
            mid: {
              ...s.outfit.mid,
              enabled: Boolean(mid),
              itemId: mid?.id ?? null,
              templateId: mid?.templateId ?? s.outfit.mid.templateId,
              hex: mid?.hex ?? s.outfit.mid.hex,
            },
            base: {
              ...s.outfit.base,
              itemId: base?.id ?? null,
              templateId: base?.templateId ?? s.outfit.base.templateId,
              hex: base?.hex ?? s.outfit.base.hex,
              tucked: fit.baseTucked,
            },
            tie: {
              ...s.outfit.tie,
              enabled: Boolean(tie),
              itemId: tie?.id ?? null,
              templateId: tie?.templateId ?? s.outfit.tie.templateId,
              hex: tie?.hex ?? s.outfit.tie.hex,
            },
            bottom: {
              ...s.outfit.bottom,
              itemId: bottom?.id ?? null,
              templateId: bottom?.templateId ?? s.outfit.bottom.templateId,
              hex: bottom?.hex ?? s.outfit.bottom.hex,
            },
            shoes: {
              ...s.outfit.shoes,
              itemId: shoes?.id ?? null,
              templateId: shoes?.templateId ?? s.outfit.shoes.templateId,
              hex: shoes?.hex ?? s.outfit.shoes.hex,
            },
          },
        });
      },

      deleteSavedOutfit: (id) => {
        set((s) => ({
          savedOutfits: s.savedOutfits.filter((f) => f.id !== id),
        }));
        const profile = get().activeProfile;
        if (profile) {
          void getAppServices().wardrobe.deleteOutfit(
            { organizationId: profile.organizationId, userId: profile.id },
            id
          );
        }
      },

      setShaderParam: (key, value) =>
        set((s) => ({
          shaderParams: { ...s.shaderParams, [key]: value },
        })),

      resetShaderParams: () => set({ shaderParams: DEFAULT_SHADER_PARAMS }),

      setAssetOverride: (key, url) =>
        set((s) => {
          const prev = s.assetOverrides[key];
          if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
          return { assetOverrides: { ...s.assetOverrides, [key]: url } };
        }),

      clearAssetOverride: (key) =>
        set((s) => {
          const prev = s.assetOverrides[key];
          if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
          const next = { ...s.assetOverrides };
          delete next[key];
          return { assetOverrides: next };
        }),

      setColorProfile: (colorProfile) => set({ colorProfile }),
      clearColorProfile: () => set({ colorProfile: null, lastRecipeCaption: null }),
      setActiveOccasion: (activeOccasion) => set({ activeOccasion }),
      setRoomIntent: (roomIntent) => set({ roomIntent }),
      setDressMeMode: (dressMeMode) => set({ dressMeMode }),

      toggleLockSlot: (slot) =>
        set((s) => {
          const next = { ...s.lockedSlots };
          const itemId = s.outfit[slot].itemId;
          if (next[slot]) {
            delete next[slot];
          } else if (itemId) {
            next[slot] = itemId;
          }
          return { lockedSlots: next };
        }),

      dressMe: (shuffleIdx = 0) => {
        const s = get();
        const orgId =
          s.activeProfile?.organizationId ?? "00000000-0000-4000-8000-000000000001";
        const userId =
          s.activeProfile?.id ?? "00000000-0000-4000-8000-000000000002";
        const domainItems: GarmentItem[] = s.library.map((i) => ({
          id: i.id,
          organizationId: orgId,
          ownerUserId: userId,
          name: i.name,
          slot: i.slot,
          templateId: i.templateId,
          hex: i.hex,
          status: i.status,
          stylingPreference: i.stylingPreference,
          priceMinor: majorToMinor(i.price),
          currency: "INR",
          ...createAuditMeta(),
        }));

        const recipes = generateOutfitRecipes(
          domainItems,
          s.colorProfile,
          s.wearLogs,
          s.vetoedSignatures,
          {
            occasion: s.activeOccasion,
            roomIntent: s.roomIntent,
            lockedSlots: s.lockedSlots,
            allowBrokenSuit: !s.suitSynced,
            dressMeMode: s.dressMeMode,
            savedOutfits: s.savedOutfits,
          }
        );
        if (recipes.length === 0) return null;
        const pick = recipes[shuffleIdx % recipes.length];
        const o = pick.outfit;
        set({
          lastRecipeCaption: pick.caption,
          lastRecipeBrief: pick.brief,
          outfit: {
            ...s.outfit,
            outer: {
              ...s.outfit.outer,
              enabled: Boolean(o.outer),
              ...(o.outer
                ? { itemId: o.outer.id, templateId: o.outer.templateId, hex: o.outer.hex }
                : {}),
            },
            base: {
              ...s.outfit.base,
              itemId: o.base.id,
              templateId: o.base.templateId,
              hex: o.base.hex,
              tucked: o.tucked,
            },
            bottom: {
              ...s.outfit.bottom,
              itemId: o.bottom.id,
              templateId: o.bottom.templateId,
              hex: o.bottom.hex,
            },
            shoes: {
              ...s.outfit.shoes,
              itemId: o.shoes.id,
              templateId: o.shoes.templateId,
              hex: o.shoes.hex,
            },
          },
        });
        return pick.caption;
      },

      styleLibraryItem: (id) => {
        const item = get().library.find((i) => i.id === id);
        if (!item) return null;
        set((s) => ({
          appTab: "outfit",
          selectedGarment: item.slot,
          lockedSlots: { [item.slot]: item.id },
          outfit: patchOutfitSlot(s.outfit, item.slot, {
            templateId: item.templateId,
            hex: item.hex,
            itemId: item.id,
            enabled:
              item.slot === "outer" ||
              item.slot === "mid" ||
              item.slot === "tie"
                ? true
                : undefined,
          }),
        }));
        return get().dressMe(0);
      },

      wearToday: () => {
        const s = get();
        const orgId =
          s.activeProfile?.organizationId ?? "00000000-0000-4000-8000-000000000001";
        const userId =
          s.activeProfile?.id ?? "00000000-0000-4000-8000-000000000002";
        const ids = [
          s.outfit.outer.enabled ? s.outfit.outer.itemId : null,
          s.outfit.mid.enabled ? s.outfit.mid.itemId : null,
          s.outfit.base.itemId,
          s.outfit.tie.enabled ? s.outfit.tie.itemId : null,
          s.outfit.bottom.itemId,
          s.outfit.shoes.itemId,
        ].filter((x): x is string => Boolean(x));

        const log: WearLog = {
          id: newUuid(),
          organizationId: orgId,
          ownerUserId: userId,
          outfitId: null,
          garmentItemIds: ids,
          wornOnDate: new Date().toISOString().slice(0, 10),
          ...createAuditMeta(),
        };
        set({ wearLogs: [log, ...s.wearLogs] });
        if (s.activeProfile) {
          void getAppServices().wardrobe.logWear(
            { organizationId: orgId, userId },
            {
              outfitId: null,
              garmentItemIds: ids,
              wornOnDate: log.wornOnDate,
            }
          );
        }
      },

      vetoCurrentOutfit: () => {
        const s = get();
        const find = (id?: string | null) =>
          id ? s.library.find((i) => i.id === id) : undefined;
        const base = find(s.outfit.base.itemId);
        const bottom = find(s.outfit.bottom.itemId);
        const shoes = find(s.outfit.shoes.itemId);
        if (!base || !bottom || !shoes) return;
        const outer = s.outfit.outer.enabled ? find(s.outfit.outer.itemId) : undefined;
        const sig = buildOutfitSignature({
          outer: outer
            ? ({ id: outer.id } as GarmentItem)
            : null,
          mid: null,
          base: { id: base.id } as GarmentItem,
          tie: null,
          bottom: { id: bottom.id } as GarmentItem,
          shoes: { id: shoes.id } as GarmentItem,
          tucked: s.outfit.base.tucked,
        });
        set({ vetoedSignatures: [sig, ...s.vetoedSignatures] });
      },
    }),
    {
      name: "wardrobe_library_v4",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        library: state.library,
        savedOutfits: state.savedOutfits,
        outfit: state.outfit,
        soleTone: state.soleTone,
        sceneMood: state.sceneMood,
        environmentOnClothes: state.environmentOnClothes,
        shaderParams: state.shaderParams,
        suitSynced: state.suitSynced,
        colorProfile: state.colorProfile,
        dressMeMode: state.dressMeMode,
        wearLogs: state.wearLogs,
        vetoedSignatures: state.vetoedSignatures,
      }),
    }
  )
);
