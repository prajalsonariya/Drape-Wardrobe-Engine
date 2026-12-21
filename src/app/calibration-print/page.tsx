"use client";

import React, { useEffect, useMemo } from "react";
import { buildCalibrationCardSvg } from "@/core/color/calibrationCardSvg";
import { useStudioStore } from "@/store/useStudioStore";

/**
 * Clean @media print A4 page containing 2x ISO credit-card neutral calibration
 * cards at true 100% scale (85.6mm x 54mm) with corner crop marks.
 */
export default function CalibrationPrintPage() {
  const activeOrganization = useStudioStore((s) => s.activeOrganization);
  const hydrateFromServices = useStudioStore((s) => s.hydrateFromServices);

  useEffect(() => {
    void hydrateFromServices();
  }, [hydrateFromServices]);

  const brandTitle =
    activeOrganization?.branding?.displayTitle ||
    activeOrganization?.name ||
    "DRAPE";

  const svgMarkup = useMemo(
    () => buildCalibrationCardSvg(brandTitle),
    [brandTitle]
  );

  return (
    <div className="min-h-screen bg-[#ECE8E1] print:bg-white text-[#1A1918] flex flex-col items-center py-8 print:py-0">
      {/* Screen-only Action Bar */}
      <div className="print:hidden mb-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="px-5 py-2 rounded-full bg-[#1A1918] text-[#F4F2EE] text-xs font-semibold"
        >
          Print / Save PDF (A4 · 100% Scale)
        </button>
        <a
          href="/"
          className="px-4 py-2 rounded-full border border-[#1A1918]/20 text-xs font-medium"
        >
          Back to Studio
        </a>
      </div>

      {/* Exact A4 Sheet */}
      <main
        className="bg-white shadow-xl print:shadow-none flex flex-col items-center justify-center gap-16"
        style={{ width: "210mm", height: "297mm", padding: "20mm" }}
      >
        <div className="text-center space-y-1">
          <div className="text-[11px] font-bold tracking-[0.22em] uppercase">
            {brandTitle} · Neutral Calibration Sheet (A4 · 100% Scale)
          </div>
          <div className="text-[9px] text-[#555555]">
            ISO/IEC 7810 ID-1 Pocket Card · 85.6mm × 54.0mm · Pure Neutral R=G=B
          </div>
        </div>

        {/* 2x Cards with corner crop marks */}
        {[0, 1].map((idx) => (
          <div key={idx} className="relative" style={{ width: "95.6mm", height: "64mm" }}>
            {/* Top-left crop */}
            <div className="absolute top-0 left-[5mm] w-[0.2mm] h-[3.5mm] bg-[#1A1918]" />
            <div className="absolute top-[5mm] left-0 w-[3.5mm] h-[0.2mm] bg-[#1A1918]" />
            {/* Top-right crop */}
            <div className="absolute top-0 right-[5mm] w-[0.2mm] h-[3.5mm] bg-[#1A1918]" />
            <div className="absolute top-[5mm] right-0 w-[3.5mm] h-[0.2mm] bg-[#1A1918]" />
            {/* Bottom-left crop */}
            <div className="absolute bottom-0 left-[5mm] w-[0.2mm] h-[3.5mm] bg-[#1A1918]" />
            <div className="absolute bottom-[5mm] left-0 w-[3.5mm] h-[0.2mm] bg-[#1A1918]" />
            {/* Bottom-right crop */}
            <div className="absolute bottom-0 right-[5mm] w-[0.2mm] h-[3.5mm] bg-[#1A1918]" />
            <div className="absolute bottom-[5mm] right-0 w-[3.5mm] h-[0.2mm] bg-[#1A1918]" />

            <div
              className="absolute"
              style={{
                left: "5mm",
                top: "5mm",
                width: "85.6mm",
                height: "54mm",
              }}
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          </div>
        ))}

        {/* 3-line Print Specification */}
        <div className="max-w-[140mm] text-[9.5px] leading-relaxed text-[#333333] border-t border-[#CCCCCC] pt-4 text-center space-y-1">
          <p>
            <strong>1.</strong> Print at <strong>100% scale</strong> (Actual Size — disable Fit to Page) on 300 GSM uncoated matte white cardstock.
          </p>
          <p>
            <strong>2.</strong> Enable <strong>Grayscale / Black-Ink-Only</strong> mode in your printer driver so zero color tint enters the 18% gray patch.
          </p>
          <p>
            <strong>3.</strong> Do <strong>NOT</strong> laminate glossy — matte surface prevents specular glare during camera white-balance calibration.
          </p>
        </div>
      </main>
    </div>
  );
}
