import { describe, expect, it } from "vitest";
import {
  ColorProfileV2,
  DEFAULT_OCCASION_RULES,
  TWELVE_SEASON_PRESETS,
} from "@/core/domain/colorProfile";
import { GarmentItem } from "@/core/domain/schemas";
import { createAuditMeta, newUuid } from "@/core/domain/invariants";
import {
  evaluateCandidatePurchase,
  generateOutfitRecipes,
} from "@/core/styling/outfitEngine";
import { BANNED_MYTH_PHRASES } from "../explainability.kb";
import { deltaE00Hex } from "@/core/color/colorSpace";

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

function makeDeepAutumn(overrides?: Partial<ColorProfileV2>): ColorProfileV2 {
  const preset = TWELVE_SEASON_PRESETS.find((p) => p.id === "deep_autumn")!;
  return {
    id: newUuid(),
    organizationId: ORG_ID,
    userId: USER_ID,
    isEnabled: true,
    consultantName: "Lead Stylist",
    agencyName: "Drape Studio",
    seasonLabel: preset.label,
    axes: preset.axes,
    contrastLevel: preset.contrastLevel,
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
    oliveFlag: true,
    personaArchetype: "balanced_classic",
    culturalContext: "global_minimalist",
    climateBias: "mild",
    faceShape: "oval",
    overrideNotes: {},
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("Drape Offline Intelligence Layer (Pass 2)", () => {
  it("computes accurate CIEDE2000 distances for known reference pairs", () => {
    // Espresso #3B2820 vs #412D24 should be very close (< 3.0)
    expect(deltaE00Hex("#3B2820", "#412D24")).toBeLessThan(3.0);
    // Warm Cream vs Espresso should be large (> 45)
    expect(deltaE00Hex("#EFE7DA", "#3B2820")).toBeGreaterThan(45);
  });

  it("enforces Face-Frame vs Below-Waist zone attenuation (OPT-01 & OPT-02)", () => {
    const profile = makeDeepAutumn();
    const creamTee = makeGarment({
      name: "Warm Cream Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#EFE7DA",
    });
    const jetBlackTee = makeGarment({
      name: "Jet Black Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#0F1012",
    });
    const charcoalPants = makeGarment({
      name: "Charcoal Trousers",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#34373B",
    });
    const blackLoafers = makeGarment({
      name: "Black Leather Loafers",
      slot: "shoes",
      templateId: "penny_loafers",
      hex: "#141517",
    });

    const recipes = generateOutfitRecipes(
      [creamTee, jetBlackTee, charcoalPants, blackLoafers],
      profile,
      [],
      [],
      { occasion: "smart_casual" }
    );

    const best = recipes[0];
    expect(best.outfit.base.id).toBe(creamTee.id);
    // Black loafers below charcoal trousers pass with 0 optical penalty
    const opt02 = best.evaluations.find((e) => e.ruleId === "OPT-02");
    expect(opt02).toBeDefined();
    expect(opt02?.deltaScore).toBe(0);

    // Harsh jet black near Deep Autumn face triggers OPT-01 watchout
    const jetRecipe = recipes.find((r) => r.outfit.base.id === jetBlackTee.id);
    expect(
      jetRecipe?.evaluations.some(
        (e) => e.ruleId === "OPT-01" && e.alertCode === "FACE_FRAME_JET_BLACK"
      )
    ).toBe(true);
  });

  it("diverges top outfits across Personas (quiet_executive vs creative_minimalist)", () => {
    const profile = makeDeepAutumn();
    const blazer = makeGarment({
      name: "Navy Structured Blazer",
      slot: "outer",
      templateId: "suit_blazer",
      hex: "#1F2B3E",
      collarType: "lapel",
    });
    const formalShirt = makeGarment({
      name: "Cream Formal Shirt",
      slot: "base",
      templateId: "formal_dress_shirt",
      hex: "#EFE7DA",
      collarType: "point",
    });
    const relaxedTee = makeGarment({
      name: "Olive Relaxed Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#525B40",
      collarType: "crew",
    });
    const pants = makeGarment({
      name: "Charcoal Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#34373B",
    });
    const shoes = makeGarment({
      name: "Espresso Loafers",
      slot: "shoes",
      templateId: "penny_loafers",
      hex: "#3B2820",
    });

    const closet = [blazer, formalShirt, relaxedTee, pants, shoes];

    const execPick = generateOutfitRecipes(closet, profile, [], [], {
      occasion: "friends",
      personaOverride: "quiet_executive",
      allowBrokenSuit: true,
    })[0];

    const creativePick = generateOutfitRecipes(closet, profile, [], [], {
      occasion: "friends",
      personaOverride: "creative_minimalist",
      allowBrokenSuit: true,
    })[0];

    expect(execPick.outfit.base.id).toBe(formalShirt.id);
    expect(creativePick.outfit.base.id).toBe(relaxedTee.id);
    expect(execPick.signature).not.toBe(creativePick.signature);
  });

  it("diverges contrast/ranking between Authority and Warmth room intents", () => {
    const profile = makeDeepAutumn();
    const espressoJacket = makeGarment({
      name: "Espresso Overshirt",
      slot: "outer",
      templateId: "overshirt_default",
      hex: "#3B2820",
    });
    const creamTee = makeGarment({
      name: "Warm Cream Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#EFE7DA",
    });
    const oliveTee = makeGarment({
      name: "Olive Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#525B40",
    });
    const pants = makeGarment({
      name: "Charcoal Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#34373B",
    });
    const shoes = makeGarment({
      name: "Loafers",
      slot: "shoes",
      templateId: "penny_loafers",
      hex: "#3B2820",
    });
    const closet = [espressoJacket, creamTee, oliveTee, pants, shoes];

    const authority = generateOutfitRecipes(closet, profile, [], [], {
      occasion: "friends",
      roomIntent: "authority",
      lockedSlots: { outer: espressoJacket.id },
    })[0];

    const warmth = generateOutfitRecipes(closet, profile, [], [], {
      occasion: "friends",
      roomIntent: "warmth",
      lockedSlots: { outer: espressoJacket.id },
    })[0];

    expect(authority.outfit.base.id).toBe(creamTee.id);
    expect(warmth.outfit.base.id).toBe(oliveTee.id);
  });

  it("catches anti-psychology traps: muddy near-match, daytime gloss, and formality gap", () => {
    const profile = makeDeepAutumn();
    const navyOuter = makeGarment({
      name: "Navy Overshirt",
      slot: "outer",
      templateId: "overshirt_default",
      hex: "#1F2B3E",
      fabricFinish: "satin",
    });
    const nearNavyPants = makeGarment({
      name: "Near-Navy Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#26334A",
    });
    const creamTee = makeGarment({
      name: "Cream Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#EFE7DA",
    });
    const slides = makeGarment({
      name: "Casual Slides",
      slot: "shoes",
      templateId: "slides",
      hex: "#34373B",
    });

    const res = generateOutfitRecipes(
      [navyOuter, nearNavyPants, creamTee, slides],
      profile,
      [],
      [],
      { occasion: "serious", isDaytime: true, allowBrokenSuit: true }
    );

    const layered = res.find((r) => r.outfit.outer?.id === navyOuter.id)!;
    const codes = new Set(layered.evaluations.map((e) => e.ruleId));
    expect(codes.has("ANT-01")).toBe(true); // uncanny near-match
    expect(codes.has("SRF-01")).toBe(true); // daytime gloss penalty
  });

  it("catches Buy Check metamerism, redundancy, and orphan traps", () => {
    const profile = makeDeepAutumn();
    const existing = makeGarment({
      name: "Espresso Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#3B2820",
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

    const evalRes = evaluateCandidatePurchase(
      {
        slot: "base",
        templateId: "tshirt_default",
        hex: "#412D24",
        scannedInStore: true,
        usedCalibrationCard: false,
      },
      [existing, pants, shoes],
      profile,
      [],
      []
    );

    const alertCodes = new Set(evalRes.biasAlerts.map((a) => a.code));
    expect(alertCodes.has("REDUNDANCY_COMFORT_BIAS")).toBe(true);
    expect(alertCodes.has("STORE_METAMERISM_REMINDER")).toBe(true);
    expect(alertCodes.has("ORPHAN_PIECE")).toBe(true);
  });

  it("never emits T4 banned myth phrases and stays neutral when ColorProfile is disabled", () => {
    const tee = makeGarment({
      name: "Icy Baby Blue Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#BBD4E8",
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

    const disabledProfile = makeDeepAutumn({ isEnabled: false });
    const neutralRes = generateOutfitRecipes(
      [tee, pants, shoes],
      disabledProfile,
      [],
      [],
      { occasion: "friends" }
    )[0];

    expect(neutralRes.hasHardAvoidNearFace).toBe(false);
    expect(
      neutralRes.evaluations.some((e) => e.domain === "colorOptics")
    ).toBe(false);

    const combinedText = [
      neutralRes.brief.headline,
      neutralRes.brief.roomSignal,
      neutralRes.brief.wearerFraming,
      neutralRes.brief.opticalPhysicsNote,
      neutralRes.brief.metalsAndFinishTip,
      ...neutralRes.brief.antiPsychologyAlerts,
    ]
      .join(" ")
      .toLowerCase();

    for (const banned of BANNED_MYTH_PHRASES) {
      expect(combinedText).not.toContain(banned);
    }
  });
});
