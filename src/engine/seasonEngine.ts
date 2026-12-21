import {
  classifyColorPair,
  deltaE,
  getClosestColorName,
  hexToRgb,
  rgbToHsl,
} from "./colorScience";
import {
  ClosetCategory,
  ClosetItem,
  ColorSeasonConfig,
  FabricId,
} from "@/types/studio";

export interface SeasonMatchResult {
  status: "POWER SHADE" | "SEASON SAFE" | "NEUTRAL" | "IMPULSE TRAP";
  tone: "emerald" | "sky" | "indigo" | "rose";
  matchedName: string;
  distance: number;
  reason?: string;
}

/**
 * Evaluates any 16.7M hex color against the swappable Color Season JSON config.
 */
export function evaluateColorSeason(
  hex: string,
  config: ColorSeasonConfig
): SeasonMatchResult {
  let closestAvoid = config.avoidShades[0];
  let avoidDist = Infinity;
  for (const s of config.avoidShades) {
    const d = deltaE(hex, s.hex);
    if (d < avoidDist) {
      avoidDist = d;
      closestAvoid = s;
    }
  }

  let closestBest = config.bestShades[0];
  let bestDist = Infinity;
  for (const s of config.bestShades) {
    const d = deltaE(hex, s.hex);
    if (d < bestDist) {
      bestDist = d;
      closestBest = s;
    }
  }

  const hsl = rgbToHsl(hexToRgb(hex));
  const isNeon = hsl.s >= 82 && hsl.l >= 42 && hsl.l <= 72;
  if (isNeon) {
    return {
      status: "IMPULSE TRAP",
      tone: "rose",
      matchedName: getClosestColorName(hex),
      distance: 0,
      reason: "Neon impulse trap",
    };
  }

  const isIcyPastel =
    hsl.l >= 78 && hsl.s >= 20 && hsl.h >= 145 && hsl.h <= 300;
  if (isIcyPastel) {
    return {
      status: "IMPULSE TRAP",
      tone: "rose",
      matchedName: closestAvoid?.name ?? getClosestColorName(hex),
      distance: Math.round(avoidDist),
      reason: "Icy pastel washes warmth",
    };
  }

  if (closestAvoid && avoidDist < 14 && avoidDist <= bestDist + 2) {
    return {
      status: "IMPULSE TRAP",
      tone: "rose",
      matchedName: closestAvoid.name,
      distance: Math.round(avoidDist),
      reason: closestAvoid.reason,
    };
  }

  if (closestBest && bestDist < 16) {
    return {
      status: "POWER SHADE",
      tone: "emerald",
      matchedName: closestBest.name,
      distance: Math.round(bestDist),
      reason: closestBest.note,
    };
  }

  if (closestBest && bestDist < 28) {
    return {
      status: "SEASON SAFE",
      tone: "sky",
      matchedName: closestBest.name,
      distance: Math.round(bestDist),
      reason: `Near ${closestBest.name}`,
    };
  }

  return {
    status: "NEUTRAL",
    tone: "indigo",
    matchedName: getClosestColorName(hex),
    distance: Math.round(bestDist),
    reason: "Outside core palette",
  };
}

export interface BuyTestCandidate {
  name: string;
  category: ClosetCategory;
  colorHex: string;
  fabricId: FabricId;
}

export interface UnlockedPairing {
  label: string;
  score: number;
  colors: string[];
}

export interface DeliberateBuyResult {
  score: number;
  verdict: "Buy" | "Consider" | "Impulse Trap";
  tone: "emerald" | "sky" | "rose";
  seasonResult: SeasonMatchResult;
  unlockedCount: number;
  duplicateOf: ClosetItem | null;
  flags: string[];
  topPairings: UnlockedPairing[];
}

/**
 * Deliberate Buy Check: scores a candidate garment against the actual owned Closet.
 */
export function runDeliberateBuyTest(
  candidate: BuyTestCandidate,
  ownedItems: ClosetItem[],
  seasonConfig: ColorSeasonConfig
): DeliberateBuyResult {
  const seasonResult = evaluateColorSeason(candidate.colorHex, seasonConfig);
  const flags: string[] = [];

  const sameCat = ownedItems.filter((i) => i.category === candidate.category);
  let duplicateOf: ClosetItem | null = null;
  let minDupDist = Infinity;
  for (const item of sameCat) {
    const d = deltaE(candidate.colorHex, item.colorHex);
    if (d < 12 && d < minDupDist) {
      minDupDist = d;
      duplicateOf = item;
    }
  }
  if (duplicateOf) {
    flags.push(`Similar to owned ${duplicateOf.name}`);
  }

  if (seasonResult.status === "IMPULSE TRAP") {
    flags.push(seasonResult.reason ?? `Avoid: ${seasonResult.matchedName}`);
  }

  const tops =
    candidate.category === "tops"
      ? [{ name: candidate.name || "Candidate", colorHex: candidate.colorHex }]
      : ownedItems.filter((i) => i.category === "tops");
  const outers =
    candidate.category === "outer"
      ? [{ name: candidate.name || "Candidate", colorHex: candidate.colorHex }]
      : ownedItems.filter((i) => i.category === "outer");
  const bottoms =
    candidate.category === "bottoms"
      ? [{ name: candidate.name || "Candidate", colorHex: candidate.colorHex }]
      : ownedItems.filter((i) => i.category === "bottoms");

  const pairings: UnlockedPairing[] = [];
  let unlockedCount = 0;

  if (
    candidate.category === "tops" ||
    candidate.category === "outer" ||
    candidate.category === "bottoms"
  ) {
    for (const t of tops) {
      for (const b of bottoms) {
        if (candidate.category === "outer") {
          for (const o of outers) {
            const c1 = classifyColorPair(o.colorHex, t.colorHex).score;
            const c2 = classifyColorPair(o.colorHex, b.colorHex).score;
            const c3 = classifyColorPair(t.colorHex, b.colorHex).score;
            const avg = Math.round((c1 + c2 + c3) / 3);
            if (avg >= 82) {
              unlockedCount++;
              pairings.push({
                label: `${t.name} + ${b.name}`,
                score: avg,
                colors: [o.colorHex, t.colorHex, b.colorHex],
              });
            }
          }
        } else {
          const avg = classifyColorPair(t.colorHex, b.colorHex).score;
          if (avg >= 82) {
            unlockedCount++;
            pairings.push({
              label: candidate.category === "tops" ? b.name : t.name,
              score: avg,
              colors: [t.colorHex, b.colorHex],
            });
          }
        }
      }
    }
  } else {
    for (const b of bottoms) {
      const avg = classifyColorPair(candidate.colorHex, b.colorHex).score;
      if (avg >= 80) {
        unlockedCount++;
        pairings.push({
          label: b.name,
          score: avg,
          colors: [candidate.colorHex, b.colorHex],
        });
      }
    }
  }

  pairings.sort((a, b) => b.score - a.score);

  let score = 50;
  if (seasonResult.status === "POWER SHADE") score += 30;
  else if (seasonResult.status === "SEASON SAFE") score += 16;
  else if (seasonResult.status === "IMPULSE TRAP") score -= 35;

  score += Math.min(20, unlockedCount * 4);
  if (duplicateOf) score -= 22;
  score = Math.max(0, Math.min(100, Math.round(score)));

  let verdict: DeliberateBuyResult["verdict"] = "Consider";
  let tone: DeliberateBuyResult["tone"] = "sky";
  if (seasonResult.status === "IMPULSE TRAP" || score < 48) {
    verdict = "Impulse Trap";
    tone = "rose";
  } else if (score >= 76 && !duplicateOf) {
    verdict = "Buy";
    tone = "emerald";
  }

  return {
    score,
    verdict,
    tone,
    seasonResult,
    unlockedCount,
    duplicateOf,
    flags,
    topPairings: pairings.slice(0, 4),
  };
}
