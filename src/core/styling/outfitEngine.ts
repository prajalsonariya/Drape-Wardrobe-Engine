import { GarmentItem, WearLog } from "@/core/domain/schemas";
import {
  ColorProfileV2,
  DressMeMode,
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
import {
  COLOR_OPTICS_RULES,
  hueDiffDeg,
  isInPaletteAnchor,
  isJacketRescueAnchor,
  isPersonalSoloAllowed,
  isWardrobeNeutralHex,
} from "@/core/knowledge/colorOptics.kb";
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
  hasColorClash: boolean;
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
  dressMeMode?: DressMeMode;
  savedOutfits?: Array<{
    baseItemId: string | null;
    outerItemId: string | null;
    bottomItemId: string | null;
    shoesItemId: string | null;
  }>;
  maxResults?: number;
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
  return isWardrobeNeutralHex(hex);
}

function isRedMaroon(h: number): boolean {
  return h <= 28 || h >= 335;
}

function isGreenOlive(h: number): boolean {
  return h >= 100 && h <= 170;
}

function isCoolBlueCyan(h: number): boolean {
  return h >= 195 && h <= 275;
}

function isWarmEarth(h: number): boolean {
  return h >= 30 && h <= 85;
}

function isDeepNavy(lch: { L: number; H: number }): boolean {
  return lch.H >= 225 && lch.H <= 275 && lch.L < 0.36;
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

function scorePieceFaceFrameFit(
  p: GarmentItem,
  profile: ColorProfileV2,
  mode: DressMeMode
): { fit: number; isHardAvoid: boolean } {
  const goodSwatches = [
    ...profile.palette.coreNeutrals,
    ...profile.palette.lightBases,
    ...profile.palette.powerAccents,
  ];
  const goodDist = minDeltaE00(p.hex, goodSwatches);
  const avoidDist = minDeltaE00(p.hex, profile.palette.hardAvoids);
  if (avoidDist <= 8.5 && avoidDist < goodDist) {
    return { fit: 0.1, isHardAvoid: true };
  }

  const softenFactor =
    mode === "best_match" ? 1.0 : mode === "balanced" ? 0.6 : 0.3;
  const lch = getOklch(p.hex);
  const [minL, maxL] = profile.axes.valueRange;
  const [minC, maxC] = profile.axes.chromaRange;
  let pieceFit = goodDist <= 10 ? 1 : goodDist <= 18 ? 0.78 : 0.55;
  if (lch.L < minL - 0.06 || lch.L > maxL + 0.06) {
    pieceFit -= 0.15 * softenFactor;
  }
  if (lch.C < minC - 0.02 || lch.C > maxC + 0.05) {
    pieceFit -= 0.12 * softenFactor;
  }
  return { fit: Math.max(0.1, Math.min(1, pieceFit)), isHardAvoid: false };
}

function scoreBaseFaceFrame(
  outer: GarmentItem | null,
  base: GarmentItem,
  profile: ColorProfileV2 | null,
  mode: DressMeMode
): { score: number; hasHardAvoid: boolean; jacketRescued: boolean } {
  if (!profile || !profile.isEnabled) {
    return { score: 22, hasHardAvoid: false, jacketRescued: false };
  }

  const baseSoloAllowed = isPersonalSoloAllowed(base, profile);
  const baseEval = baseSoloAllowed
    ? { fit: 0.95, isHardAvoid: false }
    : scorePieceFaceFrameFit(base, profile, mode);

  if (!outer) {
    const hasHardAvoid = baseEval.isHardAvoid;
    return {
      score: Math.round((hasHardAvoid ? baseEval.fit * 8 : baseEval.fit * 30) * 10) / 10,
      hasHardAvoid,
      jacketRescued: false,
    };
  }

  const outerEval = scorePieceFaceFrameFit(outer, profile, mode);
  const outerIsAnchor = isJacketRescueAnchor(outer.hex, base.hex, profile);
  const jacketRescued = outerIsAnchor && baseEval.isHardAvoid;

  const avg = outerIsAnchor
    ? outerEval.fit * 0.7 + baseEval.fit * 0.3
    : (outerEval.fit + baseEval.fit) / 2;

  const hasHardAvoid = outerEval.isHardAvoid || (baseEval.isHardAvoid && !outerIsAnchor);

  return {
    score: Math.round((hasHardAvoid ? avg * 8 : avg * 30) * 10) / 10,
    hasHardAvoid,
    jacketRescued,
  };
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function scoreBaseRotation(
  c: OutfitCandidate,
  wearLogs: WearLog[],
  allOwned: GarmentItem[],
  savedOutfits: OutfitRecipeRequest["savedOutfits"],
  nowMs: number,
  mode: DressMeMode
): { score: number; freshnessLabel: string; rotationNote?: string } {
  const maxBudget =
    mode === "best_match" ? 10 : mode === "balanced" ? 22 : 32;
  const cutoffMs = nowMs - 48 * 60 * 60 * 1000;

  const totalById = new Map<string, number>();
  const recent48ById = new Map<string, number>();

  for (const log of wearLogs) {
    if (log.deletedAt !== null) continue;
    const logMs = Date.parse(log.wornOnDate);
    const isRecent = !Number.isNaN(logMs) && logMs >= cutoffMs;
    for (const id of log.garmentItemIds) {
      totalById.set(id, (totalById.get(id) ?? 0) + 1);
      if (isRecent) {
        recent48ById.set(id, (recent48ById.get(id) ?? 0) + 1);
      }
    }
  }

  const slotMedians: Record<string, number> = {};
  for (const slot of ["outer", "mid", "base", "tie", "bottom", "shoes"] as const) {
    const slotCounts = allOwned
      .filter((g) => g.slot === slot)
      .map((g) => totalById.get(g.id) ?? 0);
    slotMedians[slot] = computeMedian(slotCounts);
  }

  const activePieces: GarmentItem[] = [
    c.base,
    c.bottom,
    c.shoes,
    ...(c.outer ? [c.outer] : []),
    ...(c.mid ? [c.mid] : []),
  ];

  let totalWears = 0;
  let worn48h = 0;
  let unwornNames: string[] = [];
  let belowMedianCount = 0;
  let overWornPenalty = 0;

  for (const piece of activePieces) {
    const wears = totalById.get(piece.id) ?? 0;
    const r48 = recent48ById.get(piece.id) ?? 0;
    const median = slotMedians[piece.slot] ?? 0;
    totalWears += wears;
    worn48h += r48;
    if (wears === 0) {
      unwornNames.push(piece.name);
    } else if (wears < median) {
      belowMedianCount += 1;
    } else if (wears > median + 2) {
      overWornPenalty += wears - (median + 2);
    }
  }

  // Implicit affinity bonus from saved outfits & non-recent worn favorites (capped at +4)
  let affinity = 0;
  if (savedOutfits && savedOutfits.length > 0) {
    const activeIdSet = new Set(activePieces.map((p) => p.id));
    let exactPairBonus = false;
    const matchedIds = new Set<string>();
    for (const saved of savedOutfits) {
      if (
        (saved.baseItemId === c.base.id && saved.outerItemId === (c.outer?.id ?? null) && c.outer !== null) ||
        (saved.baseItemId === c.base.id && saved.bottomItemId === c.bottom.id)
      ) {
        exactPairBonus = true;
      }
      for (const sid of [
        saved.baseItemId,
        saved.outerItemId,
        saved.bottomItemId,
        saved.shoesItemId,
      ]) {
        if (sid && activeIdSet.has(sid)) matchedIds.add(sid);
      }
    }
    affinity += matchedIds.size * 1.5;
    if (exactPairBonus) affinity += 2.5;
  }
  const hasRestedFavorite = activePieces.some(
    (p) => (totalById.get(p.id) ?? 0) > 0 && (recent48ById.get(p.id) ?? 0) === 0
  );
  if (hasRestedFavorite) affinity += 1;
  affinity = Math.min(4, affinity);

  let rawScore: number;
  if (mode === "best_match") {
    rawScore =
      10 -
      worn48h * 4 -
      Math.min(4, totalWears * 0.4) +
      Math.min(1.5, unwornNames.length * 0.5) +
      Math.min(1.5, affinity * 0.35);
  } else {
    const baseRatio = maxBudget * 0.52;
    const unwornBoost = Math.min(
      maxBudget * 0.35,
      unwornNames.length * (mode === "full_closet" ? 4.2 : 2.8)
    );
    const belowMedianBoost = Math.min(
      maxBudget * 0.18,
      belowMedianCount * (mode === "full_closet" ? 2.4 : 1.6)
    );
    const overWornDrag = Math.min(
      maxBudget * 0.42,
      overWornPenalty * (mode === "full_closet" ? 2.4 : 1.6) + totalWears * 0.45
    );
    const cooldownDrag = worn48h * (mode === "full_closet" ? 5.5 : 4.5);
    rawScore =
      baseRatio +
      unwornBoost +
      belowMedianBoost +
      affinity -
      overWornDrag -
      cooldownDrag;
  }

  const score = Math.max(0, Math.min(maxBudget, Math.round(rawScore * 10) / 10));

  const freshnessLabel =
    worn48h > 0
      ? "Recently Worn"
      : unwornNames.length > 0 && totalWears < activePieces.length
      ? "Unworn Pick"
      : totalWears === 0
      ? "Fresh Rotation"
      : "Balanced Rotation";

  let rotationNote: string | undefined;
  if (unwornNames.length > 0) {
    const featured = unwornNames.slice(0, 2).join(" & ");
    rotationNote = `Rotates in unworn ${featured} for fresher closet balance.`;
  } else if (belowMedianCount > 0) {
    rotationNote = "Brings under-worn pieces forward in your rotation.";
  }

  return { score, freshnessLabel, rotationNote };
}

function scoreBaseHarmony(
  c: OutfitCandidate
): { score: number; hasColorClash: boolean } {
  const pairs: [GarmentItem, GarmentItem][] = [
    ...(c.outer
      ? [
          [c.outer, c.base] as [GarmentItem, GarmentItem],
          [c.outer, c.bottom] as [GarmentItem, GarmentItem],
        ]
      : []),
    [c.base, c.bottom],
  ];
  let score = 15;
  let hasColorClash = false;

  for (const [a, b] of pairs) {
    const dL = Math.abs(hexToCielab(a.hex).L - hexToCielab(b.hex).L);
    const aNeutral = isWardrobeNeutralHex(a.hex);
    const bNeutral = isWardrobeNeutralHex(b.hex);

    if (aNeutral || bNeutral) {
      score += dL >= 14 ? 2 : 0.5;
      continue;
    }

    const lchA = getOklch(a.hex);
    const lchB = getOklch(b.hex);
    const dH = hueDiffDeg(lchA.H, lchB.H);

    // Harsh red/maroon + green/olive clash
    if (
      (isRedMaroon(lchA.H) && isGreenOlive(lchB.H)) ||
      (isGreenOlive(lchA.H) && isRedMaroon(lchB.H))
    ) {
      score -= 10;
      hasColorClash = true;
      continue;
    }

    // Red/maroon + light cool blue clash
    if (
      (isRedMaroon(lchA.H) && isCoolBlueCyan(lchB.H) && lchB.L > 0.58) ||
      (isRedMaroon(lchB.H) && isCoolBlueCyan(lchA.H) && lchA.L > 0.58)
    ) {
      score -= 9;
      hasColorClash = true;
      continue;
    }

    // Monochromatic / analogous harmony
    if (dH <= 42 && dL >= 14) {
      score += 1.5;
      continue;
    }

    // Classic menswear complement: deep navy + warm earth or olive/green
    if (
      (isDeepNavy(lchA) && (isWarmEarth(lchB.H) || isGreenOlive(lchB.H))) ||
      (isDeepNavy(lchB) && (isWarmEarth(lchA.H) || isGreenOlive(lchA.H)))
    ) {
      score += 1.5;
      continue;
    }

    // Unrelated chromatic pair (dH > 42)
    score -= 6;
    if (lchA.C > 0.065 && lchB.C > 0.065) {
      hasColorClash = true;
    }
  }

  // 3-Chromatic Overload: outer, base, and bottom all non-neutral spanning > 42°
  if (c.outer) {
    const visible = [c.outer, c.base, c.bottom];
    if (visible.every((p) => !isWardrobeNeutralHex(p.hex))) {
      let maxHueDiff = 0;
      for (let i = 0; i < visible.length; i++) {
        for (let j = i + 1; j < visible.length; j++) {
          const dH = hueDiffDeg(
            getOklch(visible[i].hex).H,
            getOklch(visible[j].hex).H
          );
          if (dH > maxHueDiff) maxHueDiff = dH;
        }
      }
      if (maxHueDiff > 42) {
        score -= 12;
        hasColorClash = true;
      }
    }
  }

  return {
    score: Math.max(0, Math.min(20, Math.round(score * 10) / 10)),
    hasColorClash,
  };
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
  const dressMeMode: DressMeMode = request.dressMeMode ?? "balanced";
  const maxResults = request.maxResults ?? 12;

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
            dressMeMode,
            savedOutfits: request.savedOutfits,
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

          const ff = scoreBaseFaceFrame(outer, base, effectiveProfile, dressMeMode);
          const ct = scoreBaseContrast(
            candidate,
            effectiveProfile,
            request.occasion,
            roomIntent
          );
          const hmRes = scoreBaseHarmony(candidate);
          const hm = hmRes.score;
          const oc = scoreBaseOccasion(
            candidate,
            request.occasion,
            effectiveProfile,
            roomIntent
          );
          const rt = scoreBaseRotation(
            candidate,
            wearLogs,
            owned,
            request.savedOutfits,
            nowMs,
            dressMeMode
          );

          // Semi-Light Solo Combo Compensation
          let comboRecovery = 0;
          if (!outer && dressMeMode !== "best_match") {
            const baseLch = getOklch(base.hex);
            const torsoDeltaL = Math.abs(
              hexToCielab(bottom.hex).L - hexToCielab(base.hex).L
            );
            const bottomBalanced =
              isNeutralHex(bottom.hex) ||
              (effectiveProfile?.isEnabled
                ? isInPaletteAnchor(bottom.hex, effectiveProfile)
                : false);
            if (
              baseLch.L >= 0.55 &&
              baseLch.C <= 0.11 &&
              torsoDeltaL >= 24 &&
              hm >= 17 &&
              bottomBalanced
            ) {
              comboRecovery = dressMeMode === "balanced" ? 5 : 7;
            }
          }

          const hasMuddyClash = evaluations.some(
            (e) => e.alertCode === "UNCANNY_NEAR_MATCH"
          );
          const hasColorClash =
            hmRes.hasColorClash ||
            evaluations.some((e) => e.alertCode === "CHROMATIC_OVERLOAD");
          const hasHardAvoid =
            ff.hasHardAvoid ||
            evaluations.some((e) => e.alertCode === "FACE_FRAME_AVOID");

          const rawTotal =
            ff.score +
            ct.score +
            hm +
            oc +
            rt.score +
            comboRecovery +
            knowledgeDelta * 0.85;
          const total = Math.max(0, Math.min(100, Math.round(rawTotal)));

          const brief = composeStylistBrief(
            evalCtx,
            evaluations,
            ct.label,
            rt.rotationNote
          );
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
            hasColorClash,
            evaluations,
            brief,
          });
        }
      }
    }
  }

  // Mode-aware sorting
  scored.sort((a, b) => {
    if (dressMeMode !== "full_closet") {
      if (a.hasHardAvoidNearFace !== b.hasHardAvoidNearFace) {
        return a.hasHardAvoidNearFace ? 1 : -1;
      }
    }
    const aClash = a.hasMuddyClash || a.hasColorClash;
    const bClash = b.hasMuddyClash || b.hasColorClash;
    if (aClash !== bClash) {
      return aClash ? 1 : -1;
    }
    return b.breakdown.knowledgeDelta - a.breakdown.knowledgeDelta;
  });

  // MMR-Style Diverse Selection (up to maxResults = 12)
  if (scored.length === 0 || maxResults <= 0) return [];
  const tierOf = (r: OutfitRecipe): number => {
    if (dressMeMode !== "full_closet" && r.hasHardAvoidNearFace) return 2;
    if (r.hasMuddyClash || r.hasColorClash) return 1;
    return 0;
  };
  const picked: OutfitRecipe[] = [scored[0]];
  const remaining = scored.slice(1);
  let cleanPickedCount = tierOf(scored[0]) === 0 ? 1 : 0;

  while (picked.length < maxResults && remaining.length > 0) {
    let bestIdx = 0;
    let bestTier = Infinity;
    let bestUtility = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      const tier = tierOf(candidate);
      if (tier > bestTier) continue;

      let repetitionPenalty = 0;
      const outerIsNeutral = candidate.outfit.outer
        ? isWardrobeNeutralHex(candidate.outfit.outer.hex)
        : false;
      const bottomIsNeutral = isWardrobeNeutralHex(candidate.outfit.bottom.hex);
      const shoesAreNeutral = isWardrobeNeutralHex(candidate.outfit.shoes.hex);

      for (const prev of picked) {
        if (!locked.base && candidate.outfit.base.id === prev.outfit.base.id) {
          repetitionPenalty += 12;
        }
        if (
          !locked.outer &&
          candidate.outfit.outer !== null &&
          candidate.outfit.outer.id === prev.outfit.outer?.id
        ) {
          repetitionPenalty += outerIsNeutral ? 4 : 8;
        }
        if (
          !locked.bottom &&
          candidate.outfit.bottom.id === prev.outfit.bottom.id
        ) {
          repetitionPenalty += bottomIsNeutral ? 3 : 7;
        }
        if (
          !locked.shoes &&
          candidate.outfit.shoes.id === prev.outfit.shoes.id
        ) {
          repetitionPenalty += shoesAreNeutral ? 1.5 : 4;
        }
        if (
          !(locked.base && locked.bottom) &&
          candidate.outfit.base.id === prev.outfit.base.id &&
          candidate.outfit.bottom.id === prev.outfit.bottom.id
        ) {
          repetitionPenalty += 18;
        }
      }

      // Cap repetitionPenalty so diversity never elevates a poor combo over a strong one
      repetitionPenalty = Math.min(18, repetitionPenalty);

      const utility = candidate.breakdown.knowledgeDelta - repetitionPenalty;
      if (tier < bestTier || utility > bestUtility) {
        bestTier = tier;
        bestUtility = utility;
        bestIdx = i;
      }
    }

    // Quality floor: stop adding clashing combos once we already have at least 4 clean outfits
    if (bestTier > 0 && cleanPickedCount >= 4) {
      break;
    }

    const chosen = remaining.splice(bestIdx, 1)[0];
    if (tierOf(chosen) === 0) cleanPickedCount += 1;
    picked.push(chosen);
  }

  return picked;
}
