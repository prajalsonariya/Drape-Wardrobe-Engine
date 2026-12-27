import {
  OutfitEvaluationContext,
  RuleEvaluation,
  StylistBrief,
} from "./types";
import { ROOM_INTENT_VECTORS } from "./contextPsychology.kb";
import { getPersonaSpec } from "./wearerAndPersonas.kb";
import { getMetalsAndFinishTip } from "./surfaceAndMetals.kb";

/**
 * Banned pseudoscientific / absolute claims (strictly excluded across all copy).
 * Tested automatically in `intelligenceLayer.test.ts`.
 */
export const BANNED_MYTH_PHRASES = [
  "scientifically proves",
  "guarantees you will command",
  "subconsciously forces trust",
  "boosts your iq",
  "boosts iq",
  "universally makes you look taller",
  "wrist vein test",
  "baker-miller pink",
  "ego depletion",
  "willpower battery",
  "kibbe body type",
] as const;

/**
 * Deterministic Zero-AI Stylist Brief Composer.
 * Enforces evidence-tier calibrated wording:
 *   - T1 physics: direct physical phrasing
 *   - T2 empirical: probabilistic ("tends to read...", "often signals...")
 *   - T3 heuristic: craft/tailoring phrasing
 * Caps anti-psychology watchouts at <= 2 so clean outfits show zero noise.
 */
export function composeStylistBrief(
  ctx: OutfitEvaluationContext,
  evaluations: RuleEvaluation[],
  contrastLabel: string,
  rotationNote?: string
): StylistBrief {
  const profile = ctx.colorProfile?.isEnabled ? ctx.colorProfile : null;
  const intent = ROOM_INTENT_VECTORS[ctx.roomIntent];
  const persona = getPersonaSpec(profile?.personaArchetype);

  const headlineParts = [contrastLabel];
  if (profile) headlineParts.push(profile.seasonLabel);
  if (ctx.roomIntent !== "auto") headlineParts.push(intent.label);
  const headline = headlineParts.join(" · ");

  const severeOpticalHit = evaluations.find(
    (e) =>
      e.domain === "colorOptics" &&
      e.message &&
      (e.severity === "watchout" || e.severity === "hard")
  );
  const jacketRescueHit = evaluations.find(
    (e) => e.alertCode === "JACKET_RESCUE" && e.message
  );
  const fallbackOpticalHit = evaluations.find(
    (e) => e.domain === "colorOptics" && e.message && e.ruleId === "OPT-04"
  );
  const opticalHit = severeOpticalHit ?? jacketRescueHit ?? fallbackOpticalHit;
  const opticalPhysicsNote = profile
    ? opticalHit?.message ??
      `Face-frame colors sit inside your ${profile.seasonLabel} envelope to keep simultaneous contrast balanced under natural light.`
    : "Neutral studio evaluation — enable a Color Profile in Settings to activate face-frame optical notes.";

  const antiPsychologyAlerts = evaluations
    .filter(
      (e) =>
        (e.severity === "hard" || e.severity === "watchout") &&
        Boolean(e.message) &&
        (profile !== null || e.domain !== "colorOptics")
    )
    .sort((a, b) => a.precedence - b.precedence)
    .slice(0, 2)
    .map((e) => e.message!);

  return {
    headline,
    roomSignal: intent.signalNote,
    wearerFraming: persona.framingNote,
    opticalPhysicsNote,
    metalsAndFinishTip: getMetalsAndFinishTip(profile, ctx),
    antiPsychologyAlerts,
    rotationNote,
  };
}
