import { RoomIntent } from "@/core/domain/colorProfile";
import {
  deltaE00Hex,
  hexToCielab,
  hexToLinearRgb,
  linearRgbToOklab,
  oklabToOklch,
} from "@/core/color/colorSpace";
import { getTemplateDef } from "@/types/templates";
import { KnowledgeRule, OutfitEvaluationContext } from "./types";

export interface RoomIntentVector {
  id: RoomIntent;
  label: string;
  targetDeltaL: number;
  chromaCeiling: number;
  formalityBias: number;
  signalNote: string;
}

/**
 * Stereotype Content Model (SCM) & Color-in-Context Room Vectors.
 * Phrased strictly with calibrated probabilistic language (T2).
 */
export const ROOM_INTENT_VECTORS: Record<RoomIntent, RoomIntentVector> = {
  auto: {
    id: "auto",
    label: "Auto",
    targetDeltaL: 32,
    chromaCeiling: 0.12,
    formalityBias: 0,
    signalNote: "Balanced for the occasion's default warmth and competence norm.",
  },
  authority: {
    id: "authority",
    label: "Authority",
    targetDeltaL: 62,
    chromaCeiling: 0.08,
    formalityBias: 0.6,
    signalNote:
      "Tends to read as composed and decisive through crisp value contrast and muted anchors.",
  },
  warmth: {
    id: "warmth",
    label: "Warmth",
    targetDeltaL: 20,
    chromaCeiling: 0.1,
    formalityBias: -0.2,
    signalNote:
      "Commonly signals approachability and trust by softening stark contrasts into earthy/muted layers.",
  },
  focus: {
    id: "focus",
    label: "Focus",
    targetDeltaL: 30,
    chromaCeiling: 0.09,
    formalityBias: 0.3,
    signalNote:
      "Often supports a steady, low-distraction presence via clean structure and restrained chroma.",
  },
  ease: {
    id: "ease",
    label: "Ease",
    targetDeltaL: 20,
    chromaCeiling: 0.11,
    formalityBias: -0.4,
    signalNote:
      "Reads relaxed and unforced with softer tonal transitions and comfortable drape.",
  },
  stand_out: {
    id: "stand_out",
    label: "Stand Out",
    targetDeltaL: 38,
    chromaCeiling: 0.15,
    formalityBias: 0.1,
    signalNote:
      "Tends to signal openness and visual confidence when an intentional accent stays anchored by neutrals.",
  },
};

function getOklch(hex: string) {
  return oklabToOklch(linearRgbToOklab(hexToLinearRgb(hex)));
}

function hueDiff(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

export const CONTEXT_PSYCHOLOGY_RULES: KnowledgeRule<OutfitEvaluationContext>[] = [
  {
    id: "PSY-01",
    evidenceTier: "empirical",
    domain: "contextPsychology",
    precedence: 5,
    weight: 12,
    caveat:
      "Exception: creative/sales pitches where high-chroma extraversion signaling is selected via roomIntent = stand_out.",
    evaluate(ctx) {
      if (ctx.occasion !== "serious" || ctx.roomIntent === "stand_out") return null;
      const torso = [ctx.outer, ctx.base].filter(Boolean);
      const loud = torso.find((i) => getOklch(i!.hex).C > 0.11);
      if (!loud) return null;
      return {
        ruleId: "PSY-01",
        evidenceTier: "empirical",
        domain: "contextPsychology",
        precedence: 5,
        deltaScore: -12,
        alertCode: "HIGH_CHROMA_SERIOUS_ROOM",
        severity: "watchout",
        message: `${loud.name} carries higher chroma than typical for serious/corporate rooms; muted anchors tend to keep focus on what you say.`,
        caveat: this.caveat,
      };
    },
  },
  {
    id: "PSY-02",
    evidenceTier: "empirical",
    domain: "contextPsychology",
    precedence: 5,
    weight: 8,
    caveat:
      "Black carries lower distance penalty in architecture, fashion, and evening creative rooms.",
    evaluate(ctx) {
      if (ctx.roomIntent !== "warmth") return null;
      const outerL = ctx.outer ? hexToCielab(ctx.outer.hex).L : hexToCielab(ctx.base.hex).L;
      const bottomL = hexToCielab(ctx.bottom.hex).L;
      const f = ctx.outer ? getTemplateDef(ctx.outer.templateId)?.formality ?? 3 : 3;
      if (outerL < 18 && bottomL < 22 && f >= 4) {
        return {
          ruleId: "PSY-02",
          evidenceTier: "empirical",
          domain: "contextPsychology",
          precedence: 5,
          deltaScore: -8,
          alertCode: "WARMTH_DEFICIT_BLACK",
          severity: "info",
          message:
            "All-dark formal black often reads high-competence but slightly distant in rapport-focused rooms; navy, espresso, or warm cream tends to feel more approachable.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "PSY-03",
    evidenceTier: "empirical",
    domain: "contextPsychology",
    precedence: 5,
    weight: 10,
    caveat:
      "Matched 2/3-piece suits sharing suitSetId are exempt from the uniform-hue penalty (Gray et al., 2014).",
    evaluate(ctx) {
      const outerDef = ctx.outer ? getTemplateDef(ctx.outer.templateId) : undefined;
      const bottomDef = getTemplateDef(ctx.bottom.templateId);
      const isSuit =
        Boolean(outerDef?.suitSetId) &&
        outerDef?.suitSetId === bottomDef?.suitSetId &&
        deltaE00Hex(ctx.outer!.hex, ctx.bottom.hex) <= 4;
      if (isSuit) return null;

      const items = [ctx.outer, ctx.base, ctx.bottom].filter(
        (x): x is NonNullable<typeof x> => Boolean(x)
      );
      if (items.length < 2) return null;
      const highChromaCount = items.filter((i) => getOklch(i.hex).C > 0.12).length;
      if (highChromaCount >= 3) {
        return {
          ruleId: "PSY-03",
          evidenceTier: "empirical",
          domain: "contextPsychology",
          precedence: 5,
          deltaScore: -10,
          alertCode: "OVER_CHROMA_CLASH",
          severity: "watchout",
          message:
            "Three or more competing high-chroma tones push past moderate coordination; anchoring 1–2 neutrals tends to read more cohesive.",
          caveat: this.caveat,
        };
      }
      const lchs = items.map((i) => getOklch(i.hex));
      const allSameHueAndLight =
        lchs.every((a) => hueDiff(a.H, lchs[0].H) < 12) &&
        Math.max(...lchs.map((a) => a.L)) - Math.min(...lchs.map((a) => a.L)) < 0.15;
      if (allSameHueAndLight && lchs[0].C > 0.04) {
        return {
          ruleId: "PSY-03",
          evidenceTier: "empirical",
          domain: "contextPsychology",
          precedence: 5,
          deltaScore: -8,
          severity: "info",
          message:
            "Uniform hue and lightness across non-suit pieces tends to read overly matched; adding a lightness step often improves balance.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "PSY-04",
    evidenceTier: "empirical",
    domain: "contextPsychology",
    precedence: 5,
    weight: 6,
    caveat:
      "Keep dominant 60% anchor grounded to prevent visual overload (Pazda & Thorstenson, 2019).",
    evaluate(ctx) {
      if (ctx.roomIntent !== "stand_out") return null;
      const hasAccent = [ctx.outer, ctx.base, ctx.tie].some((i) => {
        if (!i) return false;
        const c = getOklch(i.hex).C;
        return c >= 0.06 && c <= 0.15;
      });
      if (!hasAccent) return null;
      return {
        ruleId: "PSY-04",
        evidenceTier: "empirical",
        domain: "contextPsychology",
        precedence: 5,
        deltaScore: 6,
        severity: "info",
        message:
          "A controlled accent tone framed by neutrals commonly signals openness and confidence.",
        caveat: this.caveat,
      };
    },
  },
  {
    id: "PSY-05",
    evidenceTier: "empirical",
    domain: "contextPsychology",
    precedence: 5,
    weight: 5,
    caveat:
      "Intentional nonconformity (Red Sneakers Effect) backfires in conservative hiring interviews or with scuffed shoes.",
    evaluate(ctx) {
      if (!ctx.redSneakersMode) return null;
      const outerF = ctx.outer ? getTemplateDef(ctx.outer.templateId)?.formality ?? 3 : 3;
      const shoeF = getTemplateDef(ctx.shoes.templateId)?.formality ?? 3;
      if (outerF >= 4 && shoeF <= 2.5) {
        const pristine = (ctx.shoes.condition ?? "good") !== "worn";
        return {
          ruleId: "PSY-05",
          evidenceTier: "empirical",
          domain: "contextPsychology",
          precedence: 5,
          deltaScore: pristine ? 4 : -10,
          severity: pristine ? "info" : "watchout",
          message: pristine
            ? "Clean minimalist sneakers under tailoring tend to read as intentional autonomy when the venue norm is clear."
            : "Worn casual sneakers under tailoring risk reading careless rather than intentional.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "PSY-06",
    evidenceTier: "empirical",
    domain: "contextPsychology",
    precedence: 5,
    weight: 15,
    caveat:
      "Oh et al. (2020): fit and fabric condition dominate rapid competence cues even more than brand or price.",
    evaluate(ctx) {
      const f = ctx.outer ? getTemplateDef(ctx.outer.templateId)?.formality ?? 3 : getTemplateDef(ctx.base.templateId)?.formality ?? 3;
      if (f < 4) return null;
      const worn = [ctx.outer, ctx.base, ctx.bottom, ctx.shoes].find(
        (i) => i && i.condition === "worn"
      );
      if (!worn) return null;
      return {
        ruleId: "PSY-06",
        evidenceTier: "empirical",
        domain: "contextPsychology",
        precedence: 5,
        deltaScore: -15,
        alertCode: "WORN_CONDITION_FORMAL",
        severity: "watchout",
        message: `${worn.name} is marked worn for a formal tier; crisp condition tends to carry stronger first-impression competence cues.`,
        caveat: this.caveat,
      };
    },
  },
];
