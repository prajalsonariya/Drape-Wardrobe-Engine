"use client";

import React, { useMemo, useState } from "react";
import { Camera, X } from "lucide-react";
import { GARMENT_TEMPLATES, PrimaryGarmentTab } from "@/types/templates";
import { evaluateCandidatePurchase } from "@/core/styling/outfitEngine";
import { GarmentItem } from "@/core/domain/schemas";
import { NEUTRAL_SWATCHES, useStudioStore } from "@/store/useStudioStore";
import { LiveTemplatePreview } from "./LiveTemplatePreview";
import { PhotoColorScannerSheet } from "./PhotoColorScannerSheet";

interface BuyCheckSheetProps {
  onClose: () => void;
  onNeedCalibrationCard?: () => void;
}

const SLOTS: { id: PrimaryGarmentTab; label: string }[] = [
  { id: "outer", label: "Jacket" },
  { id: "base", label: "Top" },
  { id: "bottom", label: "Bottom" },
  { id: "shoes", label: "Shoes" },
];

export const BuyCheckSheet: React.FC<BuyCheckSheetProps> = ({
  onClose,
  onNeedCalibrationCard,
}) => {
  const library = useStudioStore((s) => s.library);
  const colorProfile = useStudioStore((s) => s.colorProfile);
  const wearLogs = useStudioStore((s) => s.wearLogs);
  const vetoedSignatures = useStudioStore((s) => s.vetoedSignatures);
  const activeProfile = useStudioStore((s) => s.activeProfile);

  const [slot, setSlot] = useState<PrimaryGarmentTab>("outer");
  const templates = useMemo(
    () => GARMENT_TEMPLATES.filter((t) => t.slot === slot),
    [slot]
  );
  const [templateId, setTemplateId] = useState<string>(
    () => templates[0]?.id ?? "overshirt_default"
  );
  const [hex, setHex] = useState("#263C2E");
  const [scannedInStore, setScannedInStore] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);

  const activeTemplateId = templates.some((t) => t.id === templateId)
    ? templateId
    : templates[0]?.id ?? "tshirt_default";

  // Adapt LibraryItem -> GarmentItem for pure domain evaluator
  const ownedDomainItems: GarmentItem[] = useMemo(
    () =>
      library
        .filter((i) => i.status === "owned")
        .map((i) => ({
          id: i.id,
          organizationId:
            activeProfile?.organizationId ??
            "00000000-0000-4000-8000-000000000001",
          ownerUserId:
            activeProfile?.id ?? "00000000-0000-4000-8000-000000000002",
          name: i.name,
          slot: i.slot,
          templateId: i.templateId,
          hex: i.hex,
          status: i.status,
          priceMinor: i.price ? Math.round(i.price * 100) : null,
          currency: "INR",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deletedAt: null,
          revision: 1,
          syncStatus: "local",
        })),
    [library, activeProfile]
  );

  const evaluation = useMemo(
    () =>
      evaluateCandidatePurchase(
        { slot, templateId: activeTemplateId, hex, scannedInStore },
        ownedDomainItems,
        colorProfile,
        wearLogs,
        vetoedSignatures
      ),
    [slot, activeTemplateId, hex, scannedInStore, ownedDomainItems, colorProfile, wearLogs, vetoedSignatures]
  );

  const activePreview =
    evaluation.previewOutfits[previewIdx] ?? evaluation.previewOutfits[0] ?? null;

  return (
    <div className="fixed inset-0 z-[65] bg-[#0F0F10] text-[#F2F1EE] flex flex-col overflow-hidden">
      {/* Matte Header */}
      <header className="shrink-0 h-13 px-4 flex items-center justify-between border-b border-white/[0.08]">
        <div>
          <div className="text-[11px] font-semibold tracking-[0.2em] uppercase">
            Buy Check
          </div>
          <div className="text-[9px] tracking-[0.14em] uppercase text-white/45">
            {colorProfile?.isEnabled
              ? colorProfile.seasonLabel
              : "Neutral Closet Check"}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-[#1B1B1D] border border-white/10 flex items-center justify-center text-white/70 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 max-w-md mx-auto w-full space-y-4">
        {/* Category Selector */}
        <div className="grid grid-cols-4 p-0.5 rounded-full bg-[#171718] border border-white/10">
          {SLOTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSlot(s.id);
                setPreviewIdx(0);
              }}
              className={`py-1.5 rounded-full text-[11px] font-medium transition ${
                slot === s.id
                  ? "bg-[#F2F1EE] text-[#111111]"
                  : "text-white/55 hover:text-white"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Template Strip */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTemplateId(t.id)}
              className={`shrink-0 px-3 py-1 rounded-full text-[11px] border ${
                activeTemplateId === t.id
                  ? "bg-[#242427] border-[#F2F1EE] text-[#F2F1EE]"
                  : "bg-[#171718] border-white/12 text-white/55"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Candidate Preview Card */}
        <div
          className="relative rounded-3xl border border-white/[0.1] p-4 flex flex-col items-center gap-2 overflow-hidden"
          style={{
            backgroundColor: "#171718",
            backgroundImage:
              "radial-gradient(ellipse 68% 48% at 50% 0%, rgba(255,252,246,0.14) 0%, transparent 72%)",
          }}
        >
          <div className="w-full h-44 flex items-center justify-center">
            <LiveTemplatePreview
              slot={slot}
              templateId={activeTemplateId}
              hex={hex}
              className="w-full h-full"
            />
          </div>

          <div className="w-full flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <span
                className="w-5 h-5 rounded-full border border-white/30"
                style={{ backgroundColor: hex }}
              />
              <span className="font-mono text-xs">{hex}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowScanner(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F2F1EE] text-[#111111] text-[11px] font-semibold"
            >
              <Camera className="w-3.5 h-3.5" />
              Scan Store Item
            </button>
          </div>
        </div>

        {/* Swatch Row */}
        <div className="overflow-x-auto no-scrollbar py-0.5">
          <div className="flex items-center gap-1.5 w-max mx-auto">
            {NEUTRAL_SWATCHES.map((s) => (
              <button
                key={s.hex}
                type="button"
                aria-label={s.name}
                onClick={() => setHex(s.hex.toUpperCase())}
                className={`w-6 h-6 rounded-full border ${
                  hex.toLowerCase() === s.hex.toLowerCase()
                    ? "border-[#F2F1EE] ring-2 ring-white/25"
                    : "border-white/20"
                }`}
                style={{ backgroundColor: s.hex }}
              />
            ))}
          </div>
        </div>

        {/* Verdict Card */}
        <div className="rounded-2xl bg-[#161617] border border-white/[0.08] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">{evaluation.verdict}</div>
              <div className="text-[11px] text-white/55">{evaluation.reason}</div>
            </div>
            <div className="text-right shrink-0 pl-2">
              <div className="font-mono text-xl font-bold">
                +{evaluation.unlockedCount}
              </div>
              <div className="text-[9px] uppercase tracking-wider text-white/45">
                Outfits
              </div>
            </div>
          </div>

          {evaluation.biasAlerts.length > 0 && (
            <div className="space-y-1.5">
              {evaluation.biasAlerts.map((alert) => (
                <div
                  key={alert.code}
                  className="px-3 py-2 rounded-xl bg-[#201D18] border border-[#8A7146]/35 text-[11px] text-[#EADCC4] space-y-0.5"
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#EED9B7]">
                    {alert.title}
                  </div>
                  <div className="text-[10px] text-white/70">{alert.message}</div>
                </div>
              ))}
            </div>
          )}

          {activePreview && (
            <div className="pt-2 border-t border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between text-[10px] text-white/50">
                <span>Unlocked Combination Preview</span>
                <div className="flex gap-1">
                  {evaluation.previewOutfits.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPreviewIdx(i)}
                      className={`px-1.5 py-0.5 rounded font-mono ${
                        previewIdx === i
                          ? "bg-[#F2F1EE] text-[#111111]"
                          : "bg-white/10 text-white/60"
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-white/80">
                {[
                  activePreview.outfit.outer,
                  activePreview.outfit.base,
                  activePreview.outfit.bottom,
                  activePreview.outfit.shoes,
                ]
                  .filter(Boolean)
                  .map((item) => (
                    <span
                      key={item!.id}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#1F1F22] border border-white/10 text-[10px]"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/20"
                        style={{ backgroundColor: item!.hex }}
                      />
                      <span className="truncate max-w-[70px]">{item!.name}</span>
                    </span>
                  ))}
              </div>
              <div className="text-[10px] text-white/45">
                {activePreview.caption}
              </div>
            </div>
          )}
        </div>
      </div>

      {showScanner && (
        <PhotoColorScannerSheet
          previewSlot={slot}
          previewTemplateId={activeTemplateId}
          onApplyHex={(nextHex) => {
            setHex(nextHex.toUpperCase());
            setScannedInStore(true);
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
