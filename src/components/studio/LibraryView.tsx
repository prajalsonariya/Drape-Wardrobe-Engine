"use client";

import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import {
  DEFAULT_STUDIO_ASSETS,
  ItemOwnership,
  PrimaryGarmentTab,
  useStudioStore,
} from "@/store/useStudioStore";
import { getTemplateDef } from "@/types/templates";
import { ColorizedThumb } from "./ColorizedThumb";

const FILTER_TABS: { id: PrimaryGarmentTab | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "outer", label: "Jacket" },
  { id: "mid", label: "Mid" },
  { id: "base", label: "Top" },
  { id: "tie", label: "Tie" },
  { id: "bottom", label: "Bottom" },
  { id: "shoes", label: "Shoes" },
];

interface LibraryViewProps {
  onOpenAdd: (slot?: PrimaryGarmentTab) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ onOpenAdd }) => {
  const library = useStudioStore((s) => s.library);
  const openLibraryItemInSolo = useStudioStore((s) => s.openLibraryItemInSolo);

  const [categoryFilter, setCategoryFilter] = useState<
    PrimaryGarmentTab | "all"
  >("all");
  const [statusFilter, setStatusFilter] = useState<ItemOwnership | "all">(
    "all"
  );

  const filtered = useMemo(() => {
    return library.filter((item) => {
      if (categoryFilter !== "all" && item.slot !== categoryFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      return true;
    });
  }, [library, categoryFilter, statusFilter]);

  const countFor = (cat: PrimaryGarmentTab | "all") =>
    cat === "all"
      ? library.length
      : library.filter((i) => i.slot === cat).length;

  // Empty first-launch state
  if (library.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-4 bg-[#F4F2EE]">
        <div className="space-y-1.5">
          <h2 className="text-base font-medium text-[#1A1918]">
            Your wardrobe is empty
          </h2>
          <p className="text-xs text-[#6B665E]">
            Add your first jacket, shirt, tee, pants, or shoes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenAdd()}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1A1918] text-[#F4F2EE] text-xs font-medium active:scale-95 transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Piece
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#F4F2EE]">
      {/* Filter Header */}
      <div className="px-4 lg:px-8 pt-3 pb-2 space-y-2.5 border-b border-[#1A1918]/[0.07] shrink-0">
        <div className="flex items-center justify-between gap-2 max-w-4xl mx-auto w-full">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {FILTER_TABS.map((f) => {
              const count = countFor(f.id);
              const active = categoryFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCategoryFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap border transition ${
                    active
                      ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                      : "bg-transparent text-[#6B665E] border-[#1A1918]/12 hover:text-[#1A1918]"
                  }`}
                >
                  {f.label} {count > 0 && <span className="opacity-65 ml-0.5">{count}</span>}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              onOpenAdd(categoryFilter === "all" ? undefined : categoryFilter)
            }
            className="shrink-0 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#1A1918] text-[#F4F2EE] text-[11px] font-medium active:scale-95 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Piece
          </button>
        </div>

        <div className="flex items-center gap-1.5 max-w-4xl mx-auto w-full">
          {(["all", "owned", "wishlist"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`text-[10px] font-medium uppercase tracking-widest px-2.5 py-1 rounded-md transition ${
                statusFilter === st
                  ? "bg-[#ECE8E1] text-[#1A1918]"
                  : "text-[#6B665E] hover:text-[#1A1918]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* 2-column Editorial Gallery */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 lg:px-8 py-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 max-w-4xl mx-auto">
          {filtered.map((item) => {
            const def = getTemplateDef(item.templateId);
            const assetKey =
              def?.solo ?? def?.states.open?.front ?? def?.states.closed?.front;
            const imgUrl = assetKey ? DEFAULT_STUDIO_ASSETS[assetKey] : undefined;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openLibraryItemInSolo(item.id)}
                className="rounded-2xl bg-[#FAF9F7] border border-[#1A1918]/[0.08] overflow-hidden text-left flex flex-col hover:border-[#1A1918]/25 active:scale-[0.98] transition"
              >
                <div className="relative w-full h-36 bg-[#E1DCD2] flex items-center justify-center p-3">
                  {imgUrl && (
                    <ColorizedThumb
                      src={imgUrl}
                      hex={item.hex}
                      alt={item.name}
                      className="drop-shadow-[0_4px_8px_rgba(26,25,24,0.12)]"
                    />
                  )}
                  <span
                    className="absolute bottom-2 right-2 w-4 h-4 rounded-full border border-[#1A1918]/20 shadow-xs"
                    style={{ backgroundColor: item.hex }}
                  />
                  {item.status === "wishlist" && (
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#FAF9F7]/90 border border-[#1A1918]/12 text-[9px] font-medium uppercase tracking-wider text-[#6B665E]">
                      Wishlist
                    </span>
                  )}
                </div>

                <div className="p-2.5 space-y-0.5">
                  <div className="text-xs font-medium text-[#1A1918] truncate">
                    {item.name}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[#6B665E]">
                    <span>{def?.label ?? item.slot}</span>
                    {item.price ? (
                      <span className="font-mono">₹{item.price}</span>
                    ) : (
                      <span className="font-mono uppercase">{item.hex}</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
