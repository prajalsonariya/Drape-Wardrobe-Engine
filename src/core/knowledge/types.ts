import {
  ColorProfileV2,
  DressMeMode,
  RoomIntent,
  StylingOccasion,
} from "@/core/domain/colorProfile";
import { GarmentItem, WearLog } from "@/core/domain/schemas";

export type EvidenceTier = "physics" | "empirical" | "heuristic";

/**
 * 6-level conflict-resolution precedence hierarchy (1 = highest, 6 = lowest):
 *   1. Explicit Consultant / User Hard Override
 *   2. Hard Veto / Unwearable Constraints (veto, CLT-04 thermal, CLT-01 taboo)
 *   3. T1 Optical & Simultaneous-Contrast Physics (Face-Zone <= 15°)
 *   4. Cultural / Climate / Occasion Formality Guardrails
 *   5. T2 Context Psychology, Room Intent & Persona Archetypes
 *   6. T3 Tailoring / 60-30-10 / Micro-Texture & Rotation Optimization
 */
export type PrecedenceLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type KnowledgeDomain =
  | "colorOptics"
  | "surfaceAndMetals"
  | "contextPsychology"
  | "wearerAndPersonas"
  | "antiPsychology"
  | "proportionsAndGestalt"
  | "culturalAndClimate"
  | "explainability";

export type AlertSeverity = "info" | "watchout" | "hard";

export interface RuleEvaluation {
  ruleId: string;
  evidenceTier: EvidenceTier;
  domain: KnowledgeDomain;
  precedence: PrecedenceLevel;
  deltaScore: number;
  alertCode?: string;
  severity?: AlertSeverity;
  message?: string;
  caveat: string;
}

export interface KnowledgeRule<Ctx> {
  id: string;
  evidenceTier: EvidenceTier;
  domain: KnowledgeDomain;
  precedence: PrecedenceLevel;
  weight: number;
  caveat: string;
  evaluate: (ctx: Ctx) => RuleEvaluation | null;
}

export interface OutfitEvaluationContext {
  outer: GarmentItem | null;
  mid: GarmentItem | null;
  base: GarmentItem;
  tie: GarmentItem | null;
  bottom: GarmentItem;
  shoes: GarmentItem;
  tucked: boolean;
  occasion: StylingOccasion;
  roomIntent: RoomIntent;
  colorProfile: ColorProfileV2 | null;
  wearLogs: WearLog[];
  indoorAC: boolean;
  redSneakersMode: boolean;
  allowBrokenSuit: boolean;
  isDaytime: boolean;
  dressMeMode?: DressMeMode;
  savedOutfits?: Array<{
    baseItemId: string | null;
    outerItemId: string | null;
    bottomItemId: string | null;
    shoesItemId: string | null;
  }>;
}

export interface StylistBrief {
  headline: string;
  roomSignal: string;
  wearerFraming: string;
  opticalPhysicsNote: string;
  metalsAndFinishTip: string;
  antiPsychologyAlerts: string[];
  rotationNote?: string;
}
