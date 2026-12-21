import { PersonaArchetypeId } from "@/core/domain/colorProfile";
import { getTemplateDef } from "@/types/templates";
import { KnowledgeRule, OutfitEvaluationContext } from "./types";

export interface PersonaArchetypeSpec {
  id: PersonaArchetypeId;
  label: string;
  deltaLOffset: number;
  chromaMultiplier: number;
  formalityOffset: number;
  structureBias: "structured" | "balanced" | "relaxed";
  framingNote: string;
}

/**
 * 12 Universal Persona Archetypes encoded as deterministic parametric offsets.
 * Layered atop ColorProfile and Occasion without altering underlying optical physics.
 */
export const PERSONA_ARCHETYPES: Record<PersonaArchetypeId, PersonaArchetypeSpec> = {
  quiet_executive: {
    id: "quiet_executive",
    label: "Quiet Executive",
    deltaLOffset: 8,
    chromaMultiplier: 0.72,
    formalityOffset: 0.8,
    structureBias: "structured",
    framingNote:
      "Tailored collars and restrained muted tones often support calm gravitas and low-distraction composure.",
  },
  warm_founder: {
    id: "warm_founder",
    label: "Warm Founder",
    deltaLOffset: -3,
    chromaMultiplier: 0.92,
    formalityOffset: 0.15,
    structureBias: "balanced",
    framingNote:
      "Soft-structured layers and approachable earth tones tend to balance credibility with warmth.",
  },
  minimalist_precision: {
    id: "minimalist_precision",
    label: "Minimalist Precision",
    deltaLOffset: 0,
    chromaMultiplier: 0.65,
    formalityOffset: 0.25,
    structureBias: "structured",
    framingNote:
      "Clean unembellished silhouettes and deep neutral restraint commonly signal deliberate order.",
  },
  creative_minimalist: {
    id: "creative_minimalist",
    label: "Creative Minimalist",
    deltaLOffset: -6,
    chromaMultiplier: 1.2,
    formalityOffset: -0.45,
    structureBias: "relaxed",
    framingNote:
      "Tonal layering with relaxed drape and tactile accents tends to read expressive yet restrained.",
  },
  creative_strategist: {
    id: "creative_strategist",
    label: "Creative Strategist",
    deltaLOffset: 4,
    chromaMultiplier: 1.15,
    formalityOffset: -0.1,
    structureBias: "balanced",
    framingNote:
      "Layered separates with curated accents often convey visual literacy and openness.",
  },
  relaxed_pragmatist: {
    id: "relaxed_pragmatist",
    label: "Relaxed Pragmatist",
    deltaLOffset: -6,
    chromaMultiplier: 0.85,
    formalityOffset: -0.4,
    structureBias: "relaxed",
    framingNote:
      "Breathable matte basics with easy tonal steps favor physical ease and effortless dependability.",
  },
  architectural_modern: {
    id: "architectural_modern",
    label: "Architectural Modern",
    deltaLOffset: 6,
    chromaMultiplier: 0.6,
    formalityOffset: 0.35,
    structureBias: "structured",
    framingNote:
      "Sharp monochrome or binary-contrast framing reinforces clean sculptural lines.",
  },
  diplomatic_advisor: {
    id: "diplomatic_advisor",
    label: "Diplomatic Advisor",
    deltaLOffset: 2,
    chromaMultiplier: 0.8,
    formalityOffset: 0.5,
    structureBias: "structured",
    framingNote:
      "Refined navy, taupe, and warm stone pairings commonly bridge authority with rapport.",
  },
  academic_refined: {
    id: "academic_refined",
    label: "Academic Refined",
    deltaLOffset: -2,
    chromaMultiplier: 0.88,
    formalityOffset: 0.1,
    structureBias: "balanced",
    framingNote:
      "Textured matte weaves and layered mid-value neutrals tend to read thoughtful and composed.",
  },
  cultural_contemporary: {
    id: "cultural_contemporary",
    label: "Cultural Contemporary",
    deltaLOffset: 5,
    chromaMultiplier: 1.15,
    formalityOffset: 0.2,
    structureBias: "balanced",
    framingNote:
      "Rich jewel or earth accents framed by clean tailoring balance heritage warmth with modern restraint.",
  },
  editorial_bold: {
    id: "editorial_bold",
    label: "Editorial Bold",
    deltaLOffset: 10,
    chromaMultiplier: 1.25,
    formalityOffset: 0.0,
    structureBias: "structured",
    framingNote:
      "Intentional high-contrast layering and statement accents read confident when balanced with neutral anchors.",
  },
  balanced_classic: {
    id: "balanced_classic",
    label: "Balanced Classic",
    deltaLOffset: 0,
    chromaMultiplier: 1.0,
    formalityOffset: 0,
    structureBias: "balanced",
    framingNote:
      "Well-proportioned neutrals and moderate contrast tend to read dependable across everyday contexts.",
  },
};

export function getPersonaSpec(id?: PersonaArchetypeId): PersonaArchetypeSpec {
  return PERSONA_ARCHETYPES[id ?? "balanced_classic"] ?? PERSONA_ARCHETYPES.balanced_classic;
}

export const WEARER_AND_PERSONAS_RULES: KnowledgeRule<OutfitEvaluationContext>[] = [
  {
    id: "WRR-02",
    evidenceTier: "empirical",
    domain: "wearerAndPersonas",
    precedence: 5,
    weight: 12,
    caveat:
      "Never exceed +1.0 formality tier above the room median; subjective framing only (zero IQ/Stroop claims).",
    evaluate(ctx) {
      const persona = getPersonaSpec(ctx.colorProfile?.personaArchetype);
      const baseDef = getTemplateDef(ctx.base.templateId);
      const outerDef = ctx.outer ? getTemplateDef(ctx.outer.templateId) : undefined;
      const isStructured = Boolean(
        outerDef && (outerDef.formality >= 4 || ctx.outer?.collarType === "lapel")
      ) || Boolean(baseDef && baseDef.formality >= 3 && ctx.base.collarType !== "crew");

      if (persona.structureBias === "structured") {
        return {
          ruleId: "WRR-02",
          evidenceTier: "empirical",
          domain: "wearerAndPersonas",
          precedence: 5,
          deltaScore: isStructured ? 10 : -8,
          severity: "info",
          message: persona.framingNote,
          caveat: this.caveat,
        };
      }
      if (persona.structureBias === "relaxed") {
        return {
          ruleId: "WRR-02",
          evidenceTier: "empirical",
          domain: "wearerAndPersonas",
          precedence: 5,
          deltaScore: !isStructured ? 10 : -6,
          severity: "info",
          message: persona.framingNote,
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "WRR-03",
    evidenceTier: "empirical",
    domain: "wearerAndPersonas",
    precedence: 5,
    weight: 6,
    caveat:
      "Strictly subjective role-congruent framing; never claims cognitive performance or IQ boosts.",
    evaluate(ctx) {
      if (ctx.roomIntent !== "focus") return null;
      const structured = Boolean(
        ctx.outer && (getTemplateDef(ctx.outer.templateId)?.formality ?? 3) >= 3
      );
      if (!structured) return null;
      return {
        ruleId: "WRR-03",
        evidenceTier: "empirical",
        domain: "wearerAndPersonas",
        precedence: 5,
        deltaScore: 6,
        severity: "info",
        message:
          "Structured collar/jacket framing often supports a steady, role-congruent focus feel when physically comfortable.",
        caveat: this.caveat,
      };
    },
  },
];
