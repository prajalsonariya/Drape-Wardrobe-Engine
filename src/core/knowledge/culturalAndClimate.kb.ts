import {
  hexToCielab,
  hexToLinearRgb,
  linearRgbToOklab,
  oklabToOklch,
} from "@/core/color/colorSpace";
import { KnowledgeRule, OutfitEvaluationContext } from "./types";

function getOklch(hex: string) {
  return oklabToOklch(linearRgbToOklab(hexToLinearRgb(hex)));
}

export const CULTURAL_AND_CLIMATE_RULES: KnowledgeRule<OutfitEvaluationContext>[] = [
  {
    id: "CLT-01",
    evidenceTier: "heuristic",
    domain: "culturalAndClimate",
    precedence: 2,
    weight: 35,
    caveat:
      "Relax black for evening sangeet/cocktail receptions; relax white for South Indian gold-bordered kasavu or explicit invite codes.",
    evaluate(ctx) {
      const culture = ctx.colorProfile?.culturalContext ?? "global_minimalist";
      if (culture !== "south_asian" || ctx.occasion !== "serious") return null;
      const baseLab = hexToCielab(ctx.base.hex);
      const outerLab = ctx.outer ? hexToCielab(ctx.outer.hex) : baseLab;
      const isDominantBlack = outerLab.L < 14 && hexToCielab(ctx.bottom.hex).L < 16;
      if (isDominantBlack && ctx.roomIntent === "warmth") {
        return {
          ruleId: "CLT-01",
          evidenceTier: "heuristic",
          domain: "culturalAndClimate",
          precedence: 2,
          deltaScore: -15,
          alertCode: "CULTURAL_DARK_CAUTION",
          severity: "watchout",
          message:
            "All-black can feel stark in traditional South Asian daytime/ceremonial gatherings; midnight navy, forest, or deep plum reads safer.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "CLT-02",
    evidenceTier: "heuristic",
    domain: "culturalAndClimate",
    precedence: 4,
    weight: 25,
    caveat:
      "Applies to South Asian wedding guests; acceptable for Diwali, Navratri, or small accents.",
    evaluate(ctx) {
      const culture = ctx.colorProfile?.culturalContext ?? "global_minimalist";
      if (culture !== "south_asian") return null;
      const outerLch = ctx.outer ? getOklch(ctx.outer.hex) : null;
      const bottomLch = getOklch(ctx.bottom.hex);
      const isBridalRed = (lch: { H: number; C: number }) =>
        lch.H >= 15 && lch.H <= 35 && lch.C > 0.14;
      if (outerLch && isBridalRed(outerLch) && isBridalRed(bottomLch)) {
        return {
          ruleId: "CLT-02",
          evidenceTier: "heuristic",
          domain: "culturalAndClimate",
          precedence: 4,
          deltaScore: -25,
          alertCode: "BRIDAL_RED_OVERLAP",
          severity: "watchout",
          message:
            "Head-to-toe bright red overlaps bridal palettes in many South Asian weddings; deep burgundy, forest green, or teal keeps focus appropriate.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "CLT-03",
    evidenceTier: "heuristic",
    domain: "culturalAndClimate",
    precedence: 4,
    weight: 6,
    caveat:
      "Keep OPT-01 face-frame undertone alignment active when raising festive chroma.",
    evaluate(ctx) {
      const culture = ctx.colorProfile?.culturalContext ?? "global_minimalist";
      if (culture !== "south_asian" || ctx.occasion !== "evening") return null;
      const hasJewel = [ctx.outer, ctx.base].some(
        (i) => i && getOklch(i.hex).C >= 0.08 && getOklch(i.hex).C <= 0.17
      );
      if (!hasJewel) return null;
      return {
        ruleId: "CLT-03",
        evidenceTier: "heuristic",
        domain: "culturalAndClimate",
        precedence: 4,
        deltaScore: 6,
        severity: "info",
        message:
          "Rich muted jewel tones sit naturally in South Asian evening and festive lighting.",
        caveat: this.caveat,
      };
    },
  },
  {
    id: "CLT-04",
    evidenceTier: "physics",
    domain: "culturalAndClimate",
    precedence: 2,
    weight: 40,
    caveat:
      "Thermal penalty lifts when indoorAC === true (climate-controlled office or banquet).",
    evaluate(ctx) {
      const climate = ctx.colorProfile?.climateBias ?? "mild";
      if (climate !== "hot_humid" || ctx.indoorAC) return null;

      const items = [ctx.outer, ctx.mid, ctx.base, ctx.bottom].filter(
        (x): x is NonNullable<typeof x> => Boolean(x)
      );
      const layerCount = [ctx.outer, ctx.mid, ctx.base].filter(Boolean).length;
      const hasHeavy = items.some((i) => i.fabricWeight === "heavy");

      if (layerCount > 2 || hasHeavy) {
        return {
          ruleId: "CLT-04",
          evidenceTier: "physics",
          domain: "culturalAndClimate",
          precedence: 2,
          deltaScore: -40,
          alertCode: "THERMAL_HEAT_TRAP",
          severity: "hard",
          message:
            "Heavy fabric or 3+ layers trap humid heat outdoors; swap for lightweight linen, open-weave cotton, or unlined breathable layers.",
          caveat: this.caveat,
        };
      }

      const allBreathable = items.every(
        (i) => (i.fabricWeight ?? "medium") === "light"
      );
      if (allBreathable) {
        return {
          ruleId: "CLT-04",
          evidenceTier: "physics",
          domain: "culturalAndClimate",
          precedence: 2,
          deltaScore: 8,
          severity: "info",
          message:
            "Breathable lightweight layers keep airflow high in warm, humid conditions.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
];
