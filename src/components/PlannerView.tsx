"use client";

import React, { useState } from "react";
import { Calendar, Heart, ThumbsDown, Trash2 } from "lucide-react";
import {
  GarmentItem,
  OutfitRating,
  OutfitSelection,
  SavedOutfit,
} from "@/types/wardrobe";

interface PlannerViewProps {
  items: GarmentItem[];
  outfits: SavedOutfit[];
  onLoadInStudio: (selection: OutfitSelection) => void;
  onUpdateRating: (id: string, rating: OutfitRating) => void;
  onSetPlannedDate: (id: string, date: string) => void;
  onDeleteOutfit: (id: string) => void;
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  items,
  outfits,
  onLoadInStudio,
  onUpdateRating,
  onSetPlannedDate,
  onDeleteOutfit,
}) => {
  const [tab, setTab] = useState<"favorites" | "planned" | "vetoed">(
    "favorites"
  );

  const findItem = (id: string | null) =>
    items.find((i) => i.id === id) ?? null;

  const filtered = outfits.filter((o) => {
    if (tab === "favorites") return o.rating !== "veto";
    if (tab === "planned") return Boolean(o.plannedDate);
    return o.rating === "veto";
  });

  return (
    <div className="space-y-4 pb-28">
      <h2 className="text-sm font-bold uppercase tracking-widest text-white">
        PLANNER
      </h2>

      {/* Segmented Track */}
      <div className="grid grid-cols-3 bg-[#0e0e0e] p-1 rounded-xl border border-white/[0.08]">
        {(
          [
            { id: "favorites", label: "SAVED" },
            { id: "planned", label: "SCHEDULE" },
            { id: "vetoed", label: "VETOED" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition ${
              tab === t.id
                ? "bg-white text-black"
                : "text-[#8c8c8c] hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-8 text-center text-xs font-bold uppercase tracking-widest text-[#8c8c8c]">
          EMPTY
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((outfit) => {
            const pieces = [
              outfit.selection.layeringOn
                ? findItem(outfit.selection.outerwearId)
                : null,
              findItem(outfit.selection.topId),
              findItem(outfit.selection.bottomId),
              findItem(outfit.selection.shoesId),
            ].filter(Boolean) as GarmentItem[];

            return (
              <div
                key={outfit.id}
                className="rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {outfit.name}
                    </div>
                    <div className="text-[11px] text-[#8c8c8c] mt-0.5">
                      {pieces.map((p) => p.name).join(" · ")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteOutfit(outfit.id)}
                    className="p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c] hover:text-white"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Color Swatch Strip */}
                <div className="flex items-center gap-2">
                  {pieces.map((p) => (
                    <span
                      key={p.id}
                      className="w-5 h-5 rounded-full border border-white/15"
                      style={{ backgroundColor: p.colorHex }}
                      title={p.name}
                    />
                  ))}
                  {outfit.wornDates.length > 0 && (
                    <span className="ml-auto font-mono text-[10px] text-[#8c8c8c]">
                      {outfit.wornDates.length}×
                    </span>
                  )}
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateRating(outfit.id, "love")}
                      className={`p-2 rounded-lg border text-xs transition ${
                        outfit.rating === "love"
                          ? "bg-white border-white text-black"
                          : "bg-[#0e0e0e] border-white/10 text-[#8c8c8c] hover:text-white"
                      }`}
                      title="Love"
                    >
                      <Heart className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateRating(outfit.id, "veto")}
                      className={`p-2 rounded-lg border text-xs transition ${
                        outfit.rating === "veto"
                          ? "bg-white border-white text-black"
                          : "bg-[#0e0e0e] border-white/10 text-[#8c8c8c] hover:text-white"
                      }`}
                      title="Veto"
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                    </button>
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[11px] font-mono text-[#e6e6e6]">
                      <Calendar className="w-3 h-3 text-[#8c8c8c]" />
                      <input
                        type="date"
                        value={outfit.plannedDate ?? ""}
                        onChange={(e) =>
                          onSetPlannedDate(outfit.id, e.target.value)
                        }
                        className="bg-transparent text-[11px] text-[#e6e6e6] outline-none"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => onLoadInStudio(outfit.selection)}
                    className="px-3.5 py-2 rounded-lg bg-white text-black text-[10px] font-bold uppercase tracking-widest active:scale-95 transition"
                  >
                    OPEN
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
