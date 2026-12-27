import {
  deltaE00Hex,
  hexToCielab,
  hexToLinearRgb,
  linearRgbToOklab,
  oklabToOklch,
} from "@/core/color/colorSpace";
import { ColorProfileV2 } from "@/core/domain/colorProfile";
import { GarmentItem } from "@/core/domain/schemas";
import { KnowledgeRule, OutfitEvaluationContext } from "./types";
import { ROOM_INTENT_VECTORS } from "./contextPsychology.kb";
import { getPersonaSpec } from "./wearerAndPersonas.kb";

/**
 * 16-Season OKLCH Envelopes + Sister-Season Bridges.
 * Strictly advisory coordinate blueprints; consultant overrides always outrank these.
 */
export const SIXTEEN_SEASON_ENVELOPES = [
  { id: "deep_autumn", label: "Deep Autumn", temp: [0.35, 0.9] as const, value: [0.22, 0.88] as const, chroma: [0.03, 0.14] as const, sister: "deep_winter" },
  { id: "true_autumn", label: "True Autumn", temp: [0.6, 1.0] as const, value: [0.28, 0.84] as const, chroma: [0.04, 0.18] as const, sister: "true_spring" },
  { id: "soft_autumn", label: "Soft Autumn", temp: [0.15, 0.55] as const, value: [0.35, 0.86] as const, chroma: [0.01, 0.11] as const, sister: "soft_summer" },
  { id: "warm_autumn", label: "Warm Autumn", temp: [0.55, 0.95] as const, value: [0.3, 0.85] as const, chroma: [0.04, 0.16] as const, sister: "warm_spring" },
  { id: "deep_winter", label: "Deep Winter", temp: [-0.8, -0.25] as const, value: [0.12, 0.94] as const, chroma: [0.01, 0.2] as const, sister: "deep_autumn" },
  { id: "true_winter", label: "True Winter", temp: [-1.0, -0.6] as const, value: [0.12, 0.96] as const, chroma: [0.01, 0.24] as const, sister: "true_summer" },
  { id: "bright_winter", label: "Bright Winter", temp: [-0.65, -0.15] as const, value: [0.14, 0.96] as const, chroma: [0.04, 0.26] as const, sister: "bright_spring" },
  { id: "cool_winter", label: "Cool Winter", temp: [-0.95, -0.5] as const, value: [0.14, 0.95] as const, chroma: [0.02, 0.22] as const, sister: "cool_summer" },
  { id: "soft_summer", label: "Soft Summer", temp: [-0.55, -0.15] as const, value: [0.36, 0.88] as const, chroma: [0.01, 0.1] as const, sister: "soft_autumn" },
  { id: "true_summer", label: "True Summer", temp: [-0.95, -0.55] as const, value: [0.32, 0.9] as const, chroma: [0.02, 0.14] as const, sister: "true_winter" },
  { id: "light_summer", label: "Light Summer", temp: [-0.55, -0.15] as const, value: [0.5, 0.95] as const, chroma: [0.01, 0.12] as const, sister: "light_spring" },
  { id: "cool_summer", label: "Cool Summer", temp: [-0.9, -0.45] as const, value: [0.34, 0.91] as const, chroma: [0.02, 0.13] as const, sister: "cool_winter" },
  { id: "light_spring", label: "Light Spring", temp: [0.2, 0.65] as const, value: [0.52, 0.95] as const, chroma: [0.02, 0.15] as const, sister: "light_summer" },
  { id: "true_spring", label: "True Spring", temp: [0.6, 1.0] as const, value: [0.38, 0.92] as const, chroma: [0.04, 0.2] as const, sister: "true_autumn" },
  { id: "bright_spring", label: "Bright Spring", temp: [0.2, 0.65] as const, value: [0.24, 0.94] as const, chroma: [0.04, 0.24] as const, sister: "bright_winter" },
  { id: "warm_spring", label: "Warm Spring", temp: [0.55, 0.95] as const, value: [0.4, 0.92] as const, chroma: [0.04, 0.18] as const, sister: "warm_autumn" },
] as const;

function getOklch(hex: string) {
  return oklabToOklch(linearRgbToOklab(hexToLinearRgb(hex)));
}

function minDeltaE00(hex: string, swatches: { hex: string }[]): number {
  if (swatches.length === 0) return 999;
  let best = 999;
  for (const s of swatches) {
    const d = deltaE00Hex(hex, s.hex);
    if (d < best) best = d;
  }
  return best;
}

export function hueDiffDeg(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * Classifies whether a garment color acts as a true wardrobe neutral
 * (achromatic, very dark neutral, crisp/warm white, or muted sand/taupe/khaki).
 * Chromatic colors (light blue, maroon, olive/forest green, rust, teal) return false.
 */
export function isWardrobeNeutralHex(hex: string): boolean {
  const lch = getOklch(hex);
  if (lch.C < 0.032) return true;
  if (lch.L < 0.28 && lch.C < 0.055) return true;
  if (lch.L > 0.86 && lch.C < 0.04) return true;
  if (lch.H >= 55 && lch.H <= 105 && lch.C < 0.058) return true;
  return false;
}

export function isInPaletteAnchor(
  hex: string,
  profile: ColorProfileV2
): boolean {
  const good = [
    ...profile.palette.coreNeutrals,
    ...profile.palette.lightBases,
    ...profile.palette.powerAccents,
  ];
  const goodDist = minDeltaE00(hex, good);
  const avoidDist = minDeltaE00(hex, profile.palette.hardAvoids);
  return goodDist <= 14 && !(avoidDist <= 8.5 && avoidDist < goodDist);
}

/**
 * A jacket can optically rescue a borderline/avoid base only if the jacket is
 * a true neutral / coreNeutral (not a hardAvoid), OR an in-palette analogous
 * shade (hue distance <= 45°, e.g., deep navy over light blue, forest over sage).
 * Unrelated powerAccents (e.g., maroon over light blue) cannot rescue.
 */
export function isJacketRescueAnchor(
  outerHex: string,
  baseHex: string,
  profile: ColorProfileV2
): boolean {
  const good = [
    ...profile.palette.coreNeutrals,
    ...profile.palette.lightBases,
    ...profile.palette.powerAccents,
  ];
  const goodDist = minDeltaE00(outerHex, good);
  const avoidDist = minDeltaE00(outerHex, profile.palette.hardAvoids);
  if (avoidDist <= 8.5 && avoidDist < goodDist) return false;

  const neutralDist = minDeltaE00(outerHex, profile.palette.coreNeutrals);
  if (neutralDist <= 14 || isWardrobeNeutralHex(outerHex)) {
    return true;
  }

  if (isInPaletteAnchor(outerHex, profile)) {
    const outerLch = getOklch(outerHex);
    const baseLch = getOklch(baseHex);
    if (hueDiffDeg(outerLch.H, baseLch.H) <= 45) {
      return true;
    }
  }
  return false;
}

export function isPersonalSoloAllowed(
  piece: GarmentItem,
  profile: ColorProfileV2
): boolean {
  return (
    piece.stylingPreference === "solo_ok" ||
    Boolean(profile.overrideNotes?.forceAllowIds?.includes(piece.id))
  );
}

export function getFaceFramePieces(ctx: OutfitEvaluationContext) {
  return [
    ...(ctx.outer ? [ctx.outer] : []),
    ctx.base,
    ...(ctx.tie ? [ctx.tie] : []),
  ];
}

export const COLOR_OPTICS_RULES: KnowledgeRule<OutfitEvaluationContext>[] = [
  {
    id: "OPT-01",
    evidenceTier: "physics",
    domain: "colorOptics",
    precedence: 3,
    weight: 25,
    caveat:
      "Chromatic induction peaks inside <=15° of the face when garment-skin ΔL* < 20 (Kirschmann's 4th Law); low-chroma neutrals (C_OK < 0.025) induce minimal shift.",
    evaluate(ctx) {
      const profile = ctx.colorProfile;
      if (!profile || !profile.isEnabled || !profile.rules.strictNearFace) {
        return null;
      }

      const mode = ctx.dressMeMode ?? "balanced";
      const good = [
        ...profile.palette.coreNeutrals,
        ...profile.palette.lightBases,
        ...profile.palette.powerAccents,
      ];
      const outerIsAnchor = Boolean(
        ctx.outer && isJacketRescueAnchor(ctx.outer.hex, ctx.base.hex, profile)
      );
      const facePieces = getFaceFramePieces(ctx);
      let penalty = 0;
      let flaggedName: string | null = null;
      let flaggedHardAvoid = false;
      let jacketRescued = false;

      const hardScale =
        mode === "best_match" ? 1.0 : mode === "balanced" ? 0.8 : 0.4;
      const softScale =
        mode === "best_match" ? 1.0 : mode === "balanced" ? 0.65 : 0.4;

      for (const piece of facePieces) {
        const isBase = piece.id === ctx.base.id;
        if (isBase && isPersonalSoloAllowed(piece, profile)) {
          continue;
        }

        const lch = getOklch(piece.hex);
        const goodDist = minDeltaE00(piece.hex, good);
        const avoidDist = minDeltaE00(piece.hex, profile.palette.hardAvoids);
        const isAvoid = avoidDist <= 8.5 && avoidDist < goodDist;
        const isJetBlack =
          profile.axes.temperature > 0.2 && lch.L < 0.22 && lch.C < 0.025;

        if (!isAvoid && !isJetBlack) continue;

        if (isBase && ctx.outer && outerIsAnchor) {
          jacketRescued = true;
          continue;
        }

        if (isAvoid) {
          flaggedHardAvoid = true;
          flaggedName = piece.name;
          // Plain/zero-print garments amplify induction via gamut expansion (OPT-05)
          const patternBoost = (piece.pattern ?? "plain") === "plain" ? 1.15 : 1.0;
          penalty -= Math.round(18 * patternBoost * hardScale);
        } else if (isJetBlack) {
          flaggedName = flaggedName ?? piece.name;
          penalty -= Math.round(8 * softScale);
        }
      }

      if (jacketRescued && penalty === 0 && ctx.outer) {
        return {
          ruleId: "OPT-01",
          evidenceTier: "physics",
          domain: "colorOptics",
          precedence: 3,
          deltaScore: 4,
          alertCode: "JACKET_RESCUE",
          severity: "info",
          message: `${ctx.outer.name} frames the neckline and shoulders in your palette, balancing ${ctx.base.name} underneath.`,
          caveat: this.caveat,
        };
      }

      if (penalty === 0) {
        if (ctx.base.stylingPreference === "prefer_jacket") {
          if (ctx.outer) {
            return {
              ruleId: "OPT-01",
              evidenceTier: "physics",
              domain: "colorOptics",
              precedence: 3,
              deltaScore: 6,
              alertCode: "JACKET_RESCUE",
              severity: "info",
              message: `${ctx.outer.name} frames the neckline and shoulders in your palette, balancing ${ctx.base.name} underneath.`,
              caveat: this.caveat,
            };
          }
          if (profile.occasionRules[ctx.occasion]?.outerwear !== "none") {
            return {
              ruleId: "OPT-01",
              evidenceTier: "physics",
              domain: "colorOptics",
              precedence: 3,
              deltaScore: -10,
              severity: "info",
              message: `You prefer wearing ${ctx.base.name} layered with a jacket.`,
              caveat: this.caveat,
            };
          }
        }
        return null;
      }

      let totalDelta = Math.max(-25, penalty);
      if (ctx.base.stylingPreference === "prefer_jacket") {
        if (ctx.outer) {
          totalDelta += 6;
        } else if (profile.occasionRules[ctx.occasion]?.outerwear !== "none") {
          totalDelta = Math.max(-25, totalDelta - 10);
        }
      }

      const severity =
        mode === "full_closet"
          ? "watchout"
          : flaggedHardAvoid
          ? "hard"
          : "watchout";

      return {
        ruleId: "OPT-01",
        evidenceTier: "physics",
        domain: "colorOptics",
        precedence: 3,
        deltaScore: totalDelta,
        alertCode: flaggedHardAvoid ? "FACE_FRAME_AVOID" : "FACE_FRAME_JET_BLACK",
        severity,
        message: flaggedHardAvoid
          ? `${flaggedName} sits close to an avoided shade inside the face-frame zone (≤15°), which amplifies chromatic shift under your jawline.`
          : `${flaggedName} is very dark near the face; softer espresso, charcoal, or deep navy typically avoids a harsh chin-line jump.`,
        caveat: this.caveat,
      };
    },
  },
  {
    id: "OPT-02",
    evidenceTier: "physics",
    domain: "colorOptics",
    precedence: 3,
    weight: 0,
    caveat:
      "Chromatic induction drops off beyond 10°–23° below eye center; trousers and shoes (>23°) are exempt from face-frame undertone penalties.",
    evaluate(ctx) {
      const profile = ctx.colorProfile;
      if (!profile || !profile.isEnabled) return null;
      const shoeLab = hexToCielab(ctx.shoes.hex);
      const bottomLab = hexToCielab(ctx.bottom.hex);
      const blackBelowWaistAllowed =
        profile.overrideNotes?.belowWaistBlackAllowed ?? profile.rules.relaxedBelowWaist;
      if (blackBelowWaistAllowed && shoeLab.L < 22 && bottomLab.L < 40) {
        return {
          ruleId: "OPT-02",
          evidenceTier: "physics",
          domain: "colorOptics",
          precedence: 3,
          deltaScore: 0,
          severity: "info",
          message:
            "Dark footwear below dark trousers sits >23° from your face, outside the active chromatic-induction zone — passes cleanly with 0 optical penalty.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "OPT-03",
    evidenceTier: "physics",
    domain: "colorOptics",
    precedence: 3,
    weight: 18,
    caveat:
      "Exception: consultant-verified high-chroma Cool/Bright Olive profiles may wear clear jewel shades.",
    evaluate(ctx) {
      const profile = ctx.colorProfile;
      if (!profile || !profile.isEnabled || !profile.oliveFlag) return null;
      const outerIsAnchor = Boolean(
        ctx.outer && isJacketRescueAnchor(ctx.outer.hex, ctx.base.hex, profile)
      );
      for (const piece of getFaceFramePieces(ctx)) {
        if (
          piece.id === ctx.base.id &&
          (isPersonalSoloAllowed(piece, profile) || outerIsAnchor)
        ) {
          continue;
        }
        const lab = hexToCielab(piece.hex);
        const lch = getOklch(piece.hex);
        if (lab.L > 78 && lch.H >= 210 && lch.H <= 300) {
          return {
            ruleId: "OPT-03",
            evidenceTier: "physics",
            domain: "colorOptics",
            precedence: 3,
            deltaScore: -18,
            alertCode: "OLIVE_SALLOW_INDUCTION",
            severity: "watchout",
            message: `${piece.name} falls in cool pastel blue-violet near olive skin, which can induce a grey/sallow opponent shift.`,
            caveat: this.caveat,
          };
        }
      }
      return null;
    },
  },
  {
    id: "OPT-04",
    evidenceTier: "physics",
    domain: "colorOptics",
    precedence: 3,
    weight: 15,
    caveat:
      "Torso contrast should stay proportional to natural facial contrast so visual adaptation does not flatten mid-tone features.",
    evaluate(ctx) {
      const profile = ctx.colorProfile;
      if (!profile || !profile.isEnabled) return null;
      const baseL = hexToCielab(ctx.base.hex).L;
      const outerL = ctx.outer ? hexToCielab(ctx.outer.hex).L : hexToCielab(ctx.bottom.hex).L;
      const torsoDeltaL = Math.abs(outerL - baseL);
      const baseTarget =
        profile.contrastLevel === "high"
          ? 48
          : profile.contrastLevel === "medium_high"
          ? 38
          : profile.contrastLevel === "medium"
          ? 28
          : profile.contrastLevel === "low_medium"
          ? 20
          : 14;
      const persona = getPersonaSpec(profile.personaArchetype);
      const intentTarget = ROOM_INTENT_VECTORS[ctx.roomIntent].targetDeltaL;
      const target =
        ctx.roomIntent !== "auto"
          ? baseTarget * 0.35 + intentTarget * 0.65 + persona.deltaLOffset * 0.5
          : baseTarget + persona.deltaLOffset;
      const diff = Math.abs(torsoDeltaL - target);
      if (diff <= 20) {
        return {
          ruleId: "OPT-04",
          evidenceTier: "physics",
          domain: "colorOptics",
          precedence: 3,
          deltaScore: Math.round((1 - diff / 20) * 6),
          severity: "info",
          message: `Maintains a clean ${Math.round(torsoDeltaL)}-point lightness step aligned with your ${profile.contrastLevel.replace("_", "-")} contrast profile.`,
          caveat: this.caveat,
        };
      }
      return {
        ruleId: "OPT-04",
        evidenceTier: "physics",
        domain: "colorOptics",
        precedence: 3,
        deltaScore: -Math.min(15, Math.round((diff - 20) * 0.35 + 8)),
        alertCode: "CONTRAST_MISMATCH",
        severity: "info",
        message: `Torso lightness step (${Math.round(torsoDeltaL)}) drifts from your ${profile.contrastLevel.replace("_", "-")} target (~${target}); stepping base or outer lightness improves balance.`,
        caveat: this.caveat,
      };
    },
  },
  {
    id: "OPT-05",
    evidenceTier: "physics",
    domain: "colorOptics",
    precedence: 3,
    weight: 4,
    caveat:
      "Plain zero-print surrounds magnify undertone induction via gamut expansion (Brown & MacLeod, 1997).",
    evaluate(ctx) {
      const profile = ctx.colorProfile;
      if (!profile || !profile.isEnabled) return null;
      const mode = ctx.dressMeMode ?? "balanced";
      const modePenalty =
        mode === "best_match" ? -4 : mode === "balanced" ? -2 : 0;
      if (modePenalty === 0) return null;
      if (
        isPersonalSoloAllowed(ctx.base, profile) ||
        (ctx.outer && isJacketRescueAnchor(ctx.outer.hex, ctx.base.hex, profile))
      ) {
        return null;
      }
      const basePattern = ctx.base.pattern ?? "plain";
      if (basePattern !== "plain") return null;
      const good = [
        ...profile.palette.coreNeutrals,
        ...profile.palette.lightBases,
        ...profile.palette.powerAccents,
      ];
      const d = minDeltaE00(ctx.base.hex, good);
      if (d > 8 && d <= 16) {
        return {
          ruleId: "OPT-05",
          evidenceTier: "physics",
          domain: "colorOptics",
          precedence: 3,
          deltaScore: modePenalty,
          severity: "info",
          message:
            "Solid plain base sits near the edge of your palette, where uniform surrounds amplify subtle undertone shifts.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
];
