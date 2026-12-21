"use client";

import React, { useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  Repeat,
  ThumbsDown,
  X,
} from "lucide-react";
import { useWardrobeStore } from "@/store/useWardrobeStore";
import {
  countOverdueItems,
  generateTodayRecommendations,
  getBoardLastWornText,
  getBoardSignature,
} from "@/engine/outfitRecommender";
import {
  ClosetCategory,
  ClosetItem,
  OccasionId,
  OutfitBoard,
} from "@/types/studio";
import { GarmentVisual } from "./GarmentVisual";

const OCCASIONS: { id: OccasionId; label: string }[] = [
  { id: "home", label: "At Home" },
  { id: "errand", label: "Errand" },
  { id: "friends", label: "Friends" },
  { id: "serious", label: "Serious" },
];

interface TodayViewProps {
  onToast: (msg: string) => void;
  onInspectItem: (item: ClosetItem) => void;
  overrideBoard: OutfitBoard | null;
  onClearOverride: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  onToast,
  onInspectItem,
  overrideBoard,
  onClearOverride,
}) => {
  const items = useWardrobeStore((s) => s.items);
  const occasionId = useWardrobeStore((s) => s.occasionId);
  const setOccasionId = useWardrobeStore((s) => s.setOccasionId);
  const seasonConfig = useWardrobeStore((s) => s.seasonConfig);
  const vetoedCombos = useWardrobeStore((s) => s.vetoedCombos);
  const calendarLogs = useWardrobeStore((s) => s.calendarLogs);
  const wearOutfitToday = useWardrobeStore((s) => s.wearOutfitToday);
  const saveOutfit = useWardrobeStore((s) => s.saveOutfit);
  const vetoOutfit = useWardrobeStore((s) => s.vetoOutfit);

  const [manualBoard, setManualBoard] = useState<OutfitBoard | null>(null);
  const [swapSlot, setSwapSlot] = useState<ClosetCategory | null>(null);

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const vetoedSigs = useMemo(
    () => new Set(vetoedCombos.map((v) => v.signature)),
    [vetoedCombos]
  );

  const recs = useMemo(
    () =>
      generateTodayRecommendations(
        items,
        occasionId,
        seasonConfig,
        vetoedSigs,
        calendarLogs
      ),
    [items, occasionId, seasonConfig, vetoedSigs, calendarLogs]
  );

  const overdueCount = useMemo(() => countOverdueItems(items), [items]);

  const activeBoard = overrideBoard ?? manualBoard ?? recs.primary?.board ?? null;
  const activeOuter = activeBoard?.outerId ? itemMap.get(activeBoard.outerId) ?? null : null;
  const activeTop = activeBoard ? itemMap.get(activeBoard.topId) ?? null : null;
  const activeBottom = activeBoard ? itemMap.get(activeBoard.bottomId) ?? null : null;
  const activeShoes = activeBoard ? itemMap.get(activeBoard.shoesId) ?? null : null;

  const isCustom = Boolean(overrideBoard || manualBoard);
  const activeTitle = isCustom
    ? activeOuter
      ? `${activeOuter.colorName} over ${activeTop?.colorName ?? ""}`
      : `${activeTop?.colorName ?? ""} & ${activeBottom?.colorName ?? ""}`
    : recs.primary?.title ?? "Today's Look";

  const activeBalance = recs.primary?.balanceTag ?? `${seasonConfig.season} · Balanced Contrast`;
  const activeLastWorn = activeBoard
    ? getBoardLastWornText(activeBoard, calendarLogs)
    : "Last worn: Never";

  const recentLog = useMemo(() => {
    const worn = calendarLogs.filter((e) => e.status === "worn");
    worn.sort((a, b) => b.date.localeCompare(a.date));
    return worn[0] ?? null;
  }, [calendarLogs]);

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }, []);

  const swapCandidates = useMemo(() => {
    if (!swapSlot) return [];
    return items.filter((i) => i.category === swapSlot);
  }, [swapSlot, items]);

  const handleSelectSwap = (item: ClosetItem | null) => {
    if (!activeBoard || !swapSlot) return;
    const next: OutfitBoard = { ...activeBoard };
    if (swapSlot === "outer") next.outerId = item?.id ?? null;
    if (swapSlot === "tops" && item) next.topId = item.id;
    if (swapSlot === "bottoms" && item) next.bottomId = item.id;
    if (swapSlot === "shoes" && item) next.shoesId = item.id;
    setManualBoard(next);
    onClearOverride();
    setSwapSlot(null);
  };

  return (
    <div className="space-y-5 pb-28">
      {/* Compact Editorial Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
              {todayFormatted}
            </div>
            <h1 className="text-xl font-bold text-white tracking-tight mt-0.5">
              Today
            </h1>
          </div>

          {overdueCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-[#1a1a1a] border border-white/[0.08] text-[10px] font-medium text-[#e6e6e6]">
              {overdueCount} overdue for rotation
            </span>
          )}
        </div>

        {/* Occasion Pill Selector */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {OCCASIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                setOccasionId(o.id);
                setManualBoard(null);
                onClearOverride();
              }}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest whitespace-nowrap border transition ${
                occasionId === o.id
                  ? "bg-white text-black border-white"
                  : "bg-[#0e0e0e] text-[#8c8c8c] border-white/10 hover:text-white"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Editorial Outfit Board */}
      {activeBoard && activeTop && activeBottom && activeShoes ? (
        <div className="space-y-3.5">
          <div
            className="rounded-3xl border border-white/[0.08] px-5 py-6 flex flex-col items-center gap-3 relative overflow-hidden"
            style={{
              background:
                "radial-gradient(circle at 50% 35%, #2A2825 0%, #1D1C1A 100%)",
            }}
          >
            {/* Upper Row: Outerwear + Base Top side-by-side when layered, else centered Top */}
            <div className="flex items-center justify-center gap-4 w-full">
              {activeOuter && (
                <button
                  type="button"
                  onClick={() => onInspectItem(activeOuter)}
                  className="w-36 h-36 active:scale-95 transition"
                  aria-label={activeOuter.name}
                >
                  <GarmentVisual item={activeOuter} show3DBadge className="w-full h-full" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onInspectItem(activeTop)}
                className={`${
                  activeOuter ? "w-32 h-32" : "w-44 h-44"
                } active:scale-95 transition`}
                aria-label={activeTop.name}
              >
                <GarmentVisual item={activeTop} show3DBadge className="w-full h-full" />
              </button>
            </div>

            {/* Bottoms */}
            <button
              type="button"
              onClick={() => onInspectItem(activeBottom)}
              className="w-36 h-44 active:scale-95 transition -mt-1"
              aria-label={activeBottom.name}
            >
              <GarmentVisual item={activeBottom} show3DBadge className="w-full h-full" />
            </button>

            {/* Footwear */}
            <button
              type="button"
              onClick={() => onInspectItem(activeShoes)}
              className="w-32 h-16 active:scale-95 transition -mt-1"
              aria-label={activeShoes.name}
            >
              <GarmentVisual item={activeShoes} show3DBadge className="w-full h-full" />
            </button>
          </div>

          {/* Outfit Meta */}
          <div className="flex items-start justify-between gap-2 px-0.5">
            <div className="space-y-0.5">
              <div className="text-base font-bold text-white tracking-tight">
                {activeTitle}
              </div>
              <div className="text-xs text-[#8c8c8c]">
                {activeBalance} · {activeLastWorn}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                vetoOutfit(activeBoard);
                setManualBoard(null);
                onClearOverride();
                onToast("COMBO VETOED");
              }}
              aria-label="Veto combo"
              className="p-2 rounded-lg bg-[#1a1a1a] border border-white/[0.08] text-[#8c8c8c] hover:text-white shrink-0"
            >
              <ThumbsDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 3 Clean Primary Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                wearOutfitToday(activeBoard, occasionId);
                onToast("LOGGED FOR TODAY");
              }}
              className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-white text-black text-xs font-bold uppercase tracking-widest active:scale-95 transition"
            >
              <Check className="w-3.5 h-3.5" />
              Wear Today
            </button>
            <button
              type="button"
              onClick={() => setSwapSlot(activeOuter ? "outer" : "tops")}
              className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-[#1a1a1a] border border-white/10 text-white text-xs font-bold uppercase tracking-widest hover:border-white/25 active:scale-95 transition"
            >
              <Repeat className="w-3.5 h-3.5" />
              Swap Piece
            </button>
            <button
              type="button"
              onClick={() => {
                saveOutfit(activeTitle, activeBoard, occasionId);
                onToast("SAVED");
              }}
              className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-[#1a1a1a] border border-white/10 text-white text-xs font-bold uppercase tracking-widest hover:border-white/25 active:scale-95 transition"
            >
              <Bookmark className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl bg-[#1a1a1a] border border-white/[0.08] p-10 text-center text-xs font-bold uppercase tracking-widest text-[#8c8c8c]">
          Add items in Closet
        </div>
      )}

      {/* Secondary Horizontal Swipe Strip: 3 Alternatives + Quick Log */}
      <div className="space-y-2.5 pt-2">
        <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
          3 Alternatives for Today
        </div>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {recs.alternatives.map((alt, idx) => {
            const o = alt.board.outerId ? itemMap.get(alt.board.outerId) : null;
            const t = itemMap.get(alt.board.topId);
            const b = itemMap.get(alt.board.bottomId);
            const s = itemMap.get(alt.board.shoesId);
            const active =
              activeBoard &&
              getBoardSignature(activeBoard) === getBoardSignature(alt.board);

            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setManualBoard(alt.board);
                  onClearOverride();
                }}
                className={`shrink-0 w-44 rounded-2xl border p-3 text-left space-y-2.5 transition ${
                  active
                    ? "bg-[#2a2825] border-white/40"
                    : "bg-[#1a1a1a] border-white/[0.08] hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-center gap-1 h-20">
                  {o && (
                    <div className="w-12 h-14">
                      <GarmentVisual item={o} className="w-full h-full" />
                    </div>
                  )}
                  {t && (
                    <div className="w-12 h-14">
                      <GarmentVisual item={t} className="w-full h-full" />
                    </div>
                  )}
                  {b && (
                    <div className="w-10 h-16">
                      <GarmentVisual item={b} className="w-full h-full" />
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-xs font-bold text-white truncate">
                    {alt.title}
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    {[o?.colorHex, t?.colorHex, b?.colorHex, s?.colorHex]
                      .filter(Boolean)
                      .map((hex, i) => (
                        <span
                          key={i}
                          className="w-2.5 h-2.5 rounded-full border border-white/15"
                          style={{ backgroundColor: hex as string }}
                        />
                      ))}
                  </div>
                </div>
              </button>
            );
          })}

          {recentLog && (
            <button
              type="button"
              onClick={() => {
                wearOutfitToday(recentLog.board, recentLog.occasionId, "Repeat wear");
                onToast("LOGGED RECENT LOOK");
              }}
              className="shrink-0 w-44 rounded-2xl bg-[#1a1a1a] border border-white/[0.08] p-3 text-left flex flex-col justify-between"
            >
              <div className="text-[9px] font-bold uppercase tracking-widest text-[#8c8c8c]">
                Log Without Editing
              </div>
              <div className="space-y-1">
                <div className="text-xs font-bold text-white">Repeat Last Fit</div>
                <div className="font-mono text-[10px] text-[#8c8c8c]">
                  {recentLog.date}
                </div>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Swap Piece Bottom Drawer */}
      {swapSlot && activeBoard && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-[#1a1a1a] border border-white/10 p-5 space-y-4 max-h-[75vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold uppercase tracking-widest text-white">
                Swap Piece
              </div>
              <button
                type="button"
                onClick={() => setSwapSlot(null)}
                className="p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 bg-[#0e0e0e] p-1 rounded-xl border border-white/[0.08]">
              {(["outer", "tops", "bottoms", "shoes"] as ClosetCategory[]).map(
                (slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSwapSlot(slot)}
                    className={`py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition ${
                      swapSlot === slot
                        ? "bg-white text-black"
                        : "text-[#8c8c8c]"
                    }`}
                  >
                    {slot}
                  </button>
                )
              )}
            </div>

            <div className="overflow-y-auto grid grid-cols-2 gap-2.5">
              {swapSlot === "outer" && (
                <button
                  type="button"
                  onClick={() => handleSelectSwap(null)}
                  className="rounded-xl bg-[#0e0e0e] border border-white/10 p-4 text-xs font-bold uppercase tracking-widest text-[#8c8c8c] hover:text-white"
                >
                  No Outer
                </button>
              )}
              {swapCandidates.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => handleSelectSwap(cand)}
                  className="rounded-xl bg-[#0e0e0e] border border-white/10 p-2.5 flex flex-col items-center gap-2 hover:border-white/30"
                >
                  <div className="w-20 h-20">
                    <GarmentVisual item={cand} className="w-full h-full" />
                  </div>
                  <div className="text-[11px] font-bold text-white truncate w-full text-center">
                    {cand.name}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
