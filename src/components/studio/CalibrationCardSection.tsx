"use client";

import React, { useMemo } from "react";
import { Download, Printer } from "lucide-react";
import { buildCalibrationCardSvg } from "@/core/color/calibrationCardSvg";
import { useStudioStore } from "@/store/useStudioStore";

/**
 * Settings -> Color Calibration Card
 * Pure vector ISO 85.6mm x 54mm neutral card dynamically branded with the
 * active Organization name from the local store / OrganizationRepository.
 */
export const CalibrationCardSection: React.FC = () => {
  const activeOrganization = useStudioStore((s) => s.activeOrganization);
  const brandTitle =
    activeOrganization?.branding?.displayTitle ||
    activeOrganization?.name ||
    "DRAPE";

  const svgMarkup = useMemo(
    () => buildCalibrationCardSvg(brandTitle),
    [brandTitle]
  );

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calibration-card-${brandTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="pt-3 border-t border-[#1A1918]/10 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B665E]">
          Color Calibration Card
        </span>
        <span className="text-[10px] font-mono text-[#6B665E]">
          85.6 × 54 mm
        </span>
      </div>

      {/* Live Pure Vector SVG Preview */}
      <div
        className="w-full rounded-xl overflow-hidden border border-[#1A1918]/15 bg-[#181818]"
        dangerouslySetInnerHTML={{ __html: svgMarkup }}
      />

      <div className="grid grid-cols-2 gap-2">
        <a
          href="/calibration-print"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1A1918] text-[#F4F2EE] text-[11px] font-medium"
        >
          <Printer className="w-3.5 h-3.5" />
          Print Sheet (A4)
        </a>
        <button
          type="button"
          onClick={handleDownloadSvg}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/15 text-[#1A1918] text-[11px] font-medium"
        >
          <Download className="w-3.5 h-3.5" />
          Vector (.SVG)
        </button>
      </div>
    </div>
  );
};
