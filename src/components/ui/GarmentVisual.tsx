"use client";

import React from "react";
import { ClosetItem } from "@/types/studio";
import { GarmentCanvas3D } from "@/components/GarmentCanvas3D";

interface GarmentVisualProps {
  item: ClosetItem;
  className?: string;
  show3DBadge?: boolean;
}

/**
 * Unified visual card renderer:
 * - Uploaded cutout PNG/JPG photo if present
 * - Otherwise studio-lit color-accurate 3D template mask
 */
export const GarmentVisual: React.FC<GarmentVisualProps> = ({
  item,
  className = "w-full h-full",
  show3DBadge = false,
}) => {
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      {item.photoDataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.photoDataUrl}
          alt={item.name}
          className="w-full h-full object-contain select-none pointer-events-none"
        />
      ) : (
        <GarmentCanvas3D
          template={item.template}
          colorHex={item.colorHex}
          isGraphic={item.isGraphic}
          className="w-full h-full"
        />
      )}
      {show3DBadge && item.modelUrl && (
        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#0e0e0e]/85 border border-white/15 text-[8px] font-bold uppercase tracking-widest text-[#e6e6e6]">
          3D
        </span>
      )}
    </div>
  );
};
