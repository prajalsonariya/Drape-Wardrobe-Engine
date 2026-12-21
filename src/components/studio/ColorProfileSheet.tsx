"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  ColorProfileDossierSchema,
  ColorProfileV2,
  ContrastLevel,
  DEFAULT_OCCASION_RULES,
  MetalOption,
  TWELVE_SEASON_PRESETS,
} from "@/core/domain/colorProfile";
import { newUuid } from "@/core/domain/invariants";
import { useStudioStore } from "@/store/useStudioStore";
import { PhotoColorScannerSheet } from "./PhotoColorScannerSheet";

interface ColorProfileSheetProps {
  onClose: () => void;
  onToast: (msg: string) => void;
}

type PaletteBucket =
  | "coreNeutrals"
  | "lightBases"
  | "powerAccents"
  | "hardAvoids";

const BUCKET_META: { id: PaletteBucket; label: string }[] = [
  { id: "coreNeutrals", label: "Core Neutrals" },
  { id: "lightBases", label: "Light Bases" },
  { id: "powerAccents", label: "Power Accents" },
  { id: "hardAvoids", label: "Hard Avoids" },
];

const METALS: MetalOption[] = [
  "gold",
  "brushed_gold",
  "brass",
  "bronze",
  "silver",
  "gunmetal",
  "matte_black",
];

function buildEmptyDraft(orgId: string, userId: string): ColorProfileV2 {
  const base = TWELVE_SEASON_PRESETS[0];
  return {
    id: newUuid(),
    organizationId: orgId,
    userId,
    isEnabled: false,
    consultantName: "",
    agencyName: "",
    seasonLabel: base.label,
    axes: { ...base.axes, valueRange: [...base.axes.valueRange], chromaRange: [...base.axes.chromaRange] },
    contrastLevel: base.contrastLevel,
    palette: {
      coreNeutrals: base.palette.coreNeutrals.map((s) => ({ ...s })),
      lightBases: base.palette.lightBases.map((s) => ({ ...s })),
      powerAccents: base.palette.powerAccents.map((s) => ({ ...s })),
      hardAvoids: base.palette.hardAvoids.map((s) => ({ ...s })),
    },
    rules: {
      strictNearFace: true,
      relaxedBelowWaist: true,
      metals: [...base.metals],
      preferredLeathers: [...base.preferredLeathers],
      defaultTucked: false,
      preferLayering: true,
      consultantNotes:
        "Prefer warm cream over stark white near the face. Use matte texture (heavy cotton, linen, piqué, suede) instead of prints. Ease off solid jet black near the face; reserve black leather for grounding dark charcoal trousers below the waist.",
    },
    occasionRules: { ...DEFAULT_OCCASION_RULES },
    oliveFlag: false,
    personaArchetype: "balanced_classic",
    culturalContext: "global_minimalist",
    climateBias: "mild",
    faceShape: "unspecified",
    overrideNotes: {},
    updatedAt: new Date().toISOString(),
  };
}

export const ColorProfileSheet: React.FC<ColorProfileSheetProps> = ({
  onClose,
  onToast,
}) => {
  const existing = useStudioStore((s) => s.colorProfile);
  const activeProfile = useStudioStore((s) => s.activeProfile);
  const setColorProfile = useStudioStore((s) => s.setColorProfile);
  const clearColorProfile = useStudioStore((s) => s.clearColorProfile);

  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<ColorProfileV2>(() =>
    existing
      ? JSON.parse(JSON.stringify(existing))
      : buildEmptyDraft(
          activeProfile?.organizationId ?? "00000000-0000-4000-8000-000000000001",
          activeProfile?.id ?? "00000000-0000-4000-8000-000000000002"
        )
  );

  const [activeBucket, setActiveBucket] =
    useState<PaletteBucket>("coreNeutrals");
  const [swatchName, setSwatchName] = useState("");
  const [swatchHex, setSwatchHex] = useState("#4A3326");
  const [avoidReason, setAvoidReason] = useState("");
  const [showScanner, setShowScanner] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const applyPreset = (presetId: string) => {
    const preset = TWELVE_SEASON_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraft((d) => ({
      ...d,
      seasonLabel: preset.label,
      axes: {
        ...preset.axes,
        valueRange: [...preset.axes.valueRange],
        chromaRange: [...preset.axes.chromaRange],
      },
      contrastLevel: preset.contrastLevel,
      palette: {
        coreNeutrals: preset.palette.coreNeutrals.map((s) => ({ ...s })),
        lightBases: preset.palette.lightBases.map((s) => ({ ...s })),
        powerAccents: preset.palette.powerAccents.map((s) => ({ ...s })),
        hardAvoids: preset.palette.hardAvoids.map((s) => ({ ...s })),
      },
      rules: {
        ...d.rules,
        metals: [...preset.metals],
        preferredLeathers: [...preset.preferredLeathers],
      },
    }));
  };

  const addSwatch = () => {
    const cleanHex = swatchHex.trim().toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(cleanHex)) return;
    const cleanName = swatchName.trim() || cleanHex;
    setDraft((d) => {
      if (activeBucket === "hardAvoids") {
        return {
          ...d,
          palette: {
            ...d.palette,
            hardAvoids: [
              ...d.palette.hardAvoids,
              {
                name: cleanName,
                hex: cleanHex,
                reason: avoidReason.trim() || "Outside personal harmony",
              },
            ],
          },
        };
      }
      return {
        ...d,
        palette: {
          ...d.palette,
          [activeBucket]: [
            ...d.palette[activeBucket],
            { name: cleanName, hex: cleanHex },
          ],
        },
      };
    });
    setSwatchName("");
    setAvoidReason("");
  };

  const removeSwatch = (bucket: PaletteBucket, idx: number) => {
    setDraft((d) => ({
      ...d,
      palette: {
        ...d.palette,
        [bucket]: d.palette[bucket].filter((_, i) => i !== idx),
      },
    }));
  };

  const handleActivate = (enable: boolean) => {
    setColorProfile({
      ...draft,
      isEnabled: enable,
      updatedAt: new Date().toISOString(),
    });
    onToast(enable ? `${draft.seasonLabel} activated` : "Color Profile paused");
    onClose();
  };

  const handleExportDossier = () => {
    const dossier = {
      format: "wardrobe-color-profile" as const,
      schemaVersion: 1 as const,
      exportedAt: new Date().toISOString(),
      profile: { ...draft, updatedAt: new Date().toISOString() },
    };
    const blob = new Blob([JSON.stringify(dossier, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draft.seasonLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.colorprofile.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast("Dossier exported");
  };

  const handleImportDossier = async (file?: File) => {
    if (!file) return;
    setImportError(null);
    try {
      const parsedJson = JSON.parse(await file.text()) as unknown;
      const res = ColorProfileDossierSchema.safeParse(parsedJson);
      if (!res.success) {
        setImportError("Invalid .colorprofile.json dossier format.");
        return;
      }
      setDraft(res.data.profile);
      setStep(5);
      onToast(`Loaded ${res.data.profile.seasonLabel}`);
    } catch {
      setImportError("Could not parse JSON dossier file.");
    }
  };

  return (
    <div className="fixed inset-0 z-[65] bg-[#1A1918]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#FAF9F7] text-[#1A1918] border border-[#1A1918]/12 shadow-2xl flex flex-col max-h-[88dvh] overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-[#1A1918]/[0.08] flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.16em]">
              Color Profile
            </div>
            <div className="text-[10px] text-[#6B665E]">
              Step {step} of 5 ·{" "}
              {draft.isEnabled ? "Active" : "Draft (Library stays neutral)"}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#6B665E] hover:bg-[#ECE8E1]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="shrink-0 px-5 pt-3 flex gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setStep(n)}
              aria-label={`Step ${n}`}
              className={`h-1 flex-1 rounded-full transition ${
                n <= step ? "bg-[#1A1918]" : "bg-[#1A1918]/12"
              }`}
            />
          ))}
        </div>

        {/* Scrollable Step Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
          {step === 1 && (
            <div className="space-y-3">
              <div className="text-xs font-semibold">
                Identity &amp; Base Season Template
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={draft.consultantName}
                  onChange={(e) =>
                    setDraft({ ...draft, consultantName: e.target.value })
                  }
                  placeholder="Consultant name"
                  className="px-3 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/12 text-xs outline-none"
                />
                <input
                  type="text"
                  value={draft.agencyName}
                  onChange={(e) =>
                    setDraft({ ...draft, agencyName: e.target.value })
                  }
                  placeholder="Agency / Studio"
                  className="px-3 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/12 text-xs outline-none"
                />
              </div>
              <input
                type="text"
                value={draft.seasonLabel}
                onChange={(e) =>
                  setDraft({ ...draft, seasonLabel: e.target.value })
                }
                placeholder="Season label (e.g. Deep Autumn, Custom)"
                className="w-full px-3 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/12 text-xs outline-none"
              />

              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#6B665E]">
                  12-Season Scientific Presets
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {TWELVE_SEASON_PRESETS.map((p) => {
                    const active = draft.seasonLabel === p.label;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        className={`px-2 py-2 rounded-xl text-[10px] font-medium border text-left transition ${
                          active
                            ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                            : "bg-[#F4F2EE] text-[#1A1918] border-[#1A1918]/10 hover:border-[#1A1918]/30"
                        }`}
                      >
                        <div>{p.label}</div>
                        <div className="flex gap-0.5 mt-1">
                          {p.palette.coreNeutrals.slice(0, 3).map((s) => (
                            <span
                              key={s.hex}
                              className="w-2.5 h-2.5 rounded-full border border-black/15"
                              style={{ backgroundColor: s.hex }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="text-xs font-semibold">
                OKLCH Axes &amp; Contrast Level
              </div>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#6B665E]">Temperature (Cool ↔ Warm)</span>
                  <span className="font-mono">
                    {draft.axes.temperature.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={draft.axes.temperature}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      axes: {
                        ...draft.axes,
                        temperature: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-[#1A1918]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] text-[#6B665E]">
                    <span>Min Lightness</span>
                    <span className="font-mono">
                      {Math.round(draft.axes.valueRange[0] * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.6}
                    step={0.01}
                    value={draft.axes.valueRange[0]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        axes: {
                          ...draft.axes,
                          valueRange: [
                            Number(e.target.value),
                            draft.axes.valueRange[1],
                          ],
                        },
                      })
                    }
                    className="w-full accent-[#1A1918]"
                  />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] text-[#6B665E]">
                    <span>Max Lightness</span>
                    <span className="font-mono">
                      {Math.round(draft.axes.valueRange[1] * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={0.98}
                    step={0.01}
                    value={draft.axes.valueRange[1]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        axes: {
                          ...draft.axes,
                          valueRange: [
                            draft.axes.valueRange[0],
                            Number(e.target.value),
                          ],
                        },
                      })
                    }
                    className="w-full accent-[#1A1918]"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] text-[#6B665E]">Contrast Level</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "low", label: "Low" },
                      { id: "low_medium", label: "Low-Med" },
                      { id: "medium", label: "Medium" },
                      { id: "medium_high", label: "Med-High" },
                      { id: "high", label: "High" },
                    ] as { id: ContrastLevel; label: string }[]
                  ).map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, contrastLevel: lvl.id })}
                      className={`py-2 rounded-xl text-xs font-medium border transition ${
                        draft.contrastLevel === lvl.id
                          ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                          : "bg-[#F4F2EE] text-[#1A1918] border-[#1A1918]/12"
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {BUCKET_META.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setActiveBucket(b.id)}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                      activeBucket === b.id
                        ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                        : "bg-[#F4F2EE] text-[#6B665E] border-[#1A1918]/12"
                    }`}
                  >
                    {b.label} ({draft.palette[b.id].length})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5 min-h-[44px]">
                {draft.palette[activeBucket].map((s, idx) => (
                  <div
                    key={`${s.hex}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F2EE] border border-[#1A1918]/12 text-[11px]"
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/15"
                      style={{ backgroundColor: s.hex }}
                    />
                    <span>{s.name}</span>
                    <button
                      type="button"
                      onClick={() => removeSwatch(activeBucket, idx)}
                      aria-label={`Remove ${s.name}`}
                      className="text-[#6B665E] hover:text-[#1A1918]"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/10 space-y-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={swatchHex}
                    onChange={(e) => setSwatchHex(e.target.value)}
                    placeholder="#4A3326"
                    className="w-24 px-2 py-1.5 rounded-lg bg-[#FAF9F7] border border-[#1A1918]/12 text-xs font-mono outline-none"
                  />
                  <input
                    type="text"
                    value={swatchName}
                    onChange={(e) => setSwatchName(e.target.value)}
                    placeholder="Shade name"
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-[#FAF9F7] border border-[#1A1918]/12 text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowScanner(true)}
                    aria-label="Sample color from photo"
                    className="p-1.5 rounded-lg bg-[#FAF9F7] border border-[#1A1918]/15"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </div>
                {activeBucket === "hardAvoids" && (
                  <input
                    type="text"
                    value={avoidReason}
                    onChange={(e) => setAvoidReason(e.target.value)}
                    placeholder="Reason to avoid (e.g. Washes out undertone)"
                    className="w-full px-2 py-1.5 rounded-lg bg-[#FAF9F7] border border-[#1A1918]/12 text-xs outline-none"
                  />
                )}
                <button
                  type="button"
                  onClick={addSwatch}
                  className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#1A1918] text-[#F4F2EE] text-[11px] font-medium"
                >
                  <Plus className="w-3 h-3" /> Add Swatch
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#6B665E]">Preferred Metals</div>
                <div className="flex flex-wrap gap-1.5">
                  {METALS.map((m) => {
                    const active = draft.rules.metals.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            rules: {
                              ...d.rules,
                              metals: active
                                ? d.rules.metals.filter((x) => x !== m)
                                : [...d.rules.metals, m],
                            },
                          }))
                        }
                        className={`px-3 py-1 rounded-full text-[11px] capitalize border ${
                          active
                            ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                            : "bg-[#F4F2EE] text-[#1A1918] border-[#1A1918]/12"
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-center justify-between">
                  <span>Strict near face (outer/base)</span>
                  <input
                    type="checkbox"
                    checked={draft.rules.strictNearFace}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        rules: { ...draft.rules, strictNearFace: e.target.checked },
                      })
                    }
                    className="accent-[#1A1918] w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Relaxed below waist (bottoms/shoes)</span>
                  <input
                    type="checkbox"
                    checked={draft.rules.relaxedBelowWaist}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        rules: { ...draft.rules, relaxedBelowWaist: e.target.checked },
                      })
                    }
                    className="accent-[#1A1918] w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Default tucked when layered</span>
                  <input
                    type="checkbox"
                    checked={draft.rules.defaultTucked}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        rules: { ...draft.rules, defaultTucked: e.target.checked },
                      })
                    }
                    className="accent-[#1A1918] w-4 h-4"
                  />
                </label>
              </div>

              <textarea
                rows={3}
                value={draft.rules.consultantNotes}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    rules: { ...draft.rules, consultantNotes: e.target.value },
                  })
                }
                placeholder="Consultant styling notes..."
                className="w-full px-3 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/12 text-xs outline-none resize-none"
              />
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/10 space-y-1">
                <div className="text-sm font-semibold">{draft.seasonLabel}</div>
                <div className="text-[11px] text-[#6B665E]">
                  {draft.contrastLevel} contrast ·{" "}
                  {draft.palette.coreNeutrals.length +
                    draft.palette.lightBases.length +
                    draft.palette.powerAccents.length}{" "}
                  palette shades · {draft.palette.hardAvoids.length} hard avoids
                </div>
                {draft.agencyName && (
                  <div className="text-[10px] text-[#6B665E]">
                    Prepared by {draft.consultantName || "Consultant"} ·{" "}
                    {draft.agencyName}
                  </div>
                )}
              </div>

              {importError && (
                <div className="text-[11px] px-3 py-2 rounded-xl border border-[#1A1918]/20 bg-[#1A1918]/5">
                  {importError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportDossier}
                  className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/15 text-[11px] font-medium"
                >
                  <Download className="w-3.5 h-3.5" /> Export Dossier
                </button>
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/15 text-[11px] font-medium"
                >
                  <Upload className="w-3.5 h-3.5" /> Import Dossier
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    handleImportDossier(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() => handleActivate(true)}
                className="w-full py-2.5 rounded-full bg-[#1A1918] text-[#F4F2EE] text-xs font-semibold"
              >
                Save &amp; Activate {draft.seasonLabel}
              </button>

              {existing && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleActivate(false)}
                    className="flex-1 py-2 rounded-full border border-[#1A1918]/15 text-[11px]"
                  >
                    Pause (Neutral Mode)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearColorProfile();
                      onToast("Color Profile cleared");
                      onClose();
                    }}
                    className="px-4 py-2 rounded-full border border-[#1A1918]/15 text-[11px] text-[#6B665E]"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Nav */}
        <div className="shrink-0 px-5 py-3 border-t border-[#1A1918]/[0.08] flex items-center justify-between">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs text-[#6B665E] disabled:opacity-30"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Back
          </button>
          <button
            type="button"
            disabled={step === 5}
            onClick={() => setStep((s) => Math.min(5, s + 1))}
            className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-[#1A1918] text-[#F4F2EE] text-xs font-medium disabled:opacity-30"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showScanner && (
        <PhotoColorScannerSheet
          onApplyHex={(nextHex) => {
            setSwatchHex(nextHex);
            setShowScanner(false);
          }}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};
