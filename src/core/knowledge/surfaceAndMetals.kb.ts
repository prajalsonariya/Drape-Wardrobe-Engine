import { ColorProfileV2 } from "@/core/domain/colorProfile";
import { getTemplateDef } from "@/types/templates";
import { KnowledgeRule, OutfitEvaluationContext } from "./types";

const COOL_METALS = new Set(["silver", "gunmetal"]);
const WARM_METALS = new Set(["gold", "brushed_gold", "brass", "bronze"]);

export function getMetalsAndFinishTip(
  profile: ColorProfileV2 | null,
  ctx: Pick<OutfitEvaluationContext, "outer" | "base" | "bottom" | "shoes">
): string {
  const finishes = [
    ctx.outer?.fabricFinish ?? "matte",
    ctx.base.fabricFinish ?? "matte",
    ctx.bottom.fabricFinish ?? "matte",
  ];
  const hasHighLuster = finishes.includes("satin") || finishes.includes("gloss");

  if (!profile || !profile.isEnabled) {
    return hasHighLuster
      ? "Balanced finish pairing — high-luster surfaces carry best under dim directional evening light."
      : "Matte diffuse fabrics absorb glare cleanly in daylight and keep visual texture calm.";
  }

  const metalList =
    profile.rules.metals.length > 0
      ? profile.rules.metals
          .slice(0, 3)
          .map((m) => m.replace("_", " "))
          .join(", ")
      : "brushed neutral metals";

  return hasHighLuster
    ? `Keep hardware subtle (${metalList}) so metallic shine does not compete with lustrous fabric.`
    : `Pair matte textures with ${metalList} hardware to keep specular glare low against your skin.`;
}

export const SURFACE_AND_METALS_RULES: KnowledgeRule<OutfitEvaluationContext>[] = [
  {
    id: "SRF-01",
    evidenceTier: "physics",
    domain: "surfaceAndMetals",
    precedence: 3,
    weight: 14,
    caveat:
      "Exempt in evening/festive lighting where point light rewards controlled luster (silk, satin lapel).",
    evaluate(ctx) {
      if (!ctx.isDaytime || ctx.occasion === "evening") return null;
      const torsoItems = [ctx.outer, ctx.base].filter(Boolean);
      const glossy = torsoItems.find(
        (i) => i!.fabricFinish === "satin" || i!.fabricFinish === "gloss"
      );
      if (!glossy) return null;
      return {
        ruleId: "SRF-01",
        evidenceTier: "physics",
        domain: "surfaceAndMetals",
        precedence: 3,
        deltaScore: -14,
        alertCode: "DAYTIME_GLOSS_PENALTY",
        severity: "watchout",
        message: `${glossy.name} uses a lustrous/gloss finish in daytime lighting, where specular glare competes with facial clarity.`,
        caveat: this.caveat,
      };
    },
  },
  {
    id: "SRF-02",
    evidenceTier: "physics",
    domain: "surfaceAndMetals",
    precedence: 3,
    weight: 6,
    caveat:
      "High-clarity profiles (Bright Winter/Spring, True Winter) benefit from mirror-polished hardware instead.",
    evaluate(ctx) {
      const profile = ctx.colorProfile;
      if (!profile || !profile.isEnabled) return null;
      const isMutedOrOlive =
        Boolean(profile.oliveFlag) || profile.axes.chromaRange[1] <= 0.14;
      const faceMetals = [ctx.outer?.hardwareMetal, ctx.base.hardwareMetal].filter(
        (m): m is NonNullable<typeof m> => Boolean(m && m !== "none")
      );
      if (isMutedOrOlive && faceMetals.includes("silver")) {
        return {
          ruleId: "SRF-02",
          evidenceTier: "physics",
          domain: "surfaceAndMetals",
          precedence: 3,
          deltaScore: -6,
          alertCode: "POLISHED_METAL_CLASH",
          severity: "info",
          message:
            "Bright polished silver near muted/olive skin throws sharper specular spikes; brushed gold, bronze, gunmetal, or matte black sits softer.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "SRF-03",
    evidenceTier: "heuristic",
    domain: "surfaceAndMetals",
    precedence: 6,
    weight: 0,
    caveat:
      "Tailored menswear omits belts under three-piece waistcoats to avoid buckle bulge.",
    evaluate(ctx) {
      if (ctx.tucked && ctx.mid) {
        return {
          ruleId: "SRF-03",
          evidenceTier: "heuristic",
          domain: "surfaceAndMetals",
          precedence: 6,
          deltaScore: 0,
          severity: "info",
          message: "Skip the belt under a mid-layer waistcoat for a clean front drape.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "SRF-04",
    evidenceTier: "heuristic",
    domain: "surfaceAndMetals",
    precedence: 6,
    weight: 12,
    caveat:
      "Align leather color family and sheen rather than chasing impossible exact hex identity; exempt for white minimal sneakers.",
    evaluate(ctx) {
      if (!ctx.tucked) return null;
      const shoeDef = getTemplateDef(ctx.shoes.templateId);
      if (shoeDef?.id === "minimal_sneakers") return null;
      const baseF = getTemplateDef(ctx.base.templateId)?.formality ?? 3;
      const outerF = ctx.outer ? getTemplateDef(ctx.outer.templateId)?.formality ?? 3 : baseF;
      const maxF = Math.max(baseF, outerF);
      if (maxF >= 4 && shoeDef && shoeDef.formality <= 2) {
        return {
          ruleId: "SRF-04",
          evidenceTier: "heuristic",
          domain: "surfaceAndMetals",
          precedence: 6,
          deltaScore: -10,
          severity: "watchout",
          message:
            "Tucked formal look paired with very casual footwear weakens leather-and-sheen continuity below the waist.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
  {
    id: "SRF-05",
    evidenceTier: "heuristic",
    domain: "surfaceAndMetals",
    precedence: 6,
    weight: 4,
    caveat: "Wedding bands and matte leather straps are exempt from metal-temperature matching.",
    evaluate(ctx) {
      const metals = [
        ctx.outer?.hardwareMetal,
        ctx.base.hardwareMetal,
        ctx.bottom.hardwareMetal,
        ctx.shoes.hardwareMetal,
      ].filter((m): m is NonNullable<typeof m> => Boolean(m && m !== "none"));
      const hasCool = metals.some((m) => COOL_METALS.has(m));
      const hasWarm = metals.some((m) => WARM_METALS.has(m));
      const f = ctx.outer ? getTemplateDef(ctx.outer.templateId)?.formality ?? 3 : 3;
      if (f >= 4 && hasCool && hasWarm) {
        return {
          ruleId: "SRF-05",
          evidenceTier: "heuristic",
          domain: "surfaceAndMetals",
          precedence: 6,
          deltaScore: -4,
          severity: "info",
          message:
            "Mixing warm and cool visible metal hardware at formal tiers adds minor visual noise; aligning one finish family keeps details cohesive.",
          caveat: this.caveat,
        };
      }
      return null;
    },
  },
];
