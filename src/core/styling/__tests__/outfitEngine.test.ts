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

function makeDeepAutumnProfile(
  contrast: "low" | "medium_high" | "high" = "high"
): ColorProfileV2 {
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

  it("rescues a hard-avoid base underneath an in-palette jacket (Jacket Anchor Rescue)", () => {
    const profile = makeDeepAutumnProfile("high");
    const avoidTee = makeGarment({
      name: "Icy Baby Blue Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#BBD4E8",
    });
    const espressoJacket = makeGarment({
      name: "Espresso Overshirt",
      slot: "outer",
      templateId: "overshirt_default",
      hex: "#3B2820",
    });
    const pants = makeGarment({
      name: "Charcoal Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#34373B",
    });
    const shoes = makeGarment({
      name: "Cream Sneakers",
      slot: "shoes",
      templateId: "minimal_sneakers",
      hex: "#EFE7DA",
    });

    const recipes = generateOutfitRecipes(
      [avoidTee, espressoJacket, pants, shoes],
      profile,
      [],
      [],
      { occasion: "smart_casual", dressMeMode: "balanced" }
    );

    const rescued = recipes.find((r) => r.outfit.outer?.id === espressoJacket.id);
    const solo = recipes.find((r) => r.outfit.outer === null);

    expect(rescued).toBeDefined();
    expect(solo).toBeDefined();
    expect(rescued!.hasHardAvoidNearFace).toBe(false);
    expect(
      rescued!.evaluations.some((e) => e.alertCode === "JACKET_RESCUE")
    ).toBe(true);
    expect(rescued!.brief.opticalPhysicsNote).toContain(espressoJacket.name);
    expect(solo!.hasHardAvoidNearFace).toBe(true);
    expect(recipes.indexOf(rescued!)).toBeLessThan(recipes.indexOf(solo!));
  });

  it("honors stylingPreference solo_ok and prefer_jacket overrides", () => {
    const profile = makeDeepAutumnProfile("high");
    const soloOkAvoid = makeGarment({
      name: "Baby Blue Fav Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#BBD4E8",
      stylingPreference: "solo_ok",
    });
    const pants = makeGarment({
      name: "Charcoal Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#34373B",
    });
    const shoes = makeGarment({
      name: "Sneakers",
      slot: "shoes",
      templateId: "minimal_sneakers",
      hex: "#EFE7DA",
    });

    const soloRes = generateOutfitRecipes(
      [soloOkAvoid, pants, shoes],
      profile,
      [],
      [],
      { occasion: "friends", dressMeMode: "balanced" }
    );
    expect(soloRes[0].hasHardAvoidNearFace).toBe(false);
    expect(
      soloRes[0].evaluations.some((e) => e.alertCode === "FACE_FRAME_AVOID")
    ).toBe(false);

    const preferJacketTee = makeGarment({
      name: "Cream Graphic Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#EFE7DA",
      stylingPreference: "prefer_jacket",
    });
    const jacket = makeGarment({
      name: "Olive Overshirt",
      slot: "outer",
      templateId: "overshirt_default",
      hex: "#525B40",
    });
    const pjRes = generateOutfitRecipes(
      [preferJacketTee, jacket, pants, shoes],
      profile,
      [],
      [],
      { occasion: "friends", dressMeMode: "balanced" }
    );
    expect(pjRes[0].outfit.outer?.id).toBe(jacket.id);
    const pjSolo = pjRes.find((r) => r.outfit.outer === null);
    expect(pjSolo).toBeDefined();
    expect(pjRes[0].breakdown.knowledgeDelta).toBeGreaterThan(
      pjSolo!.breakdown.knowledgeDelta
    );
  });

  it("shifts rotation priority across best_match, balanced, and full_closet modes", () => {
    const profile = makeDeepAutumnProfile("high");
    const topPaletteTee = makeGarment({
      name: "Warm Cream Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#EFE7DA",
    });
    const altTee = makeGarment({
      name: "Sand Edge Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#A89B8B",
    });
    const pants = makeGarment({
      name: "Charcoal Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#34373B",
    });
    const shoes = makeGarment({
      name: "Cream Sneakers",
      slot: "shoes",
      templateId: "minimal_sneakers",
      hex: "#EFE7DA",
    });

    const now = new Date("2026-12-27T10:00:00.000Z");
    const makeLog = (daysAgo: number): WearLog => {
      const d = new Date(now.getTime() - daysAgo * 86400_000);
      return {
        id: newUuid(),
        organizationId: ORG_ID,
        ownerUserId: USER_ID,
        outfitId: null,
        garmentItemIds: [topPaletteTee.id],
        wornOnDate: d.toISOString().slice(0, 10),
        ...createAuditMeta(),
      };
    };
    const heavyLogs: WearLog[] = [
      makeLog(0),
      makeLog(1),
      makeLog(3),
      makeLog(5),
      makeLog(7),
      makeLog(10),
      makeLog(12),
    ];

    const bestMatch = generateOutfitRecipes(
      [topPaletteTee, altTee, pants, shoes],
      profile,
      heavyLogs,
      [],
      {
        occasion: "friends",
        dressMeMode: "best_match",
        nowIso: now.toISOString(),
      }
    );
    const fullCloset = generateOutfitRecipes(
      [topPaletteTee, altTee, pants, shoes],
      profile,
      heavyLogs,
      [],
      {
        occasion: "friends",
        dressMeMode: "full_closet",
        nowIso: now.toISOString(),
      }
    );

    const bestTop = bestMatch.find((r) => r.outfit.base.id === topPaletteTee.id)!;
    const bestAlt = bestMatch.find((r) => r.outfit.base.id === altTee.id)!;
    const fullTop = fullCloset.find((r) => r.outfit.base.id === topPaletteTee.id)!;
    const fullAlt = fullCloset.find((r) => r.outfit.base.id === altTee.id)!;

    // Rotation gap between unworn alt and heavily worn top should be strictly larger in full_closet
    expect(fullAlt.breakdown.rotation - fullTop.breakdown.rotation).toBeGreaterThan(
      bestAlt.breakdown.rotation - bestTop.breakdown.rotation
    );
    expect(fullCloset[0].outfit.base.id).toBe(altTee.id);
    expect(fullCloset[0].brief.rotationNote).toContain(altTee.name);
  });

  it("returns an MMR-diverse 12-item pool across distinct tops, bottoms, and jackets", () => {
    const profile = makeDeepAutumnProfile("medium_high");
    const bases = [
      makeGarment({ name: "Cream Tee", slot: "base", templateId: "tshirt_default", hex: "#EFE7DA" }),
      makeGarment({ name: "Ivory Shirt", slot: "base", templateId: "oxford_shirt", hex: "#F2ECE1" }),
      makeGarment({ name: "Olive Tee", slot: "base", templateId: "tshirt_default", hex: "#525B40" }),
      makeGarment({ name: "Rust Polo", slot: "base", templateId: "polo_default", hex: "#8D462F" }),
    ];
    const outers = [
      makeGarment({ name: "Espresso Overshirt", slot: "outer", templateId: "overshirt_default", hex: "#3B2820" }),
      makeGarment({ name: "Forest Jacket", slot: "outer", templateId: "overshirt_default", hex: "#284034" }),
      makeGarment({ name: "Navy Jacket", slot: "outer", templateId: "overshirt_default", hex: "#1F2B3E" }),
    ];
    const bottoms = [
      makeGarment({ name: "Charcoal Chinos", slot: "bottom", templateId: "chinos_default", hex: "#34373B" }),
      makeGarment({ name: "Sand Chinos", slot: "bottom", templateId: "chinos_default", hex: "#C8B89E" }),
      makeGarment({ name: "Espresso Trousers", slot: "bottom", templateId: "chinos_default", hex: "#3B2820" }),
    ];
    const shoes = [
      makeGarment({ name: "Cream Sneakers", slot: "shoes", templateId: "minimal_sneakers", hex: "#EFE7DA" }),
      makeGarment({ name: "Espresso Loafers", slot: "shoes", templateId: "penny_loafers", hex: "#3B2820" }),
    ];

    const pool = generateOutfitRecipes(
      [...bases, ...outers, ...bottoms, ...shoes],
      profile,
      [],
      [],
      { occasion: "smart_casual", dressMeMode: "balanced", maxResults: 12 }
    );

    expect(pool).toHaveLength(12);
    const distinctBases = new Set(pool.map((r) => r.outfit.base.id));
    const distinctBottoms = new Set(pool.map((r) => r.outfit.bottom.id));
    const distinctOuters = new Set(pool.map((r) => r.outfit.outer?.id ?? "none"));

    expect(distinctBases.size).toBeGreaterThanOrEqual(3);
    expect(distinctBottoms.size).toBeGreaterThanOrEqual(3);
    expect(distinctOuters.size).toBeGreaterThanOrEqual(3);
  });

  it("blocks clashing multi-hue combos (light blue + maroon jacket + green chinos) while allowing clean neutral anchors", () => {
    const profile = makeDeepAutumnProfile("medium_high");
    const lightBlueTee = makeGarment({ name: "Light Blue Tee", slot: "base", templateId: "tshirt_default", hex: "#9EC5E8" });
    const creamTee = makeGarment({ name: "Warm Cream Tee", slot: "base", templateId: "tshirt_default", hex: "#EFE7DA" });
    const maroonJacket = makeGarment({ name: "Maroon Jacket", slot: "outer", templateId: "overshirt_default", hex: "#5B2331" });
    const espressoOvershirt = makeGarment({ name: "Espresso Overshirt", slot: "outer", templateId: "overshirt_default", hex: "#3B2820" });
    const charcoalChinos = makeGarment({ name: "Charcoal Chinos", slot: "bottom", templateId: "chinos_default", hex: "#34373B" });
    const greenChinos = makeGarment({ name: "Green Chinos", slot: "bottom", templateId: "chinos_default", hex: "#4A5D3F" });
    const creamSneakers = makeGarment({ name: "Cream Sneakers", slot: "shoes", templateId: "minimal_sneakers", hex: "#EFE7DA" });

    const all = [
      lightBlueTee,
      creamTee,
      maroonJacket,
      espressoOvershirt,
      charcoalChinos,
      greenChinos,
      creamSneakers,
    ];

    // 1. Returned pool must exclude Light Blue + Maroon + Green clash when clean outfits exist
    const pool = generateOutfitRecipes(all, profile, [], [], {
      occasion: "smart_casual",
      dressMeMode: "balanced",
      maxResults: 12,
    });
    const circusInPool = pool.find(
      (r) =>
        r.outfit.base.id === lightBlueTee.id &&
        r.outfit.outer?.id === maroonJacket.id &&
        r.outfit.bottom.id === greenChinos.id
    );
    expect(circusInPool).toBeUndefined();
    expect(pool.every((r) => !r.hasColorClash)).toBe(true);

    // 2. When forced via locks, Light Blue + Maroon + Green is flagged hasColorClash and gets NO JACKET_RESCUE
    const forced = generateOutfitRecipes(all, profile, [], [], {
      occasion: "smart_casual",
      dressMeMode: "balanced",
      lockedSlots: {
        base: lightBlueTee.id,
        outer: maroonJacket.id,
        bottom: greenChinos.id,
      },
    });
    expect(forced[0].hasColorClash).toBe(true);
    expect(
      forced[0].evaluations.some((e) => e.alertCode === "JACKET_RESCUE")
    ).toBe(false);

    // 3. Maroon Jacket + Warm Cream Tee + Charcoal Chinos is clean (zero clash)
    const maroonClean = generateOutfitRecipes(all, profile, [], [], {
      occasion: "smart_casual",
      dressMeMode: "balanced",
      lockedSlots: {
        base: creamTee.id,
        outer: maroonJacket.id,
        bottom: charcoalChinos.id,
      },
    });
    expect(maroonClean[0].hasColorClash).toBe(false);

    // 4. Green Chinos + Warm Cream Tee + Espresso Overshirt is clean (zero clash)
    const greenClean = generateOutfitRecipes(all, profile, [], [], {
      occasion: "smart_casual",
      dressMeMode: "balanced",
      lockedSlots: {
        base: creamTee.id,
        outer: espressoOvershirt.id,
        bottom: greenChinos.id,
      },
    });
    expect(greenClean[0].hasColorClash).toBe(false);

    // 5. Light Blue Tee + Espresso Overshirt + Charcoal Chinos is rescued cleanly (zero clash)
    const blueRescued = generateOutfitRecipes(all, profile, [], [], {
      occasion: "smart_casual",
      dressMeMode: "balanced",
      lockedSlots: {
        base: lightBlueTee.id,
        outer: espressoOvershirt.id,
        bottom: charcoalChinos.id,
      },
    });
    expect(blueRescued[0].hasColorClash).toBe(false);
    expect(blueRescued[0].hasHardAvoidNearFace).toBe(false);
  });
});
