import {
  GarmentItem,
  MoodConfig,
  OccasionConfig,
  OutfitEvaluation,
  OutfitSelection,
  SavedOutfit,
} from "@/types/wardrobe";
import {
  classifyColorPair,
  deltaE,
  getColorTemperature,
  hexToRgb,
  isNeutralColor,
  rgbToHsl,
} from "./colorScience";
import { analyzeOutfitPsychology } from "./colorPsychology";

/**
 * Hardcoded Native Styling Engine
 * Zero external AI APIs — 100% deterministic rules, perceptual color science,
 * texture/fit proportions, and personal wardrobe constraints.
 */

const TEXTURE_WEIGHT: Record<string, number> = {
  cotton: 1,
  linen: 1.5,
  "heavy-cotton": 2,
  twill: 2.2,
  knit: 2.8,
  denim: 3.2,
  corduroy: 3.5,
  suede: 3.6,
  wool: 3.4,
  leather: 3.8,
};

function findItem(items: GarmentItem[], id: string | null): GarmentItem | null {
  if (!id) return null;
  return items.find((i) => i.id === id) ?? null;
}

export function evaluateOutfit(
  selection: OutfitSelection,
  items: GarmentItem[],
  occasion: OccasionConfig,
  mood: MoodConfig,
  savedOutfits: SavedOutfit[]
): OutfitEvaluation {
  const top = findItem(items, selection.topId);
  const outer = selection.layeringOn ? findItem(items, selection.outerwearId) : null;
  const bottom = findItem(items, selection.bottomId);
  const socks = findItem(items, selection.socksId);
  const shoes = findItem(items, selection.shoesId);

  const warnings: string[] = [];
  const tips: string[] = [];

  // 1. Color Harmony
  const mainColors: { hex: string; label: string; weight: number }[] = [];
  if (bottom) mainColors.push({ hex: bottom.colorHex, label: bottom.name, weight: 40 });
  if (outer) {
    mainColors.push({ hex: outer.colorHex, label: outer.name, weight: 32 });
    if (top) mainColors.push({ hex: top.colorHex, label: top.name, weight: 18 });
  } else if (top) {
    mainColors.push({ hex: top.colorHex, label: top.name, weight: 48 });
  }
  if (shoes) mainColors.push({ hex: shoes.colorHex, label: shoes.name, weight: 10 });

  let harmonyScore = 88;
  let harmonyLabel = "Balanced Minimal";

  if (top && bottom) {
    const tb = classifyColorPair(top.colorHex, bottom.colorHex);
    harmonyScore = tb.score;
    harmonyLabel = tb.type;

    if (outer) {
      const ot = classifyColorPair(outer.colorHex, top.colorHex);
      const ob = classifyColorPair(outer.colorHex, bottom.colorHex);
      harmonyScore = Math.round(tb.score * 0.35 + ot.score * 0.35 + ob.score * 0.3);
      harmonyLabel = ot.type;

      // Penalize 3 loud saturated colors together
      const nonNeutrals = [top, outer, bottom].filter((g) => !isNeutralColor(g.colorHex));
      if (nonNeutrals.length >= 3) {
        harmonyScore = Math.max(45, harmonyScore - 18);
        warnings.push("Three chromatic colors compete—anchor at least one layer with a neutral.");
      }

      // Check muddy too-close non-identical colors (unless matched suit set)
      const isMatchedSuit = outer.suitSetId && bottom.suitSetId && outer.suitSetId === bottom.suitSetId;
      if (!isMatchedSuit && deltaE(outer.colorHex, bottom.colorHex) > 4 && deltaE(outer.colorHex, bottom.colorHex) < 14) {
        harmonyScore = Math.max(55, harmonyScore - 10);
        tips.push("Jacket and pants are very close in tone—either commit to a true monochrome match or add more lightness contrast.");
      }
    }
  }

  // 2. Texture & Fit Proportions
  let textureFitScore = 86;

  if (top && bottom) {
    // Silhouette balance
    if (top.fit === "relaxed" && bottom.fit === "slim") {
      textureFitScore += 6;
      tips.push("Great silhouette contrast: relaxed top balanced by slim-tapered bottoms.");
    } else if (top.fit === "slim" && bottom.fit === "relaxed") {
      textureFitScore += 6;
      tips.push("Clean editorial proportion: fitted top paired with relaxed trousers.");
    } else if (top.fit === "tailored" && bottom.fit === "tailored") {
      textureFitScore += 8;
    }
  }

  if (outer && top) {
    const outerW = TEXTURE_WEIGHT[outer.texture] ?? 2;
    const topW = TEXTURE_WEIGHT[top.texture] ?? 1;
    if (outerW > topW) {
      textureFitScore += 8;
      tips.push(`Strong texture depth: ${outer.texture} layer adds structure over ${top.texture}.`);
    } else if (outerW < topW) {
      textureFitScore -= 8;
      warnings.push(`Layering lighter ${outer.texture} over heavier ${top.texture} can bunch visually.`);
    }

    // Suit set synergy
    if (outer.suitSetId && bottom?.suitSetId === outer.suitSetId) {
      textureFitScore = Math.min(100, textureFitScore + 10);
      tips.push("Matched stitched suit set—keep the inner layer crisp and minimal.");
    }

    // Blazer over graphic tee check
    if (outer.template === "blazer" && top.isGraphic) {
      textureFitScore -= 18;
      warnings.push("Structured blazer clashes with a graphic tee—swap to a plain heavyweight tee or crisp shirt.");
    }
  }

  // Shorts + Outerwear check
  if (bottom?.template === "shorts" && outer?.template === "blazer") {
    textureFitScore -= 25;
    warnings.push("Suit blazer with shorts breaks formality balance.");
  }

  textureFitScore = Math.max(40, Math.min(100, textureFitScore));

  // 3. Occasion Rules (Your hard personal constraints!)
  let occasionScore = 92;
  const activeGarments = [top, outer, bottom, shoes].filter(Boolean) as GarmentItem[];

  if (!occasion.allowGraphic && activeGarments.some((g) => g.isGraphic)) {
    occasionScore -= 45;
    warnings.push(
      `Graphic piece detected — your personal rule reserves graphics for Home or Quick Errands, not "${occasion.label}".`
    );
  }

  if (!occasion.allowShorts && bottom?.template === "shorts") {
    occasionScore -= 35;
    warnings.push(`Shorts feel underdressed for "${occasion.label}"—switch to full-length trousers.`);
  }

  const maxGarmentFormality = Math.max(...activeGarments.map((g) => g.formality), 1);
  const minGarmentFormality = Math.min(...activeGarments.map((g) => g.formality), 5);

  if (maxGarmentFormality < occasion.minFormality) {
    occasionScore -= (occasion.minFormality - maxGarmentFormality) * 16;
    warnings.push(`Outfit reads too casual for "${occasion.label}". Add a structured layer or dressier shoes.`);
  }
  if (minGarmentFormality > occasion.maxFormality) {
    occasionScore -= (minGarmentFormality - occasion.maxFormality) * 12;
    tips.push(`Slightly overdressed for "${occasion.label}"—drop the jacket or switch to minimalist sneakers.`);
  }

  // Formal shoes with shorts
  if (bottom?.template === "shorts" && shoes?.template === "formal-shoes") {
    occasionScore -= 20;
    warnings.push("Formal leather shoes feel stiff with shorts—minimalist sneakers fit much better.");
  }

  occasionScore = Math.max(20, Math.min(100, occasionScore));

  // 4. Mood & Color Psychology Alignment
  const activeHexes = activeGarments.map((g) => g.colorHex);
  const psych = analyzeOutfitPsychology(activeHexes);
  let moodScore = 82;

  if (psych.bestMoods.includes(mood.id)) {
    moodScore += 14;
  }

  if (mood.preferLayering && outer) {
    moodScore += 6;
  } else if (!mood.preferLayering && !outer) {
    moodScore += 4;
  }

  const hsls = activeHexes.map((h) => rgbToHsl(hexToRgb(h)));
  const contrast =
    hsls.length > 1
      ? Math.max(...hsls.map((c) => c.l)) - Math.min(...hsls.map((c) => c.l))
      : 20;

  if (
    (mood.preferredContrast === "high" && contrast >= 42) ||
    (mood.preferredContrast === "medium" && contrast >= 20 && contrast < 50) ||
    (mood.preferredContrast === "low" && contrast < 26)
  ) {
    moodScore += 6;
  }

  moodScore = Math.max(45, Math.min(100, moodScore));

  // 5. Check Vetoed / Loved Memory
  const signature = getSelectionSignature(selection);
  const matchedSaved = savedOutfits.find(
    (s) => getSelectionSignature(s.selection) === signature
  );
  if (matchedSaved?.rating === "veto") {
    warnings.unshift("You previously marked this exact combination as Vetoed.");
  } else if (matchedSaved?.rating === "love") {
    tips.unshift("Saved Personal Favorite — proven combination.");
  }

  // 6. Auto-Suggest Socks, Shoes & Accessories
  const suggestedSocks = pickBestSocks(items, bottom, shoes);
  const suggestedShoes = pickBestShoes(items, bottom, outer, occasion);
  const suggestedAccessories = pickBestAccessories(items, activeHexes, occasion);

  if (bottom && shoes && socks) {
    const sockMatchesPant = deltaE(socks.colorHex, bottom.colorHex) < 22;
    const sockMatchesShoe = deltaE(socks.colorHex, shoes.colorHex) < 22;
    if (!sockMatchesPant && !sockMatchesShoe && !isNeutralColor(socks.colorHex)) {
      tips.push("Match socks closer to your trouser color to keep the leg line clean and elongated.");
    }
  }

  if (outer && outer.template === "jacket") {
    tips.push("Wear the overshirt/jacket open so the inner tee creates a clean vertical color column.");
  }

  // Final Weighted Score
  let total = Math.round(
    harmonyScore * 0.34 +
      textureFitScore * 0.24 +
      occasionScore * 0.28 +
      moodScore * 0.14
  );
  if (matchedSaved?.rating === "veto") total = Math.min(total, 42);
  if (matchedSaved?.rating === "love") total = Math.min(100, total + 6);

  let verdict: OutfitEvaluation["verdict"] = "Solid Choice";
  let verdictTone: OutfitEvaluation["verdictTone"] = "sky";
  if (total >= 86 && warnings.length === 0) {
    verdict = "Lock It In";
    verdictTone = "emerald";
  } else if (total >= 74 && warnings.length <= 1) {
    verdict = "Solid Choice";
    verdictTone = "sky";
  } else if (total >= 60) {
    verdict = "Bold Experiment";
    verdictTone = "indigo";
  } else {
    verdict = "Think Twice";
    verdictTone = "rose";
  }

  return {
    score: total,
    verdict,
    verdictTone,
    harmonyLabel,
    psychologyRead: `${psych.archetype} — ${psych.impression}`,
    breakdown: {
      colorHarmony: harmonyScore,
      textureAndFit: textureFitScore,
      occasionMatch: occasionScore,
      moodAlignment: moodScore,
    },
    warnings,
    tips: tips.slice(0, 3),
    palette: mainColors,
    suggestedSocksId: suggestedSocks?.id ?? null,
    suggestedShoesId: suggestedShoes?.id ?? null,
    suggestedAccessoryIds: suggestedAccessories.map((a) => a.id),
  };
}

function pickBestSocks(
  items: GarmentItem[],
  bottom: GarmentItem | null,
  shoes: GarmentItem | null
): GarmentItem | null {
  const socksList = items.filter((i) => i.category === "socks");
  if (socksList.length === 0) return null;
  if (!bottom) return socksList[0];

  // Classic menswear rule: match socks closest to trouser hem color (or crisp white with casual shorts + white sneakers)
  if (bottom.template === "shorts" && shoes && rgbToHsl(hexToRgb(shoes.colorHex)).l > 75) {
    const lightSock = socksList.find((s) => rgbToHsl(hexToRgb(s.colorHex)).l > 75);
    if (lightSock) return lightSock;
  }

  return [...socksList].sort(
    (a, b) => deltaE(a.colorHex, bottom.colorHex) - deltaE(b.colorHex, bottom.colorHex)
  )[0];
}

function pickBestShoes(
  items: GarmentItem[],
  bottom: GarmentItem | null,
  outer: GarmentItem | null,
  occasion: OccasionConfig
): GarmentItem | null {
  const shoeList = items.filter((i) => i.category === "shoes");
  if (shoeList.length === 0) return null;

  const needsFormal =
    occasion.minFormality >= 4 || outer?.template === "blazer";
  const scored = shoeList.map((shoe) => {
    let s = 50;
    if (needsFormal && shoe.template === "formal-shoes") s += 30;
    if (!needsFormal && shoe.template === "sneakers") s += 20;
    if (bottom?.template === "shorts" && shoe.template === "formal-shoes") s -= 40;
    if (bottom) {
      s += classifyColorPair(shoe.colorHex, bottom.colorHex).score * 0.3;
    }
    return { shoe, s };
  });

  scored.sort((a, b) => b.s - a.s);
  return scored[0].shoe;
}

function pickBestAccessories(
  items: GarmentItem[],
  activeHexes: string[],
  occasion: OccasionConfig
): GarmentItem[] {
  const accList = items.filter((i) => i.category === "accessory");
  if (accList.length === 0) return [];
  if (occasion.id === "home") return [];

  const warmCount = activeHexes.filter((h) => getColorTemperature(h) === "warm").length;
  const picks: GarmentItem[] = [];

  // Always prefer a watch when going out
  const watches = accList.filter((a) => a.accessoryKind === "watch");
  if (watches.length > 0) {
    const bestWatch =
      watches.find((w) =>
        warmCount > 0 ? getColorTemperature(w.colorHex) === "warm" : getColorTemperature(w.colorHex) !== "warm"
      ) ?? watches[0];
    picks.push(bestWatch);
  }

  // Add belt for smart/formal
  if (occasion.minFormality >= 3) {
    const belt = accList.find((a) => a.accessoryKind === "belt");
    if (belt) picks.push(belt);
  }

  // Add sunglasses for casual/day outings
  if (occasion.id === "errand" || occasion.id === "friends") {
    const shades = accList.find((a) => a.accessoryKind === "sunglasses");
    if (shades) picks.push(shades);
  }

  return picks;
}

export function getSelectionSignature(sel: OutfitSelection): string {
  return [
    sel.topId ?? "none",
    sel.layeringOn ? sel.outerwearId ?? "none" : "off",
    sel.bottomId ?? "none",
    sel.shoesId ?? "none",
  ].join("|");
}

export interface StyleMeOptions {
  occasion: OccasionConfig;
  mood: MoodConfig;
  layeringOn: boolean;
  mode: "favorites" | "balanced" | "untried";
  locked?: Partial<OutfitSelection>;
}

/**
 * Generates top-ranked complete outfits from the user's wardrobe.
 * Supports dual-role shirts (canLayerOverTee) as outerwear too!
 */
export function generateStyleMeOutfits(
  items: GarmentItem[],
  savedOutfits: SavedOutfit[],
  options: StyleMeOptions,
  limit = 4
): { selection: OutfitSelection; evaluation: OutfitEvaluation; isUntried: boolean }[] {
  const tops = items.filter(
    (i) => i.category === "top" && (options.occasion.allowGraphic || !i.isGraphic)
  );
  const outers = items.filter(
    (i) => i.category === "outerwear" || (i.category === "top" && i.canLayerOverTee)
  );
  const bottoms = items.filter(
    (i) =>
      i.category === "bottom" &&
      (options.occasion.allowShorts || i.template !== "shorts")
  );

  const vetoSigs = new Set(
    savedOutfits
      .filter((s) => s.rating === "veto")
      .map((s) => getSelectionSignature(s.selection))
  );
  const wornOrSavedSigs = new Set(
    savedOutfits.map((s) => getSelectionSignature(s.selection))
  );
  const favSigs = new Set(
    savedOutfits
      .filter((s) => s.rating === "love")
      .map((s) => getSelectionSignature(s.selection))
  );

  const topPool = options.locked?.topId
    ? tops.filter((t) => t.id === options.locked?.topId)
    : tops;
  const bottomPool = options.locked?.bottomId
    ? bottoms.filter((b) => b.id === options.locked?.bottomId)
    : bottoms;
  const outerPool: (GarmentItem | null)[] = options.layeringOn
    ? options.locked?.outerwearId
      ? outers.filter((o) => o.id === options.locked?.outerwearId)
      : outers
    : [null];

  const candidates: {
    selection: OutfitSelection;
    evaluation: OutfitEvaluation;
    isUntried: boolean;
    rankScore: number;
  }[] = [];

  for (const top of topPool) {
    for (const bottom of bottomPool) {
      for (const outer of outerPool) {
        // Don't layer an item over itself
        if (outer && outer.id === top.id) continue;
        // Don't layer an overshirt over a formal dress shirt unless blazer
        if (outer && outer.template === "jacket" && top.template === "shirt") continue;

        const shoes =
          (options.locked?.shoesId
            ? findItem(items, options.locked.shoesId)
            : pickBestShoes(items, bottom, outer, options.occasion)) ?? null;
        const socks =
          (options.locked?.socksId
            ? findItem(items, options.locked.socksId)
            : pickBestSocks(items, bottom, shoes)) ?? null;

        const selection: OutfitSelection = {
          topId: top.id,
          outerwearId: outer?.id ?? null,
          bottomId: bottom.id,
          socksId: socks?.id ?? null,
          shoesId: shoes?.id ?? null,
          accessoryIds: [],
          layeringOn: Boolean(outer),
        };

        const sig = getSelectionSignature(selection);
        if (vetoSigs.has(sig)) continue;

        const isUntried = !wornOrSavedSigs.has(sig);
        if (options.mode === "untried" && !isUntried) continue;
        if (options.mode === "favorites" && favSigs.size > 0 && !favSigs.has(sig)) continue;

        const evaluation = evaluateOutfit(
          selection,
          items,
          options.occasion,
          options.mood,
          savedOutfits
        );
        selection.accessoryIds = evaluation.suggestedAccessoryIds;

        // Slight recency penalty so we don't repeat yesterday's shirt
        const recencyPenalty = (top.wearCount ?? 0) * 0.4;
        const favBoost = favSigs.has(sig) ? 8 : 0;

        candidates.push({
          selection,
          evaluation,
          isUntried,
          rankScore: evaluation.score + favBoost - recencyPenalty,
        });
      }
    }
  }

  candidates.sort((a, b) => b.rankScore - a.rankScore);

  // Deduplicate by top+outer so suggestions feel varied
  const picked: typeof candidates = [];
  const seenKeys = new Set<string>();
  for (const c of candidates) {
    const key = `${c.selection.topId}-${c.selection.outerwearId ?? "no"}`;
    if (!seenKeys.has(key) || picked.length < 2) {
      seenKeys.add(key);
      picked.push(c);
    }
    if (picked.length >= limit) break;
  }

  return picked.map(({ selection, evaluation, isUntried }) => ({
    selection,
    evaluation,
    isUntried,
  }));
}
