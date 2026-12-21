"use client";

import React, { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  CalendarPlus,
  Image as ImageIcon,
  Layers,
  MoreHorizontal,
  Play,
  Square,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  CameraPresetId,
  ClosetItem,
  FabricId,
  FitKind,
  LightingPresetId,
  OccasionId,
} from "@/types/studio";
import { useWardrobeStore } from "@/store/useWardrobeStore";
import { FABRIC_LIST, FABRIC_PRESETS } from "@/three/fabricEngine";
import { getClosestColorName } from "@/engine/colorScience";
import { formatLastWorn } from "@/engine/outfitRecommender";
import { ColorPicker2D } from "./ColorPicker2D";
import { GarmentVisual } from "./GarmentVisual";

const ItemViewer3D = dynamic(
  () => import("@/components/three/ItemViewer3D").then((m) => m.ItemViewer3D),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full h-full rounded-2xl flex items-center justify-center text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]"
        style={{
          background:
            "radial-gradient(circle at 50% 38%, #2B2926 0%, #1F1E1C 100%)",
        }}
      >
        LOADING 3D
      </div>
    ),
  }
);

const CAMERA_VIEWS: { id: CameraPresetId; label: string }[] = [
  { id: "upper", label: "Upper" },
  { id: "full", label: "Full" },
  { id: "back", label: "Back" },
  { id: "detail", label: "Detail" },
];

const LIGHTING_PRESETS: { id: LightingPresetId; label: string }[] = [
  { id: "neutral", label: "Neutral" },
  { id: "daylight", label: "Daylight" },
  { id: "cafe", label: "Cafe" },
  { id: "rim", label: "Rim" },
];

const ALL_OCCASIONS: { id: OccasionId; label: string }[] = [
  { id: "home", label: "At Home" },
  { id: "errand", label: "Errand" },
  { id: "friends", label: "Friends" },
  { id: "serious", label: "Serious" },
];

interface ItemDetailModalProps {
  item: ClosetItem;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  item,
  onClose,
  onToast,
}) => {
  const updateItem = useWardrobeStore((s) => s.updateItem);
  const deleteItem = useWardrobeStore((s) => s.deleteItem);
  const logItemWear = useWardrobeStore((s) => s.logItemWear);
  const savedOutfits = useWardrobeStore((s) => s.savedOutfits);
  const seasonConfig = useWardrobeStore((s) => s.seasonConfig);
  const materialRegistry = useWardrobeStore((s) => s.materialRegistry);
  const toggleMaterialCloth = useWardrobeStore((s) => s.toggleMaterialCloth);

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>("full");
  const [cameraRequestId, setCameraRequestId] = useState(0);
  const [autoTour, setAutoTour] = useState(false);
  const [lightingPreset, setLightingPreset] = useState<LightingPresetId>("neutral");
  const [exploded, setExploded] = useState(false);
  const [showStudioSheet, setShowStudioSheet] = useState(false);
  const [showColorEditor, setShowColorEditor] = useState(false);

  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const materialKey = item.modelUrl ?? item.id;
  const discoveredMaterials = materialRegistry[materialKey] ?? [];

  const outfitsUsing = useMemo(
    () =>
      savedOutfits.filter(
        (o) =>
          o.board.outerId === item.id ||
          o.board.topId === item.id ||
          o.board.bottomId === item.id ||
          o.board.shoesId === item.id
      ),
    [savedOutfits, item.id]
  );

  const wearCount = item.wearDates.length;
  const cpw =
    item.price && wearCount > 0 ? Math.round(item.price / wearCount) : null;

  const handleGlbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    updateItem(item.id, { modelUrl: url });
    setShowStudioSheet(false);
    onToast("3D MODEL REPLACED");
    e.target.value = "";
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateItem(item.id, { photoDataUrl: reader.result });
        setShowStudioSheet(false);
        onToast("PHOTO SAVED");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const toggleOccasion = (occ: OccasionId) => {
    const exists = item.occasions.includes(occ);
    const next = exists
      ? item.occasions.filter((o) => o !== occ)
      : [...item.occasions, occ];
    if (next.length > 0) updateItem(item.id, { occasions: next });
  };

  const handleFabricChange = (fabricId: FabricId) => {
    const preset = FABRIC_PRESETS[fabricId];
    updateItem(item.id, {
      fabricId,
      materialOverrides: {
        roughness: preset.roughness,
        sheen: preset.sheen,
        sheenRoughness: preset.sheenRoughness,
        weaveScale: preset.weaveScale,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111111] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] bg-[#111111] shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#e6e6e6] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <span className="text-[11px] font-bold uppercase tracking-widest text-[#8c8c8c]">
          {item.category}
        </span>

        <button
          type="button"
          onClick={() => setShowStudioSheet(true)}
          aria-label="Studio settings"
          className="p-2 rounded-lg bg-[#1a1a1a] border border-white/[0.08] text-[#e6e6e6] hover:border-white/25"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-10 space-y-5 max-w-lg mx-auto w-full">
        {/* Stage: Interactive 3D Viewer if GLB exists, else clean studio image */}
        <div className="space-y-2.5">
          <div className="w-full h-[330px]">
            {item.modelUrl ? (
              <ItemViewer3D
                item={item}
                materialKey={materialKey}
                cameraPreset={cameraPreset}
                cameraRequestId={cameraRequestId}
                lightingPreset={lightingPreset}
                exploded={exploded}
                autoTour={autoTour}
                onCancelTour={() => setAutoTour(false)}
              />
            ) : (
              <div
                className="w-full h-full rounded-2xl border border-white/[0.08] flex items-center justify-center p-8"
                style={{
                  background:
                    "radial-gradient(circle at 50% 38%, #2B2926 0%, #1F1E1C 100%)",
                }}
              >
                <GarmentVisual item={item} className="w-56 h-56" />
              </div>
            )}
          </div>

          {/* Subtle Camera Views (only shown for 3D items) */}
          {item.modelUrl && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 grid grid-cols-4 bg-[#0e0e0e] p-1 rounded-xl border border-white/[0.08]">
                {CAMERA_VIEWS.map((v) => {
                  const active = !autoTour && cameraPreset === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setAutoTour(false);
                        setCameraPreset(v.id);
                        setCameraRequestId((r) => r + 1);
                      }}
                      className={`py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition ${
                        active
                          ? "bg-white text-black"
                          : "text-[#8c8c8c] hover:text-white"
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Title, Color & Quick Log */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <input
              type="text"
              value={item.name}
              onChange={(e) => updateItem(item.id, { name: e.target.value })}
              className="w-full bg-transparent text-lg font-bold text-white outline-none tracking-tight"
            />
            <div className="flex items-center gap-2 text-xs text-[#8c8c8c]">
              <button
                type="button"
                onClick={() => setShowColorEditor((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#1a1a1a] border border-white/10 text-[#e6e6e6]"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/20"
                  style={{ backgroundColor: item.colorHex }}
                />
                {item.colorName}
              </button>
              <span>·</span>
              <span>{FABRIC_PRESETS[item.fabricId].label}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              logItemWear(item.id);
              onToast("WEAR LOGGED");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white text-black text-[10px] font-bold uppercase tracking-widest shrink-0 active:scale-95 transition"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            Log Wear
          </button>
        </div>

        {/* Expandable 16.7M Color Picker */}
        {showColorEditor && (
          <div className="rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-3.5">
            <ColorPicker2D
              compact
              value={item.colorHex}
              onChange={(hex) =>
                updateItem(item.id, {
                  colorHex: hex,
                  colorName: getClosestColorName(hex),
                })
              }
              seasonConfig={seasonConfig}
            />
          </div>
        )}

        {/* Stats Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-3">
            <div className="text-[9px] font-bold uppercase tracking-widest text-[#8c8c8c]">
              Wears
            </div>
            <div className="font-mono text-base font-bold text-white mt-0.5">
              {wearCount}
            </div>
          </div>
          <div className="rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-3">
            <div className="text-[9px] font-bold uppercase tracking-widest text-[#8c8c8c]">
              Last Worn
            </div>
            <div className="text-xs font-bold text-white mt-1 truncate">
              {formatLastWorn(item.wearDates)}
            </div>
          </div>
          <div className="rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-3">
            <div className="text-[9px] font-bold uppercase tracking-widest text-[#8c8c8c]">
              Cost / Wear
            </div>
            <div className="font-mono text-base font-bold text-white mt-0.5">
              {cpw !== null ? `₹${cpw}` : "—"}
            </div>
          </div>
        </div>

        {/* Fabric Finish Pills */}
        <div className="space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
            Fabric Finish
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {FABRIC_LIST.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => handleFabricChange(f.id)}
                className={`py-2 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition ${
                  item.fabricId === f.id
                    ? "bg-white text-black border-white"
                    : "bg-[#0e0e0e] text-[#8c8c8c] border-white/10 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Metadata Editor */}
        <div className="rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c] mb-1">
                Fit
              </label>
              <select
                value={item.fit}
                onChange={(e) =>
                  updateItem(item.id, { fit: e.target.value as FitKind })
                }
                className="w-full rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white"
              >
                {(["slim", "regular", "relaxed", "tailored"] as FitKind[]).map(
                  (f) => (
                    <option key={f} value={f} className="bg-[#1a1a1a]">
                      {f}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c] mb-1">
                Price (₹)
              </label>
              <input
                type="number"
                value={item.price ?? ""}
                placeholder="0"
                onChange={(e) =>
                  updateItem(item.id, {
                    price: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                className="w-full rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
              Occasions
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_OCCASIONS.map((o) => {
                const active = item.occasions.includes(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => toggleOccasion(o.id)}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest border transition ${
                      active
                        ? "bg-white text-black border-white"
                        : "bg-[#0e0e0e] text-[#8c8c8c] border-white/10"
                    }`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Outfits Using This Piece */}
        <div className="space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
            Saved Outfits ({outfitsUsing.length})
          </div>
          {outfitsUsing.length === 0 ? (
            <div className="rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-4 text-xs text-[#8c8c8c]">
              None saved yet
            </div>
          ) : (
            <div className="space-y-2">
              {outfitsUsing.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#1a1a1a] border border-white/[0.08]"
                >
                  <span className="text-xs font-bold text-white">{o.name}</span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
                    {o.occasionId}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Wear Log Dates */}
        {item.wearDates.length > 0 && (
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
              Wear History
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[...item.wearDates]
                .sort()
                .reverse()
                .slice(0, 12)
                .map((d, idx) => (
                  <span
                    key={`${d}-${idx}`}
                    className="px-2.5 py-1 rounded-lg bg-[#1a1a1a] border border-white/[0.08] font-mono text-[10px] text-[#e6e6e6]"
                  >
                    {d}
                  </span>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={glbInputRef}
        type="file"
        accept=".glb,.gltf"
        onChange={handleGlbUpload}
        className="hidden"
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoUpload}
        className="hidden"
      />

      {/* Secondary Studio Settings & Asset Replace Sheet */}
      {showStudioSheet && (
        <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-[#1a1a1a] border border-white/10 p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-widest text-white">
                Studio Settings
              </h3>
              <button
                type="button"
                onClick={() => setShowStudioSheet(false)}
                className="p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Replace Assets */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => glbInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[10px] font-bold uppercase tracking-widest text-white hover:border-white/25"
              >
                <Upload className="w-3.5 h-3.5" />
                Replace .GLB
              </button>
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[10px] font-bold uppercase tracking-widest text-white hover:border-white/25"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Upload Photo
              </button>
            </div>

            {/* 3D Controls tucked cleanly here */}
            {item.modelUrl && (
              <>
                <div className="space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
                    Studio Lighting
                  </div>
                  <div className="grid grid-cols-4 bg-[#0e0e0e] p-1 rounded-xl border border-white/[0.08]">
                    {LIGHTING_PRESETS.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setLightingPreset(l.id)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition ${
                          lightingPreset === l.id
                            ? "bg-white text-black"
                            : "text-[#8c8c8c]"
                        }`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setExploded((v) => !v)}
                    className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border text-[10px] font-bold uppercase tracking-widest transition ${
                      exploded
                        ? "bg-white text-black border-white"
                        : "bg-[#0e0e0e] text-[#e6e6e6] border-white/10"
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Explode
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoTour((v) => !v);
                      setCameraRequestId((r) => r + 1);
                      setShowStudioSheet(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border text-[10px] font-bold uppercase tracking-widest transition ${
                      autoTour
                        ? "bg-white text-black border-white"
                        : "bg-[#0e0e0e] text-[#e6e6e6] border-white/10"
                    }`}
                  >
                    {autoTour ? (
                      <Square className="w-3 h-3 fill-current" />
                    ) : (
                      <Play className="w-3 h-3 fill-current" />
                    )}
                    Camera Tour
                  </button>
                </div>

                {discoveredMaterials.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
                      Material Slots
                    </div>
                    {discoveredMaterials.map((mat) => (
                      <div
                        key={mat.name}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0e0e0e] border border-white/[0.08]"
                      >
                        <span className="font-mono text-[10px] text-[#e6e6e6] truncate">
                          {mat.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleMaterialCloth(materialKey, mat.name)}
                          className={`px-2 py-1 rounded text-[9px] font-bold uppercase tracking-widest border ${
                            mat.isCloth
                              ? "bg-white text-black border-white"
                              : "bg-[#2a2a2a] text-[#8c8c8c] border-white/10"
                          }`}
                        >
                          {mat.isCloth ? "Cloth" : "Hardware"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => {
                deleteItem(item.id);
                onClose();
                onToast("REMOVED");
              }}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[10px] font-bold uppercase tracking-widest text-rose-400 hover:border-rose-400/40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Piece
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
