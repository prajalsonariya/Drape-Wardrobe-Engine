import {
  CalendarEntry,
  ClosetItem,
  ColorSeasonConfig,
  OccasionId,
  OutfitBoard,
} from "@/types/studio";
import { classifyColorPair, hexToRgb, rgbToHsl } from "./colorScience";
import { evaluateColorSeason } from "./seasonEngine";

export function getBoardSignature(board: OutfitBoard): string {
  return [
    board.outerId ?? "none",
    board.topId,
    board.bottomId,
    board.shoesId,
  ].join("|");
}

function daysBetween(isoDate: string, now = new Date()): number {
  const then = new Date(`${isoDate}T00:00:00`);
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const diffMs = today.getTime() - then.getTime();
  return Math.max(0, Math.round(diffMs / 86400000));
}

export function getLastWornDate(dates: string[]): string | null {
  if (dates.length === 0) return null;
  return [...dates].sort().pop() ?? null;
}

export function formatLastWorn(dates: string[]): string {
  const last = getLastWornDate(dates);
  if (!last) return "Never";
  const d = daysBetween(last);
  if (d === 0) return "Today";
  if (d === 1) return "Yesterday";
  return `${d} days ago`;
}

export function getBoardLastWornText(
  board: OutfitBoard,
  calendarLogs: CalendarEntry[]
): string {
  const sig = getBoardSignature(board);
  const matching = calendarLogs
    .filter((e) => e.status === "worn" && getBoardSignature(e.board) === sig)
    .map((e) => e.date)
    .sort();
  if (matching.length === 0) return "Last worn: Never";
  const last = matching[matching.length - 1];
  const d = daysBetween(last);
  if (d === 0) return "Last worn: Today";
  if (d === 1) return "Last worn: Yesterday";
  return `Last worn: ${d} days ago`;
}

export function countOverdueItems(items: ClosetItem[]): number {
  return items.filter((item) => {
    const last = getLastWornDate(item.wearDates);
    if (!last) return true;
    return daysBetween(last) >= 14;
  }).length;
}

export type ItemStatusBadge = "Avoid Color" | "Overused" | "Fresh" | null;

export function getItemRotationStatus(
  item: ClosetItem,
  seasonConfig: ColorSeasonConfig
): ItemStatusBadge {
  const season = evaluateColorSeason(item.colorHex, seasonConfig);
  if (season.status === "IMPULSE TRAP") return "Avoid Color";
  if (item.wearDates.length >= 10) return "Overused";
  if (item.wearDates.length <= 2) return "Fresh";
  return null;
}

export interface RecommendedOutfit {
  board: OutfitBoard;
  title: string;
  balanceTag: string;
  lastWornText: string;
  score: number;
}

function describeContrast(hexes: string[]): string {
  const ls = hexes.map((h) => rgbToHsl(hexToRgb(h)).l);
  const span = Math.max(...ls) - Math.min(...ls);
  if (span >= 48) return "High Contrast";
  if (span >= 24) return "Balanced Contrast";
  return "Tonal Depth";
}

function scoreBoard(
  board: OutfitBoard,
  itemMap: Map<string, ClosetItem>,
  seasonConfig: ColorSeasonConfig,
  occasionId: OccasionId
): { score: number; balanceTag: string } {
  const outer = board.outerId ? itemMap.get(board.outerId) : null;
  const top = itemMap.get(board.topId);
  const bottom = itemMap.get(board.bottomId);
  const shoes = itemMap.get(board.shoesId);
  if (!top || !bottom || !shoes) return { score: 0, balanceTag: "" };

  const active = [outer, top, bottom, shoes].filter(Boolean) as ClosetItem[];

  // Color harmony
  const tb = classifyColorPair(top.colorHex, bottom.colorHex).score;
  let harmony = tb;
  if (outer) {
    const ot = classifyColorPair(outer.colorHex, top.colorHex).score;
    const ob = classifyColorPair(outer.colorHex, bottom.colorHex).score;
    harmony = Math.round(tb * 0.35 + ot * 0.35 + ob * 0.3);
  }
  const bs = classifyColorPair(bottom.colorHex, shoes.colorHex).score;
  harmony = Math.round(harmony * 0.8 + bs * 0.2);

  // Season alignment
  let seasonPts = 0;
  for (const g of active) {
    const s = evaluateColorSeason(g.colorHex, seasonConfig);
    if (s.status === "POWER SHADE") seasonPts += 10;
    else if (s.status === "SEASON SAFE") seasonPts += 5;
    else if (s.status === "IMPULSE TRAP") seasonPts -= 16;
  }

  // Rotation freshness boost (prefer under-worn / overdue items)
  let freshness = 0;
  for (const g of active) {
    const last = getLastWornDate(g.wearDates);
    const d = last ? daysBetween(last) : 25;
    freshness += Math.min(8, d * 0.4);
  }

  // Occasion fit nuance
  let occBonus = 0;
  if (occasionId === "serious" && outer?.template === "blazer") occBonus += 10;
  if (occasionId === "serious" && top.template === "shirt") occBonus += 8;
  if (occasionId === "friends" && outer) occBonus += 5;
  if (occasionId === "home" && !outer) occBonus += 8;

  const total = Math.round(
    harmony * 0.55 + 22 + seasonPts * 0.45 + freshness * 0.35 + occBonus
  );
  const contrastLabel = describeContrast(active.map((a) => a.colorHex));
  return {
    score: Math.max(0, Math.min(100, total)),
    balanceTag: `${seasonConfig.season} · ${contrastLabel}`,
  };
}

export function generateTodayRecommendations(
  items: ClosetItem[],
  occasionId: OccasionId,
  seasonConfig: ColorSeasonConfig,
  vetoedSigs: Set<string>,
  calendarLogs: CalendarEntry[]
): { primary: RecommendedOutfit | null; alternatives: RecommendedOutfit[] } {
  const itemMap = new Map(items.map((i) => [i.id, i]));
  const matchesOccasion = (i: ClosetItem) => {
    if (!i.occasions.includes(occasionId)) return false;
    if ((occasionId === "friends" || occasionId === "serious") && i.isGraphic)
      return false;
    if (occasionId === "serious" && i.template === "shorts") return false;
    return true;
  };

  const outers = items.filter((i) => i.category === "outer" && matchesOccasion(i));
  const tops = items.filter((i) => i.category === "tops" && matchesOccasion(i));
  const bottoms = items.filter((i) => i.category === "bottoms" && matchesOccasion(i));
  const shoesList = items.filter((i) => i.category === "shoes" && matchesOccasion(i));

  const fallbackTops = tops.length ? tops : items.filter((i) => i.category === "tops");
  const fallbackBottoms = bottoms.length
    ? bottoms
    : items.filter((i) => i.category === "bottoms");
  const fallbackShoes = shoesList.length
    ? shoesList
    : items.filter((i) => i.category === "shoes");

  if (!fallbackTops.length || !fallbackBottoms.length || !fallbackShoes.length) {
    return { primary: null, alternatives: [] };
  }

  const outerOptions: (ClosetItem | null)[] =
    occasionId === "home" || occasionId === "errand"
      ? [null, ...outers]
      : outers.length > 0
      ? [...outers, null]
      : [null];

  const candidates: RecommendedOutfit[] = [];

  for (const top of fallbackTops) {
    for (const bottom of fallbackBottoms) {
      for (const shoes of fallbackShoes) {
        for (const outer of outerOptions) {
          if (outer && outer.template === "blazer" && bottom.template === "shorts") {
            continue;
          }
          if (bottom.template === "shorts" && shoes.template === "formal-shoes") {
            continue;
          }
          const board: OutfitBoard = {
            outerId: outer?.id ?? null,
            topId: top.id,
            bottomId: bottom.id,
            shoesId: shoes.id,
          };
          const sig = getBoardSignature(board);
          if (vetoedSigs.has(sig)) continue;

          const { score, balanceTag } = scoreBoard(
            board,
            itemMap,
            seasonConfig,
            occasionId
          );

          const title = outer
            ? `${outer.colorName} over ${top.colorName}`
            : `${top.colorName} & ${bottom.colorName}`;

          candidates.push({
            board,
            title,
            balanceTag,
            lastWornText: getBoardLastWornText(board, calendarLogs),
            score,
          });
        }
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const picked: RecommendedOutfit[] = [];
  const usedPairs = new Set<string>();
  for (const c of candidates) {
    const key = `${c.board.outerId ?? "no"}-${c.board.topId}`;
    if (!usedPairs.has(key) || picked.length < 4) {
      usedPairs.add(key);
      picked.push(c);
    }
    if (picked.length >= 4) break;
  }

  return {
    primary: picked[0] ?? null,
    alternatives: picked.slice(1, 4),
  };
}
