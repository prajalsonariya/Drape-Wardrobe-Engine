import { ColorProfileV2 } from "@/core/domain/colorProfile";
import { GarmentItem, WearLog } from "@/core/domain/schemas";
import { deltaE00Hex } from "@/core/color/colorSpace";
import { BuyCheckBiasAlert } from "@/core/knowledge/antiPsychology.kb";
import { OutfitRecipe, generateOutfitRecipes } from "./outfitEngine";

export interface BuyCheckCandidateInput {
  slot: GarmentItem["slot"];
  templateId: string;
  hex: string;
  name?: string;
  /** True only when color was sampled using a physical Calibration Card. */
  usedCalibrationCard?: boolean;
  /** True when user explicitly flagged the photo as taken under store lighting. */
  scannedInStore?: boolean;
}

export interface BuyCheckEvaluation {
  verdict: "Strong Match" | "Workable" | "Impulse Trap";
  reason: string;
  unlockedCount: number;
  previewOutfits: OutfitRecipe[];
  redundantWith: GarmentItem | null;
  redundancyDeltaE: number | null;
  biasAlerts: BuyCheckBiasAlert[];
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

/**
 * Deliberate Buy Check evaluator powered by exact CIEDE2000 (ΔE00) distances
 * and targeted cognitive-bias guards:
 *   - STORE_METAMERISM_REMINDER
 *   - REDUNDANCY_COMFORT_BIAS (ΔE00 <= 6.0)
 *   - ORPHAN_PIECE (< 2 unlocked outfits)
 *   - IMPULSE_COLOR_TRAP (hard avoid match when ColorProfile enabled)
 *
 * Strictly NEVER invoked inside neutral `+ Add Piece` or `Library` flows.
 */
export function evaluateCandidatePurchase(
  candidate: BuyCheckCandidateInput,
  ownedGarments: GarmentItem[],
  colorProfile: ColorProfileV2 | null,
  wearLogs: WearLog[],
  vetoedSignatures: string[]
): BuyCheckEvaluation {
  const owned = ownedGarments.filter(
    (g) => g.deletedAt === null && g.status === "owned"
  );
  const biasAlerts: BuyCheckBiasAlert[] = [];

  // 1. Comfort-Bias Redundancy Check (exact CIEDE2000 ΔE00 <= 6.0)
  let redundantWith: GarmentItem | null = null;
  let redundancyDeltaE: number | null = null;
  for (const g of owned) {
    if (g.slot !== candidate.slot) continue;
    if (g.condition === "worn") continue; // allow replacing worn-out items
    const d = deltaE00Hex(g.hex, candidate.hex);
    if (d <= 6.0 && (redundancyDeltaE === null || d < redundancyDeltaE)) {
      redundancyDeltaE = Math.round(d * 10) / 10;
      redundantWith = g;
    }
  }

  if (redundantWith && redundancyDeltaE !== null) {
    biasAlerts.push({
      code: "REDUNDANCY_COMFORT_BIAS",
      title: "Comfort-Bias Redundancy",
      message: `Very close to owned "${redundantWith.name}" (ΔE00 ${redundancyDeltaE}). Check whether this fills a genuine gap.`,
      evidenceTier: "heuristic",
      severity: redundancyDeltaE <= 4.0 ? "hard" : "watchout",
    });
  }

  // 2. Store-Spotlight / Metamerism Reminder
  if (candidate.scannedInStore && !candidate.usedCalibrationCard) {
    biasAlerts.push({
      code: "STORE_METAMERISM_REMINDER",
      title: "Store Lighting Check",
      message:
        "Showroom LEDs can exaggerate saturation and shift undertones. Verify with your neutral calibration card or near daylight before buying.",
      evidenceTier: "physics",
      severity: "watchout",
    });
  }

  // 3. Synthetic candidate to measure unlocked outfits
  const synthetic: GarmentItem = {
    id: "00000000-0000-4000-8000-000000000000",
    organizationId:
      owned[0]?.organizationId ?? "00000000-0000-4000-8000-000000000001",
    ownerUserId:
      owned[0]?.ownerUserId ?? "00000000-0000-4000-8000-000000000002",
    name: candidate.name ?? "Candidate",
    slot: candidate.slot,
    templateId: candidate.templateId,
    hex: candidate.hex.toUpperCase(),
    status: "owned",
    priceMinor: null,
    currency: "INR",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deletedAt: null,
    revision: 1,
    syncStatus: "local",
  };

  const recipes = generateOutfitRecipes(
    [...owned, synthetic],
    colorProfile,
    wearLogs,
    vetoedSignatures,
    {
      occasion: "friends",
      lockedSlots: { [candidate.slot]: synthetic.id },
      allowBrokenSuit: true,
    }
  );

  // 4. Orphan-Piece Fallacy (< 2 unlocked valid outfits)
  if (owned.length >= 2 && recipes.length < 2) {
    biasAlerts.push({
      code: "ORPHAN_PIECE",
      title: "Orphan-Piece Risk",
      message: `Unlocks only ${recipes.length} outfit${recipes.length === 1 ? "" : "s"} with your current closet. Consider pairing pieces you already own.`,
      evidenceTier: "heuristic",
      severity: "watchout",
    });
  }

  // 5. ColorProfile Verdict + Impulse Color Trap
  let verdict: BuyCheckEvaluation["verdict"] = "Workable";
  let reason = "Versatile addition to your current library.";

  if (colorProfile?.isEnabled) {
    const good = [
      ...colorProfile.palette.coreNeutrals,
      ...colorProfile.palette.lightBases,
      ...colorProfile.palette.powerAccents,
    ];
    const dGood = minDeltaE00(candidate.hex, good);
    const avoid = colorProfile.palette.hardAvoids.find((a) => {
      const d = deltaE00Hex(a.hex, candidate.hex);
      return d <= 9.0 && d < dGood;
    });
    if (avoid) {
      verdict = "Impulse Trap";
      reason = `Close to ${avoid.name}: ${avoid.reason}.`;
      biasAlerts.push({
        code: "IMPULSE_COLOR_TRAP",
        title: "Impulse Color Trap",
        message: `${avoid.name} falls outside your active ${colorProfile.seasonLabel} palette: ${avoid.reason}.`,
        evidenceTier: "physics",
        severity: "hard",
      });
    } else if (dGood <= 10) {
      verdict = "Strong Match";
      reason = `Aligned with ${colorProfile.seasonLabel} palette and OKLCH axes.`;
    } else {
      verdict = "Workable";
      reason = `Outside core ${colorProfile.seasonLabel} swatches — pair away from face if unsure.`;
    }
  } else if (redundantWith) {
    verdict = "Impulse Trap";
    reason = `Very close to "${redundantWith.name}" (ΔE00 ${redundancyDeltaE}).`;
  } else if (recipes.length >= 2) {
    verdict = "Strong Match";
    reason = `Unlocks ${recipes.length} clean combinations with your owned closet.`;
  }

  return {
    verdict,
    reason,
    unlockedCount: recipes.length,
    previewOutfits: recipes.slice(0, 4),
    redundantWith,
    redundancyDeltaE,
    biasAlerts,
  };
}
