"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Lock, Unlock } from "lucide-react";
import { GarmentItem } from "@/types/wardrobe";
import { GarmentCanvas3D } from "./GarmentCanvas3D";

export interface LockedSlots {
  top?: boolean;
  outerwear?: boolean;
  bottom?: boolean;
  shoes?: boolean;
}

interface OutfitStage3DProps {
  top: GarmentItem | null;
  outerwear: GarmentItem | null;
  bottom: GarmentItem | null;
  socks: GarmentItem | null;
  shoes: GarmentItem | null;
  accessories: GarmentItem[];
  layeringOn: boolean;
  locked?: LockedSlots;
  onCycle?: (slot: "top" | "outerwear" | "bottom" | "shoes", dir: 1 | -1) => void;
  onToggleLock?: (slot: "top" | "outerwear" | "bottom" | "shoes") => void;
  compact?: boolean;
}

function triggerHaptic() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(10);
    } catch {
      // ignore
    }
  }
}

export const OutfitStage3D: React.FC<OutfitStage3DProps> = ({
  top,
  outerwear,
  bottom,
  socks,
  shoes,
  accessories,
  layeringOn,
  locked = {},
  onCycle,
  onToggleLock,
  compact = false,
}) => {
  const showOuter = layeringOn && outerwear !== null;
  // Dual-role shirts worn as outerwear render using the open jacket silhouette
  const outerTemplate =
    outerwear?.template === "shirt" ? "jacket" : outerwear?.template ?? "jacket";

  const handleCycle = (
    slot: "top" | "outerwear" | "bottom" | "shoes",
    dir: 1 | -1
  ) => {
    if (!onCycle) return;
    triggerHaptic();
    onCycle(slot, dir);
  };

  const handleLock = (slot: "top" | "outerwear" | "bottom" | "shoes") => {
    if (!onToggleLock) return;
    triggerHaptic();
    onToggleLock(slot);
  };

  const scaleClass = compact ? "scale-[0.78] -my-12" : "";

  return (
    <div
      className={`relative flex flex-col items-center justify-center w-full select-none ${scaleClass}`}
    >
      {/* Subtle neutral studio spotlight */}
      <div className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full blur-3xl bg-white/[0.03]" />

      {/* UPPER LAYER: Top + Optional Layered Jacket/Blazer/Overshirt */}
      <div className="relative z-30 flex items-center justify-center w-full max-w-[320px] h-[235px]">
        {onCycle && (
          <button
            type="button"
            aria-label="Previous upper garment"
            onClick={() => handleCycle(showOuter ? "outerwear" : "top", -1)}
            className="absolute left-0 z-40 p-2 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-400 hover:text-white active:scale-90 transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <motion.div
          drag={onCycle ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.22}
          onDragEnd={(_, info) => {
            if (!onCycle) return;
            if (info.offset.x < -38) handleCycle(showOuter ? "outerwear" : "top", 1);
            else if (info.offset.x > 38) handleCycle(showOuter ? "outerwear" : "top", -1);
          }}
          className="relative flex items-center justify-center w-[224px] h-[235px] cursor-grab active:cursor-grabbing"
        >
          {/* Base Top */}
          <AnimatePresence mode="popLayout">
            {top && (
              <motion.div
                key={`top-${top.id}-${showOuter ? "clipped" : "full"}`}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
                className={`absolute flex items-center justify-center ${
                  showOuter ? "top-[16px] w-[190px] h-[200px]" : "top-[10px] w-[205px] h-[215px]"
                }`}
                style={{ filter: "drop-shadow(0 16px 24px rgba(0,0,0,0.62))" }}
              >
                <GarmentCanvas3D
                  template={top.template}
                  colorHex={top.colorHex}
                  clipToInnerChest={showOuter}
                  isGraphic={top.isGraphic}
                  className="w-full h-full"
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Outer Layer (Jacket / Blazer / Open Overshirt) */}
          <AnimatePresence>
            {showOuter && outerwear && (
              <motion.div
                key={`outer-${outerwear.id}`}
                initial={{ opacity: 0, scale: 1.06, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 1.06, y: -6 }}
                transition={{ type: "spring", stiffness: 320, damping: 26 }}
                className="absolute top-0 w-[212px] h-[235px] z-20 flex items-center justify-center"
                style={{ filter: "drop-shadow(0 20px 28px rgba(0,0,0,0.78))" }}
              >
                <GarmentCanvas3D
                  template={outerTemplate}
                  colorHex={outerwear.colorHex}
                  className="w-full h-full"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {onCycle && (
          <div className="absolute right-0 z-40 flex flex-col items-center gap-1.5">
            <button
              type="button"
              aria-label="Next upper garment"
              onClick={() => handleCycle(showOuter ? "outerwear" : "top", 1)}
              className="p-2 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-400 hover:text-white active:scale-90 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {onToggleLock && (
              <button
                type="button"
                aria-label="Lock upper layer"
                onClick={() => handleLock(showOuter ? "outerwear" : "top")}
                className={`p-1.5 rounded-lg border text-xs transition ${
                  (showOuter ? locked.outerwear : locked.top)
                    ? "bg-white border-white text-black"
                    : "bg-[#0e0e0e] border-white/10 text-[#8c8c8c] hover:text-white"
                }`}
              >
                {(showOuter ? locked.outerwear : locked.top) ? (
                  <Lock className="w-3 h-3" />
                ) : (
                  <Unlock className="w-3 h-3" />
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM LAYER: Pants or Shorts */}
      <div
        className={`relative z-20 flex items-center justify-center w-full max-w-[320px] ${
          bottom?.template === "shorts" ? "h-[168px] -mt-3" : "h-[248px] -mt-4"
        }`}
      >
        {onCycle && (
          <button
            type="button"
            aria-label="Previous bottom"
            onClick={() => handleCycle("bottom", -1)}
            className="absolute left-0 z-40 p-2 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-400 hover:text-white active:scale-90 transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <motion.div
          drag={onCycle ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.22}
          onDragEnd={(_, info) => {
            if (!onCycle) return;
            if (info.offset.x < -38) handleCycle("bottom", 1);
            else if (info.offset.x > 38) handleCycle("bottom", -1);
          }}
          className="relative flex items-center justify-center cursor-grab active:cursor-grabbing"
        >
          <AnimatePresence mode="popLayout">
            {bottom && (
              <motion.div
                key={`bottom-${bottom.id}`}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
                className={
                  bottom.template === "shorts"
                    ? "w-[144px] h-[162px]"
                    : "w-[116px] h-[246px]"
                }
                style={{ filter: "drop-shadow(0 18px 26px rgba(0,0,0,0.68))" }}
              >
                <GarmentCanvas3D
                  template={bottom.template}
                  colorHex={bottom.colorHex}
                  className="w-full h-full"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {onCycle && (
          <div className="absolute right-0 z-40 flex flex-col items-center gap-1.5">
            <button
              type="button"
              aria-label="Next bottom"
              onClick={() => handleCycle("bottom", 1)}
              className="p-2 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-400 hover:text-white active:scale-90 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {onToggleLock && (
              <button
                type="button"
                aria-label="Lock bottom"
                onClick={() => handleLock("bottom")}
                className={`p-1.5 rounded-lg border text-xs transition ${
                  locked.bottom
                    ? "bg-white border-white text-black"
                    : "bg-[#0e0e0e] border-white/10 text-[#8c8c8c] hover:text-white"
                }`}
              >
                {locked.bottom ? (
                  <Lock className="w-3 h-3" />
                ) : (
                  <Unlock className="w-3 h-3" />
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* FOOTWEAR LAYER: Socks Pill + 3D Shoes */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-[320px] -mt-1">
        {socks && (
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 mb-1 rounded-full bg-white/[0.04] border border-white/10 text-[10px] text-zinc-300">
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/20"
              style={{ backgroundColor: socks.colorHex }}
            />
            <span>{socks.name}</span>
          </div>
        )}

        <div className="relative flex items-center justify-center w-full h-[76px]">
          {onCycle && (
            <button
              type="button"
              aria-label="Previous shoes"
              onClick={() => handleCycle("shoes", -1)}
              className="absolute left-0 z-40 p-2 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-400 hover:text-white active:scale-90 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          <AnimatePresence mode="popLayout">
            {shoes && (
              <motion.div
                key={`shoes-${shoes.id}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
                className="w-[144px] h-[72px]"
                style={{ filter: "drop-shadow(0 14px 18px rgba(0,0,0,0.78))" }}
              >
                <GarmentCanvas3D
                  template={shoes.template}
                  colorHex={shoes.colorHex}
                  className="w-full h-full"
                />
              </motion.div>
            )}
          </AnimatePresence>

          {onCycle && (
            <button
              type="button"
              aria-label="Next shoes"
              onClick={() => handleCycle("shoes", 1)}
              className="absolute right-0 z-40 p-2 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-400 hover:text-white active:scale-90 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ACCESSORIES STRIP */}
      {accessories.length > 0 && !compact && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 mt-2">
          {accessories.map((acc) => (
            <span
              key={acc.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[11px] text-zinc-300"
            >
              <span
                className="w-2 h-2 rounded-full border border-white/25"
                style={{ backgroundColor: acc.colorHex }}
              />
              {acc.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
