"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, RotateCcw, Smartphone, Upload, X } from "lucide-react";
import { PrimaryGarmentTab } from "@/types/templates";
import { applyColorMicroNudge, applyScreenMatchAdjust } from "@/core/color/colorSpace";
import {
  DecodedGarmentColor,
  ILLUMINANT_PRESET_META,
  LightingPresetId,
  ReferenceType,
  decodeGarmentColor,
} from "@/core/color/whiteBalanceDecoder";
import { LiveTemplatePreview } from "./LiveTemplatePreview";

interface LoupePos {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

interface PhotoColorScannerSheetProps {
  /** Optional 2.5D preview target (defaults to plain tee in Buy Check) */
  previewSlot?: PrimaryGarmentTab;
  previewTemplateId?: string;
  initialHex?: string;
  startInScreenMatch?: boolean;
  onApplyHex: (hex: string) => void;
  onNeedCalibrationCard?: () => void;
  onClose: () => void;
}

const PRESET_IDS: LightingPresetId[] = [
  "daylight_6500k",
  "store_led_4200k",
  "warm_indoor_3000k",
  "shade_7500k",
];

/**
 * Client-Side White-Balanced Photo-to-Color Decoder UI
 * Zero AI, zero network calls — pure TypeScript + HTML5 Canvas.
 */
export const PhotoColorScannerSheet: React.FC<PhotoColorScannerSheetProps> = ({
  previewSlot = "base",
  previewTemplateId = "tshirt_default",
  initialHex,
  startInScreenMatch = false,
  onApplyHex,
  onNeedCalibrationCard,
  onClose,
}) => {
  const [mode, setMode] = useState<"reference" | "preset">("reference");
  const [referenceType, setReferenceType] = useState<ReferenceType>("white_paper");
  const [lightingPreset, setLightingPreset] =
    useState<LightingPresetId>("daylight_6500k");

  // Full-screen "Phone-on-Cloth" match state
  const [screenMatchOpen, setScreenMatchOpen] = useState(startInScreenMatch);
  const [screenMatchBaseHex, setScreenMatchBaseHex] = useState(
    initialHex?.toUpperCase() ?? "#767676"
  );
  const [screenAdj, setScreenAdj] = useState({
    lightness: 0,
    warmth: 0,
    saturation: 0,
  });
  const [showScreenDock, setShowScreenDock] = useState(true);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageData, setImageData] = useState<ImageData | null>(null);
  const [imgAspect, setImgAspect] = useState(4 / 3);

  const [refPos, setRefPos] = useState<LoupePos>({ x: 0.3, y: 0.5 });
  const [garmentPos, setGarmentPos] = useState<LoupePos>({ x: 0.7, y: 0.5 });
  const [dragging, setDragging] = useState<"ref" | "garment" | null>(null);
  const [zoom, setZoom] = useState(1);

  const [nudge, setNudge] = useState({ warmth: 0, lightness: 0, depth: 0 });
  const [showNudge, setShowNudge] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Clean up object URL on unmount/replace
  useEffect(() => {
    return () => {
      if (imageUrl && imageUrl.startsWith("blob:")) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [imageUrl]);

  const handleFile = (file?: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      // Downsample cleanly to max 640px for fast, smooth mobile loupe sampling
      const maxDim = 640;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(32, Math.round(img.width * scale));
      const h = Math.max(32, Math.round(img.height * scale));
      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const ctx = off.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      setImageData(ctx.getImageData(0, 0, w, h));
      setImgAspect(w / h);
      setImageUrl(url);
      setZoom(1);
      setNudge({ warmth: 0, lightness: 0, depth: 0 });
    };
    img.src = url;
  };

  // Paint loaded ImageData onto the visible interactive canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageData) return;
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    const ctx = canvas.getContext("2d");
    ctx?.putImageData(imageData, 0, 0);
  }, [imageData]);

  const decoded: DecodedGarmentColor | null = useMemo(() => {
    if (!imageData) return null;
    const radius = Math.max(5, Math.round(Math.min(imageData.width, imageData.height) * 0.032));
    return decodeGarmentColor(imageData, {
      mode,
      referenceType,
      referencePoint: { x: refPos.x, y: refPos.y, radius },
      garmentPoint: { x: garmentPos.x, y: garmentPos.y, radius },
      lightingPreset,
      isNormalized: true,
    });
  }, [imageData, mode, referenceType, refPos, garmentPos, lightingPreset]);

  const finalHex = useMemo(() => {
    if (!decoded) return initialHex?.toUpperCase() ?? "#767676";
    if (nudge.warmth === 0 && nudge.lightness === 0 && nudge.depth === 0) {
      return decoded.hex;
    }
    return applyColorMicroNudge(decoded.hex, nudge);
  }, [decoded, nudge, initialHex]);

  const screenMatchedHex = useMemo(() => {
    if (
      screenAdj.lightness === 0 &&
      screenAdj.warmth === 0 &&
      screenAdj.saturation === 0
    ) {
      return screenMatchBaseHex;
    }
    return applyScreenMatchAdjust(screenMatchBaseHex, screenAdj);
  }, [screenMatchBaseHex, screenAdj]);

  const openScreenMatchWith = (baseHex: string) => {
    setScreenMatchBaseHex(baseHex.toUpperCase());
    setScreenAdj({ lightness: 0, warmth: 0, saturation: 0 });
    setShowScreenDock(true);
    setScreenMatchOpen(true);
  };

  const updatePointerPos = (clientX: number, clientY: number) => {
    if (!dragging || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.max(0.02, Math.min(0.98, (clientX - rect.left) / rect.width));
    const y = Math.max(0.02, Math.min(0.98, (clientY - rect.top) / rect.height));
    if (dragging === "ref") setRefPos({ x, y });
    else setGarmentPos({ x, y });
  };

  const clippingStatus = decoded?.clippingWarning ?? null;
  const badgeIsWarning = clippingStatus !== null;

  if (screenMatchOpen) {
    return (
      <div
        className="fixed inset-0 z-[80] flex flex-col justify-end select-none touch-none"
        style={{ backgroundColor: screenMatchedHex }}
        onClick={() => setShowScreenDock((v) => !v)}
      >
        {/* Subtle tap hint when dock is hidden */}
        {!showScreenDock && (
          <div className="fixed bottom-[max(20px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/55 text-white/90 text-[10px] font-medium backdrop-blur-xs pointer-events-none">
            Tap anywhere for controls
          </div>
        )}

        {/* Minimal Floating Matte Dock */}
        {showScreenDock && (
          <div
            className="mx-3 mb-[max(16px,env(safe-area-inset-bottom))] max-w-md sm:mx-auto w-[calc(100%-24px)] rounded-2xl bg-[#111111]/88 text-[#F2F1EE] border border-white/12 p-4 backdrop-blur-sm space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                  Phone-on-Cloth Match
                </div>
                <div className="text-[10px] text-white/55">
                  Lay screen on fabric · Tap color to hide dock
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold">
                  {screenMatchedHex}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setScreenAdj({ lightness: 0, warmth: 0, saturation: 0 })
                  }
                  aria-label="Reset shade adjustments"
                  className="p-1.5 rounded-full bg-white/10 text-white/75 hover:text-white"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {(
                [
                  { key: "lightness", label: "Lightness", min: -0.35, max: 0.35 },
                  { key: "warmth", label: "Warmth", min: -0.25, max: 0.25 },
                  { key: "saturation", label: "Depth / Sat", min: -0.3, max: 0.3 },
                ] as const
              ).map(({ key, label, min, max }) => (
                <label key={key} className="flex items-center gap-2 text-[11px]">
                  <span className="w-20 text-white/70">{label}</span>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={0.01}
                    value={screenAdj[key]}
                    onChange={(e) =>
                      setScreenAdj((prev) => ({
                        ...prev,
                        [key]: Number(e.target.value),
                      }))
                    }
                    className="flex-1 accent-[#F2F1EE]"
                  />
                  <span className="w-10 text-right font-mono text-[10px] text-white/65">
                    {screenAdj[key] >= 0 ? "+" : ""}
                    {Math.round(screenAdj[key] * 100)}%
                  </span>
                </label>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  if (startInScreenMatch && !imageUrl) {
                    onClose();
                  } else {
                    setScreenMatchOpen(false);
                  }
                }}
                className="px-4 py-2.5 rounded-full border border-white/18 text-[11px] font-medium text-white/80"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => onApplyHex(screenMatchedHex)}
                className="flex-1 py-2.5 rounded-full bg-[#F2F1EE] text-[#111111] text-xs font-semibold"
              >
                Save Exact Shade ({screenMatchedHex})
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[70] bg-[#0F0F10] text-[#F2F1EE] flex flex-col overflow-hidden">
      {/* Matte Header */}
      <header className="shrink-0 h-13 px-4 flex items-center justify-between border-b border-white/[0.08]">
        <div>
          <div className="text-[11px] font-semibold tracking-[0.2em] uppercase">
            Scan From Photo
          </div>
          <div className="text-[9px] tracking-[0.16em] uppercase text-white/45">
            Client-Side White Balance
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scanner"
          className="w-8 h-8 rounded-full bg-[#1B1B1D] border border-white/10 flex items-center justify-center text-white/70 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* Mode Toggle */}
      <div className="shrink-0 px-4 pt-3 pb-2 space-y-2 max-w-lg mx-auto w-full">
        <div className="grid grid-cols-2 p-0.5 rounded-full bg-[#171718] border border-white/10">
          <button
            type="button"
            onClick={() => setMode("reference")}
            className={`py-1.5 rounded-full text-[11px] font-medium transition ${
              mode === "reference"
                ? "bg-[#F2F1EE] text-[#111111]"
                : "text-white/55 hover:text-white"
            }`}
          >
            White Paper / Gray Card
          </button>
          <button
            type="button"
            onClick={() => setMode("preset")}
            className={`py-1.5 rounded-full text-[11px] font-medium transition ${
              mode === "preset"
                ? "bg-[#F2F1EE] text-[#111111]"
                : "text-white/55 hover:text-white"
            }`}
          >
            Quick Light Preset
          </button>
        </div>

        {mode === "reference" ? (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setReferenceType("gray_card")}
                className={`px-2.5 py-1 rounded-full border transition ${
                  referenceType === "gray_card"
                    ? "border-[#F2F1EE] text-[#F2F1EE] bg-white/[0.06]"
                    : "border-white/12 text-white/50"
                }`}
              >
                18% Gray Card
              </button>
              <button
                type="button"
                onClick={() => setReferenceType("white_paper")}
                className={`px-2.5 py-1 rounded-full border transition ${
                  referenceType === "white_paper"
                    ? "border-[#F2F1EE] text-[#F2F1EE] bg-white/[0.06]"
                    : "border-white/12 text-white/50"
                }`}
              >
                White Paper
              </button>
            </div>
            {onNeedCalibrationCard && (
              <button
                type="button"
                onClick={onNeedCalibrationCard}
                className="text-[10px] text-white/55 underline underline-offset-2 hover:text-white"
              >
                Need a calibration card?
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {PRESET_IDS.map((id) => {
              const meta = ILLUMINANT_PRESET_META[id];
              const active = lightingPreset === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLightingPreset(id)}
                  className={`shrink-0 px-2.5 py-1 rounded-full border text-[10px] font-medium transition ${
                    active
                      ? "bg-[#F2F1EE] text-[#111111] border-[#F2F1EE]"
                      : "bg-[#171718] text-white/60 border-white/12"
                  }`}
                >
                  {meta.label} · {meta.kelvin}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Interactive Loupe Canvas */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-4 py-2 overflow-hidden">
        {!imageUrl ? (
          <div className="w-full max-w-sm rounded-3xl bg-[#161617] border border-white/10 p-6 text-center space-y-4">
            <div className="space-y-1">
              <div className="text-sm font-medium">
                {mode === "reference"
                  ? "Capture garment beside neutral card"
                  : "Capture garment in even light"}
              </div>
              <p className="text-[11px] text-white/45">
                Processed 100% locally in your browser. Zero images leave your device.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#F2F1EE] text-[#111111] text-xs font-semibold"
              >
                <Camera className="w-3.5 h-3.5" />
                Take Photo
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#1E1E20] border border-white/15 text-[#F2F1EE] text-xs font-medium"
              >
                <Upload className="w-3.5 h-3.5" />
                Gallery
              </button>
            </div>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        ) : (
          <div className="w-full max-w-lg flex flex-col items-center gap-2 h-full min-h-0 justify-center">
            {/* Clipping / Status Row */}
            <div className="w-full flex items-center justify-between text-[10px]">
              {mode === "reference" && decoded ? (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                    badgeIsWarning
                      ? "bg-[#3A2F1C] border-[#B69049]/50 text-[#F2DEC0]"
                      : "bg-[#192820] border-[#4A8B63]/50 text-[#BFE5CD]"
                  }`}
                >
                  {badgeIsWarning ? (
                    <AlertTriangle className="w-3 h-3" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" />
                  )}
                  {clippingStatus === "REFERENCE_CLIPPED"
                    ? "Glare detected — move Neutral ring off bright highlight"
                    : clippingStatus === "REFERENCE_TOO_DARK"
                    ? "Too dark — move Neutral ring to lit area"
                    : `Calibrated · ${Math.round(decoded.confidence * 100)}% conf`}
                </span>
              ) : (
                <span className="text-white/50">
                  Preset: {ILLUMINANT_PRESET_META[lightingPreset].label}
                </span>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => (z > 1 ? 1 : 1.75))}
                  className="px-2 py-0.5 rounded-full bg-[#1B1B1D] border border-white/12 text-white/70"
                >
                  {zoom > 1 ? "1×" : "1.75×"}
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="px-2 py-0.5 rounded-full bg-[#1B1B1D] border border-white/12 text-white/70"
                >
                  Replace
                </button>
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>

            {/* Draggable Loupe Stage */}
            <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden rounded-2xl bg-[#141415] border border-white/10">
              <div
                ref={stageRef}
                onPointerMove={(e) => updatePointerPos(e.clientX, e.clientY)}
                onPointerUp={() => setDragging(null)}
                onPointerCancel={() => setDragging(null)}
                className="relative max-w-full max-h-full touch-none select-none"
                style={{
                  aspectRatio: String(imgAspect),
                  height: "100%",
                  transform: `scale(${zoom})`,
                  transformOrigin: "center center",
                }}
              >
                <canvas
                  ref={canvasRef}
                  className="w-full h-full object-contain rounded-xl block"
                />

                {/* Ring 1: Neutral Reference */}
                {mode === "reference" && (
                  <button
                    type="button"
                    aria-label="Place on white paper or gray card"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      setDragging("ref");
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full border-2 flex items-center justify-center cursor-grab active:cursor-grabbing ${
                      badgeIsWarning
                        ? "border-[#E3B86A]"
                        : "border-[#F2F1EE]"
                    }`}
                    style={{
                      left: `${refPos.x * 100}%`,
                      top: `${refPos.y * 100}%`,
                      backgroundColor: "rgba(0,0,0,0.18)",
                    }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    <span className="absolute -bottom-4 whitespace-nowrap px-1.5 py-0.5 rounded bg-[#0F0F10]/85 text-[8px] font-semibold uppercase tracking-wider text-white/90">
                      Neutral
                    </span>
                  </button>
                )}

                {/* Ring 2: Garment Fabric */}
                <button
                  type="button"
                  aria-label="Place on flat garment fabric"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    setDragging("garment");
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full border-2 border-[#76E0A3] flex items-center justify-center cursor-grab active:cursor-grabbing"
                  style={{
                    left: `${garmentPos.x * 100}%`,
                    top: `${garmentPos.y * 100}%`,
                    backgroundColor: decoded?.rawPatchHex ?? "transparent",
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#111111] border border-white" />
                  <span className="absolute -bottom-4 whitespace-nowrap px-1.5 py-0.5 rounded bg-[#0F0F10]/85 text-[8px] font-semibold uppercase tracking-wider text-[#BFE5CD]">
                    Fabric
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live 2.5D Eye-Match Strip + Micro-Nudge + Apply */}
      {decoded && (
        <div className="shrink-0 w-full max-w-lg mx-auto px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] border-t border-white/[0.08] space-y-2.5">
          <div className="flex items-center gap-3 p-2 rounded-2xl bg-[#161617] border border-white/[0.08]">
            {/* Live 2.5D Garment Preview */}
            <div className="w-14 h-16 shrink-0 rounded-xl bg-[#1D1D1F] overflow-hidden flex items-center justify-center">
              <LiveTemplatePreview
                slot={previewSlot}
                templateId={previewTemplateId}
                hex={finalHex}
                className="w-full h-full"
              />
            </div>

            {/* Raw vs Calibrated Swatch Readout */}
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <div
                  className="w-6 h-6 rounded-full border border-white/20 shrink-0"
                  style={{ backgroundColor: decoded.rawPatchHex }}
                  title="Raw sampled patch"
                />
                <span className="text-[10px] text-white/40">→</span>
                <div
                  className="w-6 h-6 rounded-full border border-[#F2F1EE] shrink-0"
                  style={{ backgroundColor: finalHex }}
                  title="Calibrated shade"
                />
                <span className="font-mono text-xs font-semibold tracking-wide">
                  {finalHex}
                </span>
              </div>
              <div className="text-[10px] text-white/45 font-mono truncate">
                OKLCH {(decoded.oklch.L * 100).toFixed(0)}% · {decoded.oklch.C.toFixed(2)} ·{" "}
                {Math.round(decoded.oklch.H)}°
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowNudge((v) => !v)}
              className="shrink-0 px-2.5 py-1.5 rounded-full bg-[#202022] border border-white/12 text-[10px] font-medium text-white/75"
            >
              {showNudge ? "Hide" : "Tune"}
            </button>
          </div>

          {/* 3 Optional Micro-Nudge Sliders (±10%) */}
          {showNudge && (
            <div className="p-3 rounded-2xl bg-[#161617] border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between text-[10px] text-white/50">
                <span>Fine-tune by eye (±10%)</span>
                <button
                  type="button"
                  onClick={() => setNudge({ warmth: 0, lightness: 0, depth: 0 })}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
              {(
                [
                  { key: "warmth", label: "Warmth" },
                  { key: "lightness", label: "Lightness" },
                  { key: "depth", label: "Depth" },
                ] as const
              ).map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2 text-[10px]">
                  <span className="w-16 text-white/55">{label}</span>
                  <input
                    type="range"
                    min={-0.1}
                    max={0.1}
                    step={0.01}
                    value={nudge[key]}
                    onChange={(e) =>
                      setNudge((n) => ({ ...n, [key]: Number(e.target.value) }))
                    }
                    className="flex-1 accent-[#F2F1EE]"
                  />
                  <span className="w-9 text-right font-mono text-white/60">
                    {nudge[key] >= 0 ? "+" : ""}
                    {Math.round(nudge[key] * 100)}%
                  </span>
                </label>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openScreenMatchWith(finalHex)}
              className="py-3 rounded-full bg-[#1C1C1E] border border-white/18 text-[#F2F1EE] text-xs font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Screen Match
            </button>
            <button
              type="button"
              onClick={() => onApplyHex(finalHex)}
              className="py-3 rounded-full bg-[#F2F1EE] text-[#111111] text-xs font-semibold tracking-wide active:scale-[0.99] transition"
            >
              Use Shade ({finalHex})
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
