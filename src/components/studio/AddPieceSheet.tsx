"use client";

import React, { useMemo, useRef, useState } from "react";
import { Camera, ChevronDown, ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import {
  DEFAULT_STUDIO_ASSETS,
  ItemOwnership,
  NEUTRAL_SWATCHES,
  PrimaryGarmentTab,
  useStudioStore,
} from "@/store/useStudioStore";
import { GARMENT_TEMPLATES, GarmentTemplateDef } from "@/types/templates";
import { LiveTemplatePreview } from "./LiveTemplatePreview";
import { PhotoColorScannerSheet } from "./PhotoColorScannerSheet";
import { APP_NAME } from "@/config/app";
import { hexToHsv, hsvToHex } from "@/engine/colorScience";
import { getNearestColorName } from "@/core/color/colorNames";
import { useNestedBackHandler } from "@/hooks/useBackNavigation";

const CATEGORY_TABS: { id: PrimaryGarmentTab; label: string }[] = [
  { id: "outer", label: "Jackets" },
  { id: "mid", label: "Mid" },
  { id: "base", label: "Tops" },
  { id: "bottom", label: "Bottoms" },
  { id: "shoes", label: "Shoes" },
  { id: "tie", label: "Accessories" },
];

function templateThumbSrc(tpl?: GarmentTemplateDef): string | undefined {
  if (!tpl) return undefined;
  const key = tpl.solo ?? tpl.states.open?.front ?? tpl.states.closed?.front;
  return key ? DEFAULT_STUDIO_ASSETS[key] : undefined;
}

function subtitleFor(tpl?: GarmentTemplateDef): string {
  if (!tpl) return "";
  const f =
    tpl.formality >= 5
      ? "Formal Tailored"
      : tpl.formality === 4
      ? "Smart Casual"
      : tpl.formality === 3
      ? "Everyday"
      : "Casual";
  const t = tpl.textureType === "textured" ? "Textured" : "Plain";
  return `${f} · ${t}`;
}

interface AddPieceSheetProps {
  initialSlot?: PrimaryGarmentTab;
  initialTemplateId?: string;
  initialHex?: string;
  onNeedCalibrationCard?: () => void;
  onClose: () => void;
}

/**
 * Matte Obsidian Spotlight Carousel ("Add to Library")
 * - Deep matte #0F0F10 studio background, zero glossy buttons or light bleed
 * - Soft overhead spotlight strictly inside the center hero garment card
 * - Adjacent garments peek cleanly on left and right edges (swipeable!)
 * - Live WebGL2 color relighting on the hero garment directly from the swatch row
 */
export const AddPieceSheet: React.FC<AddPieceSheetProps> = ({
  initialSlot,
  initialTemplateId,
  initialHex,
  onNeedCalibrationCard,
  onClose,
}) => {
  const addLibraryItem = useStudioStore((s) => s.addLibraryItem);
  const activeOrganization = useStudioStore((s) => s.activeOrganization);
  const brandTitle =
    activeOrganization?.branding?.displayTitle ||
    activeOrganization?.name ||
    APP_NAME;

  const startingSlot: PrimaryGarmentTab =
    initialSlot ??
    (initialTemplateId
      ? (GARMENT_TEMPLATES.find((t) => t.id === initialTemplateId)
          ?.slot as PrimaryGarmentTab) ?? "outer"
      : "outer");

  const [category, setCategory] = useState<PrimaryGarmentTab>(startingSlot);
  const categoryItems = useMemo(
    () => GARMENT_TEMPLATES.filter((t) => t.slot === category),
    [category]
  );

  const initialIdx = useMemo(() => {
    if (!initialTemplateId) return 0;
    const found = categoryItems.findIndex((t) => t.id === initialTemplateId);
    return found >= 0 ? found : 0;
  }, [categoryItems, initialTemplateId]);

  const [index, setIndex] = useState<number>(initialIdx);
  const [hex, setHex] = useState<string>(initialHex ?? "#EAE2D3");
  const [status, setStatus] = useState<ItemOwnership>("owned");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [showCustomColor, setShowCustomColor] = useState(false);
  const [showScanner, setShowScanner] = useState(false);

  useNestedBackHandler(showCustomColor, () => setShowCustomColor(false));
  useNestedBackHandler(showScanner, () => setShowScanner(false));
  const [hsv, setHsv] = useState(() => hexToHsv(initialHex ?? "#EAE2D3"));

  const touchStartX = useRef<number | null>(null);
  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingSv = useRef(false);

  const safeIdx = Math.min(index, Math.max(0, categoryItems.length - 1));
  const activeTpl = categoryItems[safeIdx];
  const prevTpl = safeIdx > 0 ? categoryItems[safeIdx - 1] : undefined;
  const nextTpl =
    safeIdx < categoryItems.length - 1 ? categoryItems[safeIdx + 1] : undefined;

  const switchCategory = (nextCat: PrimaryGarmentTab) => {
    setCategory(nextCat);
    setIndex(0);
    setName("");
  };

  const stepCarousel = (delta: number) => {
    setIndex((prev) =>
      Math.max(0, Math.min(categoryItems.length - 1, prev + delta))
    );
    setName("");
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    touchStartX.current = e.clientX;
  };
  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const dx = e.clientX - touchStartX.current;
    touchStartX.current = null;
    if (dx < -40) stepCarousel(1);
    else if (dx > 40) stepCarousel(-1);
  };

  const pickSv = (clientX: number, clientY: number) => {
    const el = svBoxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const nextHsv = { h: hsv.h, s, v };
    setHsv(nextHsv);
    setHex(hsvToHex(nextHsv.h, nextHsv.s, nextHsv.v));
  };

  const handleAdd = () => {
    if (!activeTpl) return;
    const shade =
      NEUTRAL_SWATCHES.find((s) => s.hex.toLowerCase() === hex.toLowerCase())
        ?.name ?? getNearestColorName(hex);
    addLibraryItem({
      name: name.trim() || `${shade} ${activeTpl.label}`,
      slot: category,
      templateId: activeTpl.id,
      hex,
      status,
      notes: notes.trim() || undefined,
      price: price ? Number(price) : undefined,
    });
    onClose();
  };

  const counterStr = `${String(safeIdx + 1).padStart(2, "0")} / ${String(
    categoryItems.length
  ).padStart(2, "0")}`;

  return (
    <div className="fixed inset-0 z-50 bg-[#0F0F10] text-[#F2F1EE] flex flex-col overflow-hidden">
      {/* Top Minimal Matte Header */}
      <header className="relative flex flex-col items-center justify-center pt-4 pb-2 px-4 shrink-0">
        <span className="text-[13px] font-semibold tracking-[0.22em] uppercase text-[#F2F1EE]">
          {brandTitle}
        </span>
        <span className="text-[9px] tracking-[0.24em] uppercase text-white/40 mt-0.5">
          Add to Library
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 w-8 h-8 rounded-full bg-[#1C1C1E] border border-white/10 flex items-center justify-center text-white/70 hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* Matte Category Strip (zero glow, zero floating glossy bubbles) */}
      <div className="relative border-b border-white/[0.07] px-3 shrink-0">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-2xl mx-auto pr-4">
          {CATEGORY_TABS.map((tab) => {
            const count = GARMENT_TEMPLATES.filter(
              (t) => t.slot === tab.id
            ).length;
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchCategory(tab.id)}
                className={`relative shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium transition ${
                  active ? "text-white" : "text-white/45 hover:text-white/80"
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[10px] opacity-55">{count}</span>
                {active && (
                  <span className="absolute bottom-0 inset-x-2 h-[1.5px] bg-[#F2F1EE]" />
                )}
              </button>
            );
          })}
        </div>
        <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#0F0F10] to-transparent" />
      </div>

      {/* HERO SPOTLIGHT CAROUSEL (Garment is the ONLY thing that shines) */}
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden touch-pan-y select-none py-4 px-2"
      >
        {/* Left Peek Card */}
        <button
          type="button"
          onClick={() => prevTpl && stepCarousel(-1)}
          aria-label={prevTpl ? `Previous: ${prevTpl.label}` : "No previous"}
          className={`hidden sm:flex absolute left-4 lg:left-10 w-[180px] h-[64%] rounded-3xl bg-[#161617] border border-white/[0.06] flex-col items-center justify-between p-4 transition-opacity ${
            prevTpl ? "opacity-45 hover:opacity-70 cursor-pointer" : "opacity-0 pointer-events-none"
          }`}
        >
          <div className="flex-1 flex items-center justify-center w-full">
            {prevTpl && templateThumbSrc(prevTpl) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={templateThumbSrc(prevTpl)}
                alt={prevTpl.label}
                className="max-h-full max-w-full object-contain"
              />
            )}
          </div>
          <span className="text-[11px] font-medium text-white/75 truncate w-full text-center">
            {prevTpl?.label}
          </span>
        </button>

        {/* Mobile Edge Peek (Left) */}
        {prevTpl && (
          <div
            onClick={() => stepCarousel(-1)}
            className="sm:hidden absolute -left-16 w-[112px] h-[68%] rounded-2xl bg-[#161617] border border-white/[0.06] flex flex-col items-center justify-between py-4 opacity-45 cursor-pointer"
          >
            <div className="flex-1 flex items-center justify-center w-full px-1">
              {templateThumbSrc(prevTpl) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={templateThumbSrc(prevTpl)}
                  alt={prevTpl.label}
                  className="max-h-full max-w-full object-contain"
                />
              )}
            </div>
            <span className="text-[10px] text-white/60 truncate px-2">
              {prevTpl.label}
            </span>
          </div>
        )}

        {/* CENTER SPOTLIGHT HERO CARD (strictly contained soft overhead light) */}
        <div
          className="relative w-[76%] max-w-[330px] h-full max-h-[480px] rounded-3xl border border-white/[0.10] flex flex-col items-center justify-between px-4 pt-5 pb-4 overflow-hidden"
          style={{
            backgroundColor: "#171718",
            backgroundImage:
              "radial-gradient(ellipse 68% 48% at 50% 0%, rgba(255,252,246,0.16) 0%, rgba(255,252,246,0.04) 44%, transparent 78%)",
          }}
        >
          {/* Desktop Prev/Next subtle arrows */}
          {prevTpl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                stepCarousel(-1);
              }}
              aria-label="Previous garment"
              className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-[#0F0F10]/70 border border-white/10 items-center justify-center text-white/60 hover:text-white"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          {nextTpl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                stepCarousel(1);
              }}
              aria-label="Next garment"
              className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-[#0F0F10]/70 border border-white/10 items-center justify-center text-white/60 hover:text-white"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}

          {/* Live WebGL2 Garment Preview */}
          <div className="flex-1 min-h-0 w-full flex items-center justify-center">
            {activeTpl && (
              <LiveTemplatePreview
                slot={category}
                templateId={activeTpl.id}
                hex={hex}
                className="w-full h-full"
              />
            )}
          </div>

          {/* Pagination Dots + Counter + Title */}
          <div className="w-full flex flex-col items-center gap-1.5 pt-2 shrink-0 text-center">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                {categoryItems.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    onClick={() => setIndex(i)}
                    className={`rounded-full transition ${
                      i === safeIdx
                        ? "w-2 h-1.5 bg-[#F2F1EE]"
                        : "w-1.5 h-1.5 bg-white/25 hover:bg-white/45"
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono text-[10px] text-white/45">
                {counterStr}
              </span>
            </div>

            <div className="text-[15px] font-semibold tracking-[0.06em] uppercase text-[#F2F1EE]">
              {activeTpl?.label}
            </div>
            <div className="text-[11px] text-white/45">
              {subtitleFor(activeTpl)}
            </div>
          </div>
        </div>

        {/* Mobile Edge Peek (Right) */}
        {nextTpl && (
          <div
            onClick={() => stepCarousel(1)}
            className="sm:hidden absolute -right-16 w-[112px] h-[68%] rounded-2xl bg-[#161617] border border-white/[0.06] flex flex-col items-center justify-between py-4 opacity-45 cursor-pointer"
          >
            <div className="flex-1 flex items-center justify-center w-full px-1">
              {templateThumbSrc(nextTpl) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={templateThumbSrc(nextTpl)}
                  alt={nextTpl.label}
                  className="max-h-full max-w-full object-contain"
                />
              )}
            </div>
            <span className="text-[10px] text-white/60 truncate px-2">
              {nextTpl.label}
            </span>
          </div>
        )}

        {/* Right Peek Card */}
        <button
          type="button"
          onClick={() => nextTpl && stepCarousel(1)}
          aria-label={nextTpl ? `Next: ${nextTpl.label}` : "No next"}
          className={`hidden sm:flex absolute right-4 lg:right-10 w-[180px] h-[64%] rounded-3xl bg-[#161617] border border-white/[0.06] flex-col items-center justify-between p-4 transition-opacity ${
            nextTpl ? "opacity-45 hover:opacity-70 cursor-pointer" : "opacity-0 pointer-events-none"
          }`}
        >
          <div className="flex-1 flex items-center justify-center w-full">
            {nextTpl && templateThumbSrc(nextTpl) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={templateThumbSrc(nextTpl)}
                alt={nextTpl.label}
                className="max-h-full max-w-full object-contain"
              />
            )}
          </div>
          <span className="text-[11px] font-medium text-white/75 truncate w-full text-center">
            {nextTpl?.label}
          </span>
        </button>
      </div>

      {/* BOTTOM MATTE CONTROLS (ZERO gloss, ZERO light bleed) */}
      <div className="shrink-0 w-full max-w-md mx-auto px-4 pb-[max(18px,env(safe-area-inset-bottom))] pt-1 space-y-3">
        {/* Swatch Row */}
        <div className="relative">
          <div className="overflow-x-auto no-scrollbar py-1 pr-4">
            <div className="flex items-center gap-1.5 sm:gap-2 w-max mx-auto px-1">
            {NEUTRAL_SWATCHES.map((s) => {
              const active = hex.toLowerCase() === s.hex.toLowerCase();
              return (
                <button
                  key={s.hex}
                  type="button"
                  title={s.name}
                  aria-label={s.name}
                  onClick={() => {
                    setHex(s.hex.toUpperCase());
                    setHsv(hexToHsv(s.hex));
                  }}
                  className={`shrink-0 w-[22px] h-[22px] sm:w-6 sm:h-6 rounded-full border transition ${
                    active
                      ? "border-[#F2F1EE] ring-2 ring-white/25 scale-110"
                      : "border-white/20 hover:border-white/50"
                  }`}
                  style={{ backgroundColor: s.hex }}
                />
              );
            })}
            <button
              type="button"
              onClick={() => setShowCustomColor((v) => !v)}
              className="shrink-0 px-2 py-1 rounded-full bg-[#1B1B1D] border border-white/12 text-[10px] font-medium text-white/70 hover:text-white"
            >
              {showCustomColor ? "Hide" : "Hex"}
            </button>
            <button
              type="button"
              onClick={() => setShowScanner(true)}
              aria-label="Scan from Photo"
              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#1B1B1D] border border-white/18 text-[10px] font-medium text-[#F2F1EE] hover:bg-[#242427]"
            >
              <Camera className="w-3 h-3" />
              Scan
            </button>
          </div>
          </div>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#0F0F10] to-transparent" />
        </div>

        {/* Expandable 16.7M Color Picker (matte) */}
        {showCustomColor && (
          <div className="space-y-2 p-3 rounded-2xl bg-[#161617] border border-white/[0.08]">
            <div
              ref={svBoxRef}
              onPointerDown={(e) => {
                draggingSv.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                pickSv(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (draggingSv.current) pickSv(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                draggingSv.current = false;
              }}
              className="relative w-full h-24 rounded-xl overflow-hidden border border-white/10 cursor-crosshair touch-none"
              style={{
                backgroundColor: hsvToHex(hsv.h, 1, 1),
                backgroundImage:
                  "linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)",
              }}
            >
              <div
                className="pointer-events-none absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
                style={{
                  left: `${hsv.s * 100}%`,
                  top: `${(1 - hsv.v) * 100}%`,
                  backgroundColor: hex,
                }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={359}
              value={Math.round(hsv.h)}
              onChange={(e) => {
                const h = Number(e.target.value);
                setHsv((prev) => {
                  const next = { ...prev, h };
                  setHex(hsvToHex(next.h, next.s, next.v));
                  return next;
                });
              }}
              className="w-full h-2 rounded-full appearance-none cursor-pointer"
              style={{
                background:
                  "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
              }}
            />
          </div>
        )}

        {/* Collapsible Optional Details (Owned/Wishlist, Name, Price, Notes) */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            className="w-full flex items-center justify-center gap-1 text-[10px] tracking-[0.12em] uppercase text-white/45 hover:text-white/80"
          >
            <span>{status === "owned" ? "Owned" : "Wishlist"} · Details</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${
                showDetails ? "rotate-180" : ""
              }`}
            />
          </button>

          {showDetails && (
            <div className="p-3 rounded-2xl bg-[#161617] border border-white/[0.08] space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                {(["owned", "wishlist"] as ItemOwnership[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`py-1.5 rounded-lg text-[11px] font-medium capitalize border transition ${
                      status === st
                        ? "bg-[#F2F1EE] text-[#111111] border-[#F2F1EE]"
                        : "bg-transparent text-white/55 border-white/10"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name (optional)"
                  className="col-span-2 rounded-lg bg-[#0F0F10] border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-white/30 outline-none"
                />
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="₹ Price"
                  className="rounded-lg bg-[#0F0F10] border border-white/10 px-2.5 py-1.5 text-xs font-mono text-white placeholder:text-white/30 outline-none"
                />
              </div>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="w-full rounded-lg bg-[#0F0F10] border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-white/30 outline-none"
              />
            </div>
          )}
        </div>

        {/* Crisp Matte Primary CTA (zero gloss, zero glow) */}
        <button
          type="button"
          onClick={handleAdd}
          className="w-full h-11 rounded-full bg-[#F2F1EE] text-[#111111] text-xs font-semibold tracking-wide inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Add to Library
        </button>

        <div className="text-center text-[10px] text-white/35">
          Swipe left/right to browse {CATEGORY_TABS.find((t) => t.id === category)?.label}
        </div>
      </div>

      {showScanner && (
        <PhotoColorScannerSheet
          previewSlot={category}
          previewTemplateId={activeTpl?.id ?? "tshirt_default"}
          onApplyHex={(nextHex) => {
            setHex(nextHex.toUpperCase());
            setHsv(hexToHsv(nextHex));
            setShowScanner(false);
          }}
          onNeedCalibrationCard={
            onNeedCalibrationCard
              ? () => {
                  setShowScanner(false);
                  onNeedCalibrationCard();
                }
              : undefined
          }
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};
