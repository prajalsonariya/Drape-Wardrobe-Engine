"use client";

import React, { useMemo, useRef, useState } from "react";
import { Camera, Download, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useWardrobeStore } from "@/store/useWardrobeStore";
import { ClosetCategory, ColorSeasonConfig, FabricId } from "@/types/studio";
import { SEASON_PRESETS } from "@/config/seasonPresets";
import { runDeliberateBuyTest } from "@/engine/seasonEngine";
import { rgbToHex } from "@/engine/colorScience";
import { ColorPicker2D } from "./ColorPicker2D";
import { PhotoColorScannerSheet } from "@/components/studio/PhotoColorScannerSheet";

const CATEGORIES: { id: ClosetCategory; label: string }[] = [
  { id: "outer", label: "Outer" },
  { id: "tops", label: "Tops" },
  { id: "bottoms", label: "Bottoms" },
  { id: "shoes", label: "Shoes" },
];

const TONE_DOT = {
  emerald: "bg-emerald-400",
  sky: "bg-sky-400",
  rose: "bg-rose-400",
};

export const BuyCheckView: React.FC<{ onToast: (msg: string) => void }> = ({
  onToast,
}) => {
  const items = useWardrobeStore((s) => s.items);
  const seasonConfig = useWardrobeStore((s) => s.seasonConfig);
  const setSeasonConfig = useWardrobeStore((s) => s.setSeasonConfig);
  const resetSeasonConfig = useWardrobeStore((s) => s.resetSeasonConfig);

  const [category, setCategory] = useState<ClosetCategory>("outer");
  const [fabricId] = useState<FabricId>("heavy-cotton");
  const [colorHex, setColorHex] = useState("#263C2E");
  const [showRulebook, setShowRulebook] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [jsonText, setJsonText] = useState(() =>
    JSON.stringify(seasonConfig, null, 2)
  );
  const [jsonError, setJsonError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const result = useMemo(
    () =>
      runDeliberateBuyTest(
        { name: `Candidate ${category}`, category, colorHex, fabricId },
        items,
        seasonConfig
      ),
    [category, colorHex, fabricId, items, seasonConfig]
  );

  // Extract dominant center color from uploaded store photo on Canvas
  const handleStorePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const size = 64;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const sx = img.width * 0.3;
        const sy = img.height * 0.3;
        ctx.drawImage(
          img,
          sx,
          sy,
          img.width * 0.4,
          img.height * 0.4,
          0,
          0,
          size,
          size
        );
        const data = ctx.getImageData(0, 0, size, size).data;
        let r = 0,
          g = 0,
          b = 0;
        const count = size * size;
        for (let i = 0; i < data.length; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
        }
        setColorHex(rgbToHex({ r: r / count, g: g / count, b: b / count }).toUpperCase());
        onToast("COLOR SAMPLED");
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
    e.target.value = "";
  };

  const handleApplyJson = () => {
    try {
      const parsed = JSON.parse(jsonText) as ColorSeasonConfig;
      if (!parsed.season || !Array.isArray(parsed.bestShades)) {
        setJsonError("Invalid schema");
        return;
      }
      setSeasonConfig(parsed);
      setJsonError(null);
      setShowRulebook(false);
      onToast("PROFILE UPDATED");
    } catch {
      setJsonError("Invalid JSON");
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(seasonConfig, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${seasonConfig.id || "season"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 pb-28">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-white tracking-tight">
          Buy Check
        </h1>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1a1a1a] border border-white/10 text-[10px] font-bold uppercase tracking-widest text-[#e6e6e6]"
        >
          <Camera className="w-3.5 h-3.5" />
          Store Photo
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleStorePhoto}
          className="hidden"
        />
      </div>

      {/* Category Pills */}
      <div className="grid grid-cols-4 bg-[#0e0e0e] p-1 rounded-xl border border-white/[0.08]">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition ${
              category === c.id ? "bg-white text-black" : "text-[#8c8c8c]"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Verdict Summary Card */}
      <div className="rounded-2xl bg-[#1a1a1a] border border-white/[0.08] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="font-mono text-3xl font-bold text-white">
              {result.score}
            </span>
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0e0e0e] border border-white/10">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${TONE_DOT[result.tone]}`}
                />
                <span className="text-[10px] font-bold uppercase tracking-widest text-white">
                  {result.verdict}
                </span>
              </div>
              <div className="text-[10px] text-[#8c8c8c]">
                {seasonConfig.season} · {result.seasonResult.status}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="font-mono text-xl font-bold text-white">
              +{result.unlockedCount}
            </div>
            <div className="text-[9px] font-bold uppercase tracking-widest text-[#8c8c8c]">
              New Outfits
            </div>
          </div>
        </div>

        {result.flags.length > 0 && (
          <div className="space-y-1.5">
            {result.flags.map((f, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0e0e0e] border border-white/10 text-[11px] font-bold text-[#e6e6e6]"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                <span>{f}</span>
              </div>
            ))}
          </div>
        )}

        {result.topPairings.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
              Unlocked Pairings
            </div>
            {result.topPairings.map((p, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0e0e0e] border border-white/[0.06]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex -space-x-1">
                    {p.colors.map((c, i) => (
                      <span
                        key={i}
                        className="w-3.5 h-3.5 rounded-full border border-[#1a1a1a]"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-[#e6e6e6] truncate">
                    {p.label}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-bold text-white">
                  {p.score}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2D Color Picker */}
      <div className="rounded-2xl bg-[#1a1a1a] border border-white/[0.08] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
            Candidate Shade
          </span>
          <button
            type="button"
            onClick={() => setShowScanner(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0e0e0e] border border-white/15 text-[10px] font-bold uppercase tracking-wider text-white"
          >
            <Camera className="w-3 h-3" />
            Scan from Photo
          </button>
        </div>
        <ColorPicker2D
          value={colorHex}
          onChange={setColorHex}
          seasonConfig={seasonConfig}
        />
      </div>

      {showScanner && (
        <PhotoColorScannerSheet
          previewSlot={
            category === "outer"
              ? "outer"
              : category === "tops"
              ? "base"
              : category === "bottoms"
              ? "bottom"
              : "shoes"
          }
          previewTemplateId={
            category === "outer"
              ? "overshirt_default"
              : category === "tops"
              ? "tshirt_default"
              : category === "bottoms"
              ? "chinos_default"
              : "minimal_sneakers"
          }
          onApplyHex={(nextHex) => {
            setColorHex(nextHex);
            setShowScanner(false);
            onToast("COLOR CALIBRATED");
          }}
          onClose={() => setShowScanner(false)}
        />
      )}

      {/* Tucked Consultant Rulebook Link */}
      <div className="pt-2 flex justify-center">
        <button
          type="button"
          onClick={() => {
            setJsonText(JSON.stringify(seasonConfig, null, 2));
            setShowRulebook(true);
          }}
          className="inline-flex items-center gap-1.5 text-[11px] text-[#8c8c8c] hover:text-white transition"
        >
          <SlidersHorizontal className="w-3 h-3" />
          Color Profile &amp; Rulebook ({seasonConfig.season})
        </button>
      </div>

      {/* Consultant Color Profile & Rulebook Modal */}
      {showRulebook && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-[#1a1a1a] border border-white/10 p-5 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-widest text-white">
                Color Profile &amp; Rulebook
              </h3>
              <button
                type="button"
                onClick={() => setShowRulebook(false)}
                className="p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Switchable Consultant Presets */}
            <div className="grid grid-cols-3 gap-1.5">
              {SEASON_PRESETS.map((preset) => {
                const active = seasonConfig.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSeasonConfig(preset);
                      setJsonText(JSON.stringify(preset, null, 2));
                      onToast(preset.season.toUpperCase());
                    }}
                    className={`py-2 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition ${
                      active
                        ? "bg-white text-black border-white"
                        : "bg-[#0e0e0e] text-[#8c8c8c] border-white/10"
                    }`}
                  >
                    {preset.season}
                  </button>
                );
              })}
            </div>

            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={10}
              className="w-full rounded-lg bg-[#0e0e0e] border border-white/10 p-3 font-mono text-[11px] text-[#e6e6e6] outline-none"
            />
            {jsonError && (
              <div className="text-[10px] font-bold uppercase tracking-widest text-rose-400">
                {jsonError}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleApplyJson}
                className="flex-1 py-2.5 rounded-lg bg-white text-black text-xs font-bold uppercase tracking-widest"
              >
                Apply JSON
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="p-2.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#e6e6e6]"
                title="Export JSON"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  resetSeasonConfig();
                  setShowRulebook(false);
                }}
                className="p-2.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#e6e6e6]"
                title="Reset"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
