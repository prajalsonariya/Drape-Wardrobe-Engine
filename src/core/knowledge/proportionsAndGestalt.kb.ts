import {
  hexToCielab,
  hexToLinearRgb,
  linearRgbToOklab,
  oklabToOklch,
} from "@/core/color/colorSpace";
import { getTemplateDef } from "@/types/templates";
import { KnowledgeRule, OutfitEvaluationContext } from "./types";
import { hueDiffDeg, isWardrobeNeutralHex } from "./colorOptics.kb";

function getOklch(hex: string) {
  return oklabToOklch(linearRgbToOklab(hexToLinearRgb(hex)));
}

export const PROPORTIONS_AND_GESTALT_RULES: KnowledgeRule<OutfitEvaluationContext>[] = [
  {
    id: "PRP-01",
    evidenceTier: "heuristic",
    domain: "proportionsAndGestalt",
    precedence: 6,
    weight: 8,
    caveat:
      "Exempt in casual/errand outfits (formality <= 2) with shorts or deliberate athletic contrast.",
    evaluate(ctx) {
      const bottomDef = getTemplateDef(ctx.bottom.templateId);
      if (bottomDef?.id === "chino_shorts" || (bottomDef?.formality ?? 3) <= 2) {
        return null;
      }
      const dL = Math.abs(
        hexToCielab(ctx.bottom.hex).L - hexToCielab(ctx.shoes.hex).L
      );
      if (dL > 45 && (bottomDef?.formality ?? 3) >= 4) {
        return {
          ruleId: "PRP-01",
          evidenceTier: "heuristic",
          domain: "proportionsAndGestalt",
          precedence: 6,
          deltaScore: -8,
          severity: "info",
          message:
            "Large lightness jump between trousers and shoes breaks the lower vertical line; closer shoe/sock luminance creates a cleaner continuous column.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "PRP-03",
    evidenceTier: "heuristic",
    domain: "proportionsAndGestalt",
    precedence: 6,
    weight: 6,
    caveat:
      "Soft advisory only — never blocks a valid formal suit if the user owns only one dress shirt.",
    evaluate(ctx) {
      const faceShape = ctx.colorProfile?.faceShape ?? "unspecified";
      const collar = ctx.base.collarType ?? "none";
      if (faceShape === "unspecified" || collar === "none") return null;

      if (faceShape === "round" && collar === "spread") {
        return {
          ruleId: "PRP-03",
          evidenceTier: "heuristic",
          domain: "proportionsAndGestalt",
          precedence: 6,
          deltaScore: -6,
          severity: "info",
          message:
            "Wide spread collars widen horizontal focus; a point, button-down, or V-neck collar balances rounder contours more cleanly.",
          caveat: this.caveat,
        };
      }
      if (faceShape === "oblong" && collar === "v_neck") {
        return {
          ruleId: "PRP-03",
          evidenceTier: "heuristic",
          domain: "proportionsAndGestalt",
          precedence: 6,
          deltaScore: -6,
          severity: "info",
          message:
            "Deep narrow V-necks elongate narrow contours further; crew, spread, or mandarin collars add balanced horizontal framing.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "PRP-04",
    evidenceTier: "heuristic",
    domain: "proportionsAndGestalt",
    precedence: 6,
    weight: 6,
    caveat:
      "Exempt for matched formal worsted wool suits where shirt/tie weaves provide contrast.",
    evaluate(ctx) {
      const outerDef = ctx.outer ? getTemplateDef(ctx.outer.templateId) : undefined;
      const bottomDef = getTemplateDef(ctx.bottom.templateId);
      const isSuit =
        Boolean(outerDef?.suitSetId) && outerDef?.suitSetId === bottomDef?.suitSetId;
      if (isSuit) return null;

      const items = [ctx.outer, ctx.base, ctx.bottom, ctx.shoes].filter(
        (x): x is NonNullable<typeof x> => Boolean(x)
      );
      const allPlain = items.every((i) => (i.pattern ?? "plain") === "plain");
      if (!allPlain) return null;

      const finishes = new Set(items.map((i) => i.fabricFinish ?? "matte"));
      if (finishes.size >= 2) {
        return {
          ruleId: "PRP-04",
          evidenceTier: "heuristic",
          domain: "proportionsAndGestalt",
          precedence: 6,
          deltaScore: 6,
          severity: "info",
          message:
            "Combines at least two tactile surface finishes for quiet visual depth without prints.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "PRP-05",
    evidenceTier: "heuristic",
    domain: "proportionsAndGestalt",
    precedence: 6,
    weight: 8,
    caveat:
      "Exempt in festive cultural contexts where multi-tone jewel layering is normatively prized.",
    evaluate(ctx) {
      const visible = [ctx.outer, ctx.base, ctx.bottom].filter(
        (i): i is NonNullable<typeof i> => Boolean(i)
      );
      const chromatic = visible.filter((i) => !isWardrobeNeutralHex(i.hex));
      if (chromatic.length >= 3) {
        let maxHueDiff = 0;
        for (let i = 0; i < chromatic.length; i++) {
          for (let j = i + 1; j < chromatic.length; j++) {
            const dH = hueDiffDeg(
              getOklch(chromatic[i].hex).H,
              getOklch(chromatic[j].hex).H
            );
            if (dH > maxHueDiff) maxHueDiff = dH;
          }
        }
        if (maxHueDiff > 42) {
          return {
            ruleId: "PRP-05",
            evidenceTier: "heuristic",
            domain: "proportionsAndGestalt",
            precedence: 6,
            deltaScore: -12,
            alertCode: "CHROMATIC_OVERLOAD",
            severity: "watchout",
            message:
              "Visible outfit splits across 3 competing chromatic zones; anchoring at least one layer in a true neutral keeps the palette cohesive.",
            caveat: this.caveat,
          };
        }
      }
      return null;
    },
  },
];
