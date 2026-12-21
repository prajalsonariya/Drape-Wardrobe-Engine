import { GarmentItem, WearLog } from "@/core/domain/schemas";
import {
  ColorProfileV2,
  PersonaArchetypeId,
  RoomIntent,
  StylingOccasion,
} from "@/core/domain/colorProfile";
import {
  deltaE00Hex,
  hexToCielab,
  hexToLinearRgb,
  linearRgbToOklab,
  oklabToOklch,
} from "@/core/color/colorSpace";
import { getTemplateDef } from "@/types/templates";
import {
  OutfitEvaluationContext,
  RuleEvaluation,
  StylistBrief,
} from "@/core/knowledge/types";
import { COLOR_OPTICS_RULES } from "@/core/knowledge/colorOptics.kb";
import { SURFACE_AND_METALS_RULES } from "@/core/knowledge/surfaceAndMetals.kb";
import {
  CONTEXT_PSYCHOLOGY_RULES,
  ROOM_INTENT_VECTORS,
} from "@/core/knowledge/contextPsychology.kb";
import {
  WEARER_AND_PERSONAS_RULES,
  getPersonaSpec,
} from "@/core/knowledge/wearerAndPersonas.kb";
import { ANTI_PSYCHOLOGY_RULES } from "@/core/knowledge/antiPsychology.kb";
import { PROPORTIONS_AND_GESTALT_RULES } from "@/core/knowledge/proportionsAndGestalt.kb";
import { CULTURAL_AND_CLIMATE_RULES } from "@/core/knowledge/culturalAndClimate.kb";
import { composeStylistBrief } from "@/core/knowledge/explainability.kb";

export { evaluateCandidatePurchase } from "./buyCheckEngine";
export type {
  BuyCheckCandidateInput,
  BuyCheckEvaluation,
} from "./buyCheckEngine";

export interface OutfitCandidate {
  outer: GarmentItem | null;
  mid: GarmentItem | null;
  base: GarmentItem;
  tie: GarmentItem | null;
  bottom: GarmentItem;
  shoes: GarmentItem;
  tucked: boolean;
}

export interface OutfitRecipe {
  signature: string;
  outfit: OutfitCandidate;
  score: number; // 0..100
  breakdown: {
    faceFrame: number;
    contrast: number;
    harmony: number;
    occasion: number;
    rotation: number;
    knowledgeDelta: number;
  };
  caption: string;
  hasHardAvoidNearFace: boolean;
  hasMuddyClash: boolean;
  evaluations: RuleEvaluation[];
  brief: StylistBrief;
}

export interface OutfitRecipeRequest {
  occasion: StylingOccasion;
  roomIntent?: RoomIntent;
  personaOverride?: PersonaArchetypeId;
  indoorAC?: boolean;
  redSneakersMode?: boolean;
  isDaytime?: boolean;
  lockedSlots?: Partial<
    Record<"outer" | "mid" | "base" | "tie" | "bottom" | "shoes", string>
  >;
  forceSuit?: boolean;
  allowBrokenSuit?: boolean;
  nowIso?: string;
}

const ALL_KNOWLEDGE_RULES = [
  ...CULTURAL_AND_CLIMATE_RULES,
  ...COLOR_OPTICS_RULES,
  ...SURFACE_AND_METALS_RULES,
  ...ANTI_PSYCHOLOGY_RULES,
  ...CONTEXT_PSYCHOLOGY_RULES,
  ...WEARER_AND_PERSONAS_RULES,
  ...PROPORTIONS_AND_GESTALT_RULES,
].sort((a, b) => a.precedence - b.precedence);

export function buildOutfitSignature(c: OutfitCandidate): string {
  return [
    c.outer?.id ?? "-",
    c.mid?.id ?? "-",
    c.base.id,
    c.tie?.id ?? "-",
    c.bottom.id,
    c.shoes.id,
  ].join("|");
}

function getOklch(hex: string) {
  return oklabToOklch(linearRgbToOklab(hexToLinearRgb(hex)));
}

function isNeutralHex(hex: string): boolean {
  const lch = getOklch(hex);
  return lch.C < 0.045 || lch.L < 0.2 || lch.L > 0.9;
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

function scoreBaseContrast(
  c: OutfitCandidate,
  profile: ColorProfileV2 | null,
  occasion: StylingOccasion,
  roomIntent: RoomIntent
): { score: number; label: string } {
  const baseL = hexToCielab(c.base.hex).L;
  const outerL = c.outer ? hexToCielab(c.outer.hex).L : hexToCielab(c.bottom.hex).L;
  const torsoDeltaL = Math.abs(outerL - baseL);

  const label =
    torsoDeltaL >= 42
      ? "High-Contrast"
      : torsoDeltaL >= 20
      ? "Balanced Contrast"
      : "Low-Contrast";

  const persona = getPersonaSpec(profile?.personaArchetype);
  const intent = ROOM_INTENT_VECTORS[roomIntent];

  let idealDelta = intent.targetDeltaL;
  if (profile?.isEnabled) {
    const target = profile.contrastLevel;
    idealDelta =
      target === "high"
        ? 48
        : target === "medium_high"
        ? 38
        : target === "medium"
        ? 28
        : target === "low_medium"
        ? 20
        : 14;
    const bias = profile.occasionRules[occasion]?.contrastBias ?? "neutral";
    if (bias === "higher") idealDelta += 6;
    if (bias === "lower") idealDelta -= 6;
  }
  idealDelta += persona.deltaLOffset;
  if (roomIntent !== "auto") {
    idealDelta = idealDelta * 0.35 + intent.targetDeltaL * 0.65;
  }

  const diff = Math.abs(torsoDeltaL - idealDelta);
  const score = Math.max(4, Math.min(25, 25 - diff * 0.4));
  return { score: Math.round(score * 10) / 10, label };
}

function scoreBaseFaceFrame(
  pieces: GarmentItem[],
  profile: ColorProfileV2 | null
): { score: number; hasHardAvoid: boolean } {
  if (!profile || !profile.isEnabled) {
    return { score: 22, hasHardAvoid: false };
  }

  let hasHardAvoid = false;
  const goodSwatches = [
    ...profile.palette.coreNeutrals,
    ...profile.palette.lightBases,
    ...profile.palette.powerAccents,
  ];

  let total = 0;
  for (const p of pieces) {
    const goodDist = minDeltaE00(p.hex, goodSwatches);
    const avoidDist = minDeltaE00(p.hex, profile.palette.hardAvoids);
    if (avoidDist <= 8.5 && avoidDist < goodDist) {
      hasHardAvoid = true;
      total += 0.1;
      continue;
    }

    const lch = getOklch(p.hex);
    const [minL, maxL] = profile.axes.valueRange;
    const [minC, maxC] = profile.axes.chromaRange;
    let pieceFit = goodDist <= 10 ? 1 : goodDist <= 18 ? 0.78 : 0.55;
    if (lch.L < minL - 0.06 || lch.L > maxL + 0.06) pieceFit -= 0.15;
    if (lch.C < minC - 0.02 || lch.C > maxC + 0.05) pieceFit -= 0.12;
    total += Math.max(0.1, Math.min(1, pieceFit));
  }

  const avg = pieces.length > 0 ? total / pieces.length : 0.7;
  return {
    score: Math.round((hasHardAvoid ? avg * 8 : avg * 30) * 10) / 10,
    hasHardAvoid,
  };
}

function scoreBaseRotation(
  c: OutfitCandidate,
  wearLogs: WearLog[],
  nowMs: number
): { score: number; freshnessLabel: string } {
  const ids = [
    c.base.id,
    c.bottom.id,
    c.shoes.id,
    ...(c.outer ? [c.outer.id] : []),
    ...(c.mid ? [c.mid.id] : []),
  ];

  let worn48h = 0;
  let totalWears = 0;
  const cutoffMs = nowMs - 48 * 60 * 60 * 1000;

  for (const log of wearLogs) {
    if (log.deletedAt !== null) continue;
    const logMs = Date.parse(log.wornOnDate);
    for (const id of ids) {
      if (log.garmentItemIds.includes(id)) {
        totalWears += 1;
        if (!Number.isNaN(logMs) && logMs >= cutoffMs) worn48h += 1;
      }
    }
  }

  let score = 10 - worn48h * 4 - Math.min(4, totalWears * 0.4);
  score = Math.max(0, Math.min(10, Math.round(score * 10) / 10));
  const freshnessLabel =
    worn48h > 0
      ? "Recently Worn"
      : totalWears === 0
      ? "Fresh Rotation"
      : "Balanced Rotation";
  return { score, freshnessLabel };
}

function scoreBaseHarmony(c: OutfitCandidate): number {
  const pairs: [GarmentItem, GarmentItem][] = [
    ...(c.outer ? [[c.outer, c.base] as [GarmentItem, GarmentItem], [c.outer, c.bottom] as [GarmentItem, GarmentItem]] : []),
    [c.base, c.bottom],
  ];
  let score = 14;
  for (const [a, b] of pairs) {
    const dL = Math.abs(hexToCielab(a.hex).L - hexToCielab(b.hex).L);
    if (isNeutralHex(a.hex) || isNeutralHex(b.hex)) score += 2;
    else if (dL >= 18) score += 1.5;
  }
  return Math.max(0, Math.min(20, Math.round(score * 10) / 10));
}

function scoreBaseOccasion(
  c: OutfitCandidate,
  occasion: StylingOccasion,
  profile: ColorProfileV2 | null,
  roomIntent: RoomIntent
): number {
  const rule = profile?.occasionRules[occasion];
  const [minF, maxF] = rule?.formalityRange ?? [1, 5];
  const persona = getPersonaSpec(profile?.personaArchetype);
  const intent = ROOM_INTENT_VECTORS[roomIntent];
  const fBias = persona.formalityOffset + intent.formalityBias;

  const pieces = [c.base, c.bottom, c.shoes, ...(c.outer ? [c.outer] : [])];
  const formalities = pieces.map(
    (p) => getTemplateDef(p.templateId)?.formality ?? 3
  );
  const avgF = formalities.reduce((a, b) => a + b, 0) / formalities.length;
  const spread = Math.max(...formalities) - Math.min(...formalities);

  let score = 15;
  if (spread > 1) score -= (spread - 1) * 3.5;
  for (const f of formalities) {
    if (f < minF) score -= (minF - f) * 2;
    if (f > maxF) score -= (f - maxF) * 1.8;
  }
  // Reward alignment with persona + room intent formality bias
  score += fBias * (avgF - 3) * 2.2;
  return Math.max(0, Math.min(20, Math.round(score * 10) / 10));
}

/**
 * Deterministic Zero-AI Outfit Recipe Engine.
 * Executes all `src/core/knowledge/` modules strictly by 6-level precedence order:
 *   1. Consultant Override > 2. Hard Veto / Thermal & Ritual Taboo > 3. T1 Face-Frame Optics
 *   > 4. Cultural / Climate / Formality > 5. T2 Psychology / Persona / Intent > 6. T3 Tailoring & Rotation
 */
export function generateOutfitRecipes(
  garments: GarmentItem[],
  colorProfile: ColorProfileV2 | null,
  wearLogs: WearLog[],
  vetoedSignatures: string[],
  request: OutfitRecipeRequest
): OutfitRecipe[] {
  const owned = garments.filter(
    (g) => g.deletedAt === null && g.status === "owned"
  );
  const vetoSet = new Set(vetoedSignatures);
  const locked = request.lockedSlots ?? {};
  const nowMs = request.nowIso ? Date.parse(request.nowIso) : Date.now();
  const roomIntent: RoomIntent = request.roomIntent ?? "auto";

  const effectiveProfile: ColorProfileV2 | null =
    colorProfile && request.personaOverride
      ? { ...colorProfile, personaArchetype: request.personaOverride }
      : colorProfile;

  const bySlot = (slot: GarmentItem["slot"]) => {
    const list = owned.filter((g) => g.slot === slot);
    if (locked[slot]) {
      const pinned = list.filter((g) => g.id === locked[slot]);
      return pinned.length > 0 ? pinned : list;
    }
    return list;
  };

  const bases = bySlot("base");
  const bottoms = bySlot("bottom");
  const shoes = bySlot("shoes");
  const outers = bySlot("outer");

  if (bases.length === 0 || bottoms.length === 0 || shoes.length === 0) {
    return [];
  }

  const rule = effectiveProfile?.occasionRules[request.occasion];
  const outerOptions: (GarmentItem | null)[] = locked.outer
    ? outers
    : rule?.outerwear === "required" && outers.length > 0
    ? outers
    : rule?.outerwear === "none"
    ? [null]
    : [null, ...outers];

  const scored: OutfitRecipe[] = [];

  for (const base of bases) {
    for (const bottom of bottoms) {
      for (const shoe of shoes) {
        for (const outer of outerOptions) {
          const outerDef = outer ? getTemplateDef(outer.templateId) : undefined;
          const bottomDef = getTemplateDef(bottom.templateId);
          const isSuitCoat = Boolean(outerDef?.suitSetId);
          const isSuitPants = Boolean(bottomDef?.suitSetId);

          if (request.forceSuit && !(isSuitCoat && isSuitPants)) continue;
          if (
            !request.allowBrokenSuit &&
            isSuitCoat &&
            isSuitPants &&
            deltaE00Hex(outer!.hex, bottom.hex) > 4
          ) {
            continue;
          }

          const candidate: OutfitCandidate = {
            outer,
            mid: null,
            base,
            tie: null,
            bottom,
            shoes: shoe,
            tucked: Boolean(effectiveProfile?.rules.defaultTucked && outer),
          };
          const signature = buildOutfitSignature(candidate);
          if (vetoSet.has(signature)) continue;

          const evalCtx: OutfitEvaluationContext = {
            ...candidate,
            occasion: request.occasion,
            roomIntent,
            colorProfile: effectiveProfile,
            wearLogs,
            indoorAC: Boolean(request.indoorAC),
            redSneakersMode: Boolean(request.redSneakersMode),
            allowBrokenSuit: Boolean(request.allowBrokenSuit),
            isDaytime: request.isDaytime ?? request.occasion !== "evening",
          };

          const evaluations: RuleEvaluation[] = [];
          let knowledgeDelta = 0;
          for (const kbRule of ALL_KNOWLEDGE_RULES) {
            const ev = kbRule.evaluate(evalCtx);
            if (ev) {
              evaluations.push(ev);
              knowledgeDelta += ev.deltaScore;
            }
          }

          const nearFace = outer ? [outer, base] : [base];
          const ff = scoreBaseFaceFrame(nearFace, effectiveProfile);
          const ct = scoreBaseContrast(
            candidate,
            effectiveProfile,
            request.occasion,
            roomIntent
          );
          const hm = scoreBaseHarmony(candidate);
          const oc = scoreBaseOccasion(
            candidate,
            request.occasion,
            effectiveProfile,
            roomIntent
          );
          const rt = scoreBaseRotation(candidate, wearLogs, nowMs);

          const hasMuddyClash = evaluations.some(
            (e) => e.alertCode === "UNCANNY_NEAR_MATCH"
          );
          const hasHardAvoid =
            ff.hasHardAvoid ||
            evaluations.some((e) => e.alertCode === "FACE_FRAME_AVOID");

          const rawTotal =
            ff.score + ct.score + hm + oc + rt.score + knowledgeDelta * 0.85;
          const total = Math.max(0, Math.min(100, Math.round(rawTotal)));

          const brief = composeStylistBrief(evalCtx, evaluations, ct.label);
          const captionParts = [ct.label];
          if (effectiveProfile?.isEnabled) captionParts.push(effectiveProfile.seasonLabel);
          if (roomIntent !== "auto") captionParts.push(ROOM_INTENT_VECTORS[roomIntent].label);
          captionParts.push(rt.freshnessLabel);

          scored.push({
            signature,
            outfit: candidate,
            score: total,
            breakdown: {
              faceFrame: ff.score,
              contrast: ct.score,
              harmony: hm,
              occasion: oc,
              rotation: rt.score,
              knowledgeDelta: Math.round(rawTotal * 10) / 10,
            },
            caption: captionParts.join(" · "),
            hasHardAvoidNearFace: hasHardAvoid,
            hasMuddyClash,
            evaluations,
            brief,
          });
        }
      }
    }
  }

  // Sort strictly: Level 2/3 hard avoids & muddy clashes last, then descending unclamped score
  scored.sort((a, b) => {
    if (a.hasHardAvoidNearFace !== b.hasHardAvoidNearFace) {
      return a.hasHardAvoidNearFace ? 1 : -1;
    }
    if (a.hasMuddyClash !== b.hasMuddyClash) {
      return a.hasMuddyClash ? 1 : -1;
    }
    return b.breakdown.knowledgeDelta - a.breakdown.knowledgeDelta;
  });

  // WRR-01: Return 1 Dominant Pick + up to 3 Structurally Distinct Alternatives (k = 4)
  const picked: OutfitRecipe[] = [];
  for (const rec of scored) {
    if (picked.length === 0) {
      picked.push(rec);
    } else if (picked.length < 4) {
      const differs = picked.every((p) => {
        const diffCount =
          (p.outfit.base.id !== rec.outfit.base.id ? 1 : 0) +
          (p.outfit.bottom.id !== rec.outfit.bottom.id ? 1 : 0) +
          (p.outfit.outer?.id !== rec.outfit.outer?.id ? 1 : 0) +
          (p.outfit.shoes.id !== rec.outfit.shoes.id ? 1 : 0);
        return diffCount >= 1;
      });
      if (differs) picked.push(rec);
    } else {
      break;
    }
  }
  return picked;
}
