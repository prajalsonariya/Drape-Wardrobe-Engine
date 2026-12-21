import {
  deltaE00Hex,
  hexToCielab,
  hexToLinearRgb,
  linearRgbToOklab,
  oklabToOklch,
} from "@/core/color/colorSpace";
import { getTemplateDef } from "@/types/templates";
import { StylingOccasion } from "@/core/domain/colorProfile";
import { KnowledgeRule, OutfitEvaluationContext } from "./types";

const OCCASION_NORM_FORMALITY: Record<StylingOccasion, number> = {
  home: 1.5,
  errand: 2.0,
  friends: 2.8,
  smart_casual: 3.5,
  serious: 4.5,
  evening: 4.2,
};

function getOklch(hex: string) {
  return oklabToOklch(linearRgbToOklab(hexToLinearRgb(hex)));
}

function hueDiff(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

export type BuyCheckBiasCode =
  | "STORE_METAMERISM_REMINDER"
  | "ORPHAN_PIECE"
  | "REDUNDANCY_COMFORT_BIAS"
  | "IMPULSE_COLOR_TRAP";

export interface BuyCheckBiasAlert {
  code: BuyCheckBiasCode;
  title: string;
  message: string;
  evidenceTier: "physics" | "empirical" | "heuristic";
  severity: "info" | "watchout" | "hard";
}

export const ANTI_PSYCHOLOGY_RULES: KnowledgeRule<OutfitEvaluationContext>[] = [
  {
    id: "ANT-01",
    evidenceTier: "physics",
    domain: "antiPsychology",
    precedence: 3,
    weight: 20,
    caveat:
      "Exempt when ΔE00 < 2.0 (true visual match) or when both items share the same suitSetId.",
    evaluate(ctx) {
      const pairs = [
        ...(ctx.outer ? [[ctx.outer, ctx.base] as const, [ctx.outer, ctx.bottom] as const] : []),
        [ctx.base, ctx.bottom] as const,
      ];

      for (const [a, b] of pairs) {
        const defA = getTemplateDef(a.templateId);
        const defB = getTemplateDef(b.templateId);
        if (defA?.suitSetId && defA.suitSetId === defB?.suitSetId) continue;

        const dE00 = deltaE00Hex(a.hex, b.hex);
        const labA = hexToCielab(a.hex);
        const labB = hexToCielab(b.hex);
        const dL = Math.abs(labA.L - labB.L);
        const lchA = getOklch(a.hex);
        const lchB = getOklch(b.hex);
        const dH = hueDiff(lchA.H, lchB.H);
        const bothNearWhite = labA.L > 85 && labB.L > 85;

        if (dE00 >= 2.0 && dE00 <= 9.0 && dL < 12.0 && (dH < 18 || bothNearWhite)) {
          return {
            ruleId: "ANT-01",
            evidenceTier: "physics",
            domain: "antiPsychology",
            precedence: 3,
            deltaScore: -20,
            alertCode: "UNCANNY_NEAR_MATCH",
            severity: "hard",
            message: `${a.name} and ${b.name} sit in an uncanny near-match zone (ΔE00 ${dE00.toFixed(1)}, ΔL* ${dL.toFixed(1)}). Step lightness by ≥18 or pair a contrasting neutral.`,
            caveat: this.caveat,
          };
        }
      }
      return null;
    },
  },
  {
    id: "ANT-02",
    evidenceTier: "physics",
    domain: "antiPsychology",
    precedence: 3,
    weight: 16,
    caveat:
      "Exempt for explicit high-visibility sportswear or deliberate stand-out statement intent.",
    evaluate(ctx) {
      if (ctx.roomIntent === "stand_out") return null;
      const face = [ctx.outer, ctx.base, ctx.tie].filter(Boolean);
      const neon = face.find((i) => getOklch(i!.hex).C > 0.18);
      if (!neon) return null;
      return {
        ruleId: "ANT-02",
        evidenceTier: "physics",
        domain: "antiPsychology",
        precedence: 3,
        deltaScore: -16,
        alertCode: "GAZE_HIJACK",
        severity: "watchout",
        message: `${neon.name} carries very high chroma near your face, pulling visual attention away from eye contact.`,
        caveat: this.caveat,
      };
    },
  },
  {
    id: "ANT-03",
    evidenceTier: "physics",
    domain: "antiPsychology",
    precedence: 3,
    weight: 10,
    caveat:
      "Exempt in black-tie evening wear where satin lapels provide specular edge separation.",
    evaluate(ctx) {
      if (!ctx.outer || ctx.occasion === "evening") return null;
      const lO = hexToCielab(ctx.outer.hex).L;
      const lB = hexToCielab(ctx.base.hex).L;
      const sameSmoothMatte =
        (ctx.outer.fabricFinish ?? "matte") === (ctx.base.fabricFinish ?? "matte") &&
        (ctx.outer.fabricFinish ?? "matte") === "matte";
      if (lO < 25 && lB < 25 && Math.abs(lO - lB) < 12 && sameSmoothMatte) {
        return {
          ruleId: "ANT-03",
          evidenceTier: "physics",
          domain: "antiPsychology",
          precedence: 3,
          deltaScore: -10,
          alertCode: "FLAT_DARK_VOID",
          severity: "watchout",
          message:
            "Two ultra-dark smooth matte torso layers collapse edge definition; swap in a textured weave or lift base lightness.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "ANT-04",
    evidenceTier: "empirical",
    domain: "antiPsychology",
    precedence: 4,
    weight: 22,
    caveat:
      "Optimal positive offset sits 0 to +1.0 formality level above the room norm.",
    evaluate(ctx) {
      const fBase = getTemplateDef(ctx.base.templateId)?.formality ?? 3;
      const fOuter = ctx.outer ? getTemplateDef(ctx.outer.templateId)?.formality ?? 3 : fBase;
      const fBottom = getTemplateDef(ctx.bottom.templateId)?.formality ?? 3;
      const outfitF = (Math.max(fBase, fOuter) + fBottom) / 2;
      const normF = OCCASION_NORM_FORMALITY[ctx.occasion];
      const diff = outfitF - normF;

      if (Math.abs(diff) >= 2.0) {
        const direction = diff > 0 ? "overdressed" : "underdressed";
        return {
          ruleId: "ANT-04",
          evidenceTier: "empirical",
          domain: "antiPsychology",
          precedence: 4,
          deltaScore: -22,
          alertCode: "SOCIAL_FRICTION_MISMATCH",
          severity: "hard",
          message: `This outfit reads noticeably ${direction} for this setting (formality gap ${Math.abs(diff).toFixed(1)} tiers).`,
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
];
