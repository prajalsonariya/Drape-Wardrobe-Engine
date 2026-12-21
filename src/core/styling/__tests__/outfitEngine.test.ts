import { describe, expect, it } from "vitest";
import {
  ColorProfileV2,
  DEFAULT_OCCASION_RULES,
  TWELVE_SEASON_PRESETS,
} from "@/core/domain/colorProfile";
import { GarmentItem, WearLog } from "@/core/domain/schemas";
import { createAuditMeta, newUuid } from "@/core/domain/invariants";
import {
  buildOutfitSignature,
  evaluateCandidatePurchase,
  generateOutfitRecipes,
} from "../outfitEngine";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";

function makeGarment(
  overrides: Partial<GarmentItem> &
    Pick<GarmentItem, "name" | "slot" | "templateId" | "hex">
): GarmentItem {
  return {
    id: newUuid(),
    organizationId: ORG_ID,
    ownerUserId: USER_ID,
    status: "owned",
    priceMinor: null,
    currency: "INR",
    ...createAuditMeta(),
    ...overrides,
  };
}

function makeDeepAutumnProfile(contrast: "low" | "high" = "high"): ColorProfileV2 {
  const preset = TWELVE_SEASON_PRESETS.find((p) => p.id === "deep_autumn")!;
  return {
    id: newUuid(),
    organizationId: ORG_ID,
    userId: USER_ID,
    isEnabled: true,
    consultantName: "Studio Lead",
    agencyName: "Atelier",
    seasonLabel: preset.label,
    axes: preset.axes,
    contrastLevel: contrast,
    palette: preset.palette,
    rules: {
      strictNearFace: true,
      relaxedBelowWaist: true,
      metals: preset.metals,
      preferredLeathers: preset.preferredLeathers,
      defaultTucked: false,
      preferLayering: true,
      consultantNotes: "",
    },
    occasionRules: DEFAULT_OCCASION_RULES,
    oliveFlag: false,
    personaArchetype: "balanced_classic",
    culturalContext: "global_minimalist",
    climateBias: "mild",
    faceShape: "unspecified",
    overrideNotes: {},
    updatedAt: new Date().toISOString(),
  };
}

describe("Outfit Recipe Engine & Deliberate Buy Check", () => {
  it("penalizes/rejects Hard Avoid shades near face in favor of palette matches", () => {
    const profile = makeDeepAutumnProfile("high");
    const goodTee = makeGarment({
      name: "Warm Cream Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#EAE2D3",
    });
    const avoidTee = makeGarment({
      name: "Icy Baby Blue Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#BDD8EC",
    });
    const pants = makeGarment({
      name: "Charcoal Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#2B2E34",
    });
    const shoes = makeGarment({
      name: "Cream Sneakers",
      slot: "shoes",
      templateId: "minimal_sneakers",
      hex: "#E5DFD3",
    });

    const recipes = generateOutfitRecipes(
      [goodTee, avoidTee, pants, shoes],
      profile,
      [],
      [],
      { occasion: "friends" }
    );

    expect(recipes.length).toBeGreaterThanOrEqual(2);
    expect(recipes[0].outfit.base.id).toBe(goodTee.id);
    expect(recipes[0].hasHardAvoidNearFace).toBe(false);
    expect(recipes[recipes.length - 1].hasHardAvoidNearFace).toBe(true);
  });

  it("ranks Low vs High contrast outfits according to ColorProfile.contrastLevel", () => {
    const espressoJacket = makeGarment({
      name: "Espresso Overshirt",
      slot: "outer",
      templateId: "overshirt_default",
      hex: "#3B281E",
    });
    const darkTee = makeGarment({
      name: "Charcoal Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#2E3035",
    });
    const creamTee = makeGarment({
      name: "Cream Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#EFE8DC",
    });
    const pants = makeGarment({
      name: "Dark Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#2B2E34",
    });
    const shoes = makeGarment({
      name: "Sneakers",
      slot: "shoes",
      templateId: "minimal_sneakers",
      hex: "#E5DFD3",
    });

    const highRecipes = generateOutfitRecipes(
      [espressoJacket, darkTee, creamTee, pants, shoes],
      makeDeepAutumnProfile("high"),
      [],
      [],
      { occasion: "smart_casual", lockedSlots: { outer: espressoJacket.id } }
    );
    expect(highRecipes[0].outfit.base.id).toBe(creamTee.id);

    const lowRecipes = generateOutfitRecipes(
      [espressoJacket, darkTee, creamTee, pants, shoes],
      makeDeepAutumnProfile("low"),
      [],
      [],
      { occasion: "smart_casual", lockedSlots: { outer: espressoJacket.id } }
    );
    expect(lowRecipes[0].outfit.base.id).toBe(darkTee.id);
  });

  it("flags muddy near-matches (same hue < 18 deg + small deltaL < 12)", () => {
    const oliveTop = makeGarment({
      name: "Olive Tee A",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#4F6B3A",
    });
    const muddyPants = makeGarment({
      name: "Almost-Same Olive Pants",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#587342",
    });
    const cleanPants = makeGarment({
      name: "Espresso Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#2F2622",
    });
    const shoes = makeGarment({
      name: "Sneakers",
      slot: "shoes",
      templateId: "minimal_sneakers",
      hex: "#E5DFD3",
    });

    const recipes = generateOutfitRecipes(
      [oliveTop, muddyPants, cleanPants, shoes],
      null,
      [],
      [],
      { occasion: "friends" }
    );

    expect(recipes[0].outfit.bottom.id).toBe(cleanPants.id);
    expect(recipes[0].hasMuddyClash).toBe(false);
    const muddy = recipes.find((r) => r.outfit.bottom.id === muddyPants.id);
    expect(muddy?.hasMuddyClash).toBe(true);
  });

  it("respects suit matching vs broken-suit allowance", () => {
    const navyBlazer = makeGarment({
      name: "Navy Blazer",
      slot: "outer",
      templateId: "suit_blazer",
      hex: "#1C2638",
    });
    const charcoalPants = makeGarment({
      name: "Charcoal Suit Trousers",
      slot: "bottom",
      templateId: "suit_trousers",
      hex: "#2B2E34",
    });
    const shirt = makeGarment({
      name: "Formal Shirt",
      slot: "base",
      templateId: "formal_dress_shirt",
      hex: "#F4F2EE",
    });
    const shoes = makeGarment({
      name: "Oxfords",
      slot: "shoes",
      templateId: "oxford_shoes",
      hex: "#3A251B",
    });

    const strict = generateOutfitRecipes(
      [navyBlazer, charcoalPants, shirt, shoes],
      null,
      [],
      [],
      { occasion: "serious", forceSuit: true, allowBrokenSuit: false }
    );
    expect(strict).toHaveLength(0);

    const broken = generateOutfitRecipes(
      [navyBlazer, charcoalPants, shirt, shoes],
      null,
      [],
      [],
      { occasion: "serious", forceSuit: true, allowBrokenSuit: true }
    );
    expect(broken.length).toBeGreaterThan(0);
  });

  it("suppresses vetoed outfit signatures completely", () => {
    const tee = makeGarment({
      name: "Cream Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#EAE2D3",
    });
    const pants = makeGarment({
      name: "Charcoal Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#2B2E34",
    });
    const shoes = makeGarment({
      name: "Sneakers",
      slot: "shoes",
      templateId: "minimal_sneakers",
      hex: "#E5DFD3",
    });

    const vetoSig = buildOutfitSignature({
      outer: null,
      mid: null,
      base: tee,
      tie: null,
      bottom: pants,
      shoes,
      tucked: false,
    });

    const wearLogs: WearLog[] = [];
    const recipes = generateOutfitRecipes(
      [tee, pants, shoes],
      null,
      wearLogs,
      [vetoSig],
      { occasion: "friends" }
    );
    expect(recipes).toHaveLength(0);
  });

  it("evaluates Buy Check redundancy (Delta-E <= 6) and Impulse Trap", () => {
    const existing = makeGarment({
      name: "Espresso Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#4A3326",
    });
    const pants = makeGarment({
      name: "Charcoal Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#2B2E34",
    });
    const shoes = makeGarment({
      name: "Sneakers",
      slot: "shoes",
      templateId: "minimal_sneakers",
      hex: "#E5DFD3",
    });

    const res = evaluateCandidatePurchase(
      { slot: "base", templateId: "tshirt_default", hex: "#4C3528" },
      [existing, pants, shoes],
      makeDeepAutumnProfile("high"),
      [],
      []
    );
    expect(res.redundantWith?.id).toBe(existing.id);
    expect(res.redundancyDeltaE).toBeLessThanOrEqual(6);
    expect(res.unlockedCount).toBeGreaterThanOrEqual(1);

    const trap = evaluateCandidatePurchase(
      { slot: "base", templateId: "tshirt_default", hex: "#BDD8EC" },
      [existing, pants, shoes],
      makeDeepAutumnProfile("high"),
      [],
      []
    );
    expect(trap.verdict).toBe("Impulse Trap");
  });
});
