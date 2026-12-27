"use client";

import React from "react";
import { X } from "lucide-react";
import { PrimaryGarmentTab, useStudioStore } from "@/store/useStudioStore";
import { getTemplateDef } from "@/types/templates";

interface OutfitBreakdownDrawerProps {
  onClose: () => void;
  onSwapSlot: (slot: PrimaryGarmentTab) => void;
}

const SLOT_ORDER: { slot: PrimaryGarmentTab; label: string }[] = [
  { slot: "outer", label: "Jacket" },
  { slot: "mid", label: "Mid" },
  { slot: "tie", label: "Tie" },
  { slot: "base", label: "Top" },
  { slot: "bottom", label: "Bottom" },
  { slot: "shoes", label: "Shoes" },
];

export const OutfitBreakdownDrawer: React.FC<OutfitBreakdownDrawerProps> = ({
  onClose,
  onSwapSlot,
}) => {
  const outfit = useStudioStore((s) => s.outfit);
  const library = useStudioStore((s) => s.library);
  const lastRecipeBrief = useStudioStore((s) => s.lastRecipeBrief);
  const openLibraryItemInSolo = useStudioStore((s) => s.openLibraryItemInSolo);

  const activeRows = SLOT_ORDER.filter(({ slot }) => {
    if (slot === "outer") return outfit.outer.enabled;
    if (slot === "mid") return outfit.mid.enabled;
    if (slot === "tie") return outfit.tie.enabled;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 bg-[#1A1918]/35 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#FAF9F7] border border-[#1A1918]/12 p-5 shadow-2xl space-y-3 max-h-[86dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1A1918]">
            Outfit Breakdown
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#6B665E] hover:bg-[#ECE8E1]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-[#1A1918]/[0.08]">
          {activeRows.map(({ slot, label }) => {
            const state = outfit[slot];
            const libItem = state.itemId
              ? library.find((i) => i.id === state.itemId)
              : undefined;
            const tpl = getTemplateDef(state.templateId);

            return (
              <div
                key={slot}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-5 h-5 rounded-full border border-[#1A1918]/15 shrink-0"
                    style={{ backgroundColor: state.hex }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#1A1918] truncate">
                      {libItem?.name ?? tpl?.label ?? label}
                    </div>
                    <div className="text-[10px] text-[#6B665E] flex items-center gap-1.5">
                      <span>{label}</span>
                      <span>·</span>
                      <span className="font-mono">{state.hex}</span>
                      {libItem && (
                        <>
                          <span>·</span>
                          <span className="capitalize">{libItem.status}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {libItem && (
                    <button
                      type="button"
                      onClick={() => {
                        openLibraryItemInSolo(libItem.id);
                        onClose();
                      }}
                      className="px-2 py-1 rounded-md text-[10px] font-medium border border-[#1A1918]/12 text-[#1A1918] hover:bg-[#ECE8E1]"
                    >
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onSwapSlot(slot);
                      onClose();
                    }}
                    className="px-2 py-1 rounded-md text-[10px] font-medium bg-[#1A1918] text-[#F4F2EE]"
                  >
                    Swap
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* On-Demand Explainable Stylist Brief ("Why This Works") */}
        {lastRecipeBrief && (
          <div className="pt-3 border-t border-[#1A1918]/[0.08] space-y-2 text-[11px] leading-relaxed text-[#1A1918]">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B665E]">
              Why This Works
            </div>
            <div className="font-medium">{lastRecipeBrief.headline}</div>
            <div className="space-y-1.5 text-[#4A4640]">
              <p>
                <span className="font-medium text-[#1A1918]">Room Signal: </span>
                {lastRecipeBrief.roomSignal}
              </p>
              <p>
                <span className="font-medium text-[#1A1918]">Framing: </span>
                {lastRecipeBrief.wearerFraming}
              </p>
              <p>
                <span className="font-medium text-[#1A1918]">Optics: </span>
                {lastRecipeBrief.opticalPhysicsNote}
              </p>
              <p>
                <span className="font-medium text-[#1A1918]">Metals &amp; Finish: </span>
                {lastRecipeBrief.metalsAndFinishTip}
              </p>
              {lastRecipeBrief.rotationNote && (
                <p>
                  <span className="font-medium text-[#1A1918]">Wardrobe Rotation: </span>
                  {lastRecipeBrief.rotationNote}
                </p>
              )}
            </div>
            {lastRecipeBrief.antiPsychologyAlerts.length > 0 && (
              <div className="space-y-1 pt-1">
                {lastRecipeBrief.antiPsychologyAlerts.map((alert, i) => (
                  <div
                    key={i}
                    className="px-2.5 py-1.5 rounded-lg bg-[#F4F2EE] border border-[#1A1918]/12 text-[10px] text-[#4A4640]"
                  >
                    {alert}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
