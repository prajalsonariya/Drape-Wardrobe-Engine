"use client";

import React, { useState } from "react";
import { Camera, Plus, Trash2, X } from "lucide-react";
import {
  AccessoryKind,
  FitType,
  GarmentCategory,
  GarmentItem,
  GarmentTemplate,
  TextureType,
} from "@/types/wardrobe";
import { GarmentCanvas3D } from "./GarmentCanvas3D";
import {
  CameraColorScanner,
  ScannedGarmentData,
} from "./CameraColorScanner";
import { getClosestColorName } from "@/engine/colorScience";

const CATEGORIES: { id: GarmentCategory | "all"; label: string }[] = [
  { id: "all", label: "ALL" },
  { id: "top", label: "TOPS" },
  { id: "outerwear", label: "OUTERWEAR" },
  { id: "bottom", label: "BOTTOMS" },
  { id: "socks", label: "SOCKS" },
  { id: "shoes", label: "SHOES" },
  { id: "accessory", label: "ACCESSORIES" },
];

const TEMPLATES_BY_CATEGORY: Record<
  GarmentCategory,
  { id: GarmentTemplate; label: string }[]
> = {
  top: [
    { id: "tee", label: "Crewneck Tee" },
    { id: "shirt", label: "Button-Down Shirt" },
  ],
  outerwear: [
    { id: "jacket", label: "Overshirt / Jacket" },
    { id: "blazer", label: "Tailored Suit Blazer" },
  ],
  bottom: [
    { id: "pants", label: "Trousers / Chinos" },
    { id: "shorts", label: "Shorts" },
  ],
  socks: [{ id: "socks", label: "Socks" }],
  shoes: [
    { id: "sneakers", label: "Minimalist Sneakers" },
    { id: "formal-shoes", label: "Formal / Derby Shoes" },
  ],
  accessory: [{ id: "accessory", label: "Accessory" }],
};

interface VaultViewProps {
  items: GarmentItem[];
  onAddItem: (item: GarmentItem) => void;
  onDeleteItem: (id: string) => void;
}

export const VaultView: React.FC<VaultViewProps> = ({
  items,
  onAddItem,
  onDeleteItem,
}) => {
  const [filter, setFilter] = useState<GarmentCategory | "all">("all");
  const [showAdd, setShowAdd] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [wbGains, setWbGains] = useState<{
    r: number;
    g: number;
    b: number;
  } | null>(null);

  const [category, setCategory] = useState<GarmentCategory>("top");
  const [template, setTemplate] = useState<GarmentTemplate>("tee");
  const [name, setName] = useState("");
  const [colorHex, setColorHex] = useState("#3a4a3f");
  const [fit, setFit] = useState<FitType>("regular");
  const [texture, setTexture] = useState<TextureType>("heavy-cotton");
  const [isGraphic, setIsGraphic] = useState(false);
  const [canLayerOverTee, setCanLayerOverTee] = useState(false);
  const [formality, setFormality] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [accessoryKind, setAccessoryKind] = useState<AccessoryKind>("watch");

  const filtered =
    filter === "all" ? items : items.filter((i) => i.category === filter);

  const handleCategoryChange = (cat: GarmentCategory) => {
    setCategory(cat);
    setTemplate(TEMPLATES_BY_CATEGORY[cat][0].id);
  };

  const handleScanComplete = (data: ScannedGarmentData) => {
    setColorHex(data.colorHex);
    setIsGraphic(data.isGraphic);
    if (!name.trim()) {
      setName(`${data.colorName} ${TEMPLATES_BY_CATEGORY[category][0].label}`);
    }
    setShowScanner(false);
    setShowAdd(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const colorName = getClosestColorName(colorHex);
    const finalName =
      name.trim() ||
      `${colorName} ${
        TEMPLATES_BY_CATEGORY[category].find((t) => t.id === template)?.label ??
        category
      }`;

    const newItem: GarmentItem = {
      id: `item-${Date.now()}`,
      name: finalName,
      category,
      template,
      colorHex,
      colorName,
      fit,
      texture,
      isGraphic,
      canLayerOverTee:
        category === "top" && template === "shirt" ? canLayerOverTee : undefined,
      formality: isGraphic ? 1 : formality,
      accessoryKind: category === "accessory" ? accessoryKind : undefined,
      wearCount: 0,
    };
    onAddItem(newItem);
    setName("");
    setShowAdd(false);
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold uppercase tracking-widest text-white">
            VAULT
          </h2>
          <span className="font-mono text-xs text-[#8c8c8c]">{items.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowScanner(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0e0e0e] border border-white/10 text-white hover:border-white/25 text-xs font-bold uppercase tracking-widest active:scale-95 transition"
          >
            <Camera className="w-3.5 h-3.5" />
            SCAN
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white text-black text-xs font-bold uppercase tracking-widest active:scale-95 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            ADD
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilter(c.id)}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest whitespace-nowrap border transition ${
              filter === c.id
                ? "bg-white text-black border-white"
                : "bg-[#0e0e0e] text-[#8c8c8c] border-white/10 hover:text-white hover:border-white/25"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Garment Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="group relative rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-3 flex flex-col items-center gap-2 overflow-hidden"
          >
            <button
              type="button"
              aria-label={`Delete ${item.name}`}
              onClick={() => onDeleteItem(item.id)}
              className="absolute top-2 right-2 opacity-60 hover:opacity-100 p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c] hover:text-white transition"
            >
              <Trash2 className="w-3 h-3" />
            </button>

            <div className="w-24 h-24 flex items-center justify-center">
              {item.template === "socks" || item.template === "accessory" ? (
                <div
                  className="w-11 h-11 rounded-lg border border-white/15"
                  style={{ backgroundColor: item.colorHex }}
                />
              ) : (
                <GarmentCanvas3D
                  template={item.template}
                  colorHex={item.colorHex}
                  isGraphic={item.isGraphic}
                  className="w-full h-full"
                />
              )}
            </div>

            <div className="w-full text-center">
              <div className="text-xs font-bold text-white truncate">
                {item.name}
              </div>
              <div className="text-[10px] text-[#8c8c8c] flex items-center justify-center gap-1.5 mt-0.5">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/15"
                  style={{ backgroundColor: item.colorHex }}
                />
                <span className="capitalize">{item.fit}</span>
                <span>·</span>
                <span className="capitalize">{item.texture}</span>
              </div>
              <div className="flex flex-wrap justify-center gap-1 mt-1.5">
                {item.isGraphic && (
                  <span className="px-2 py-0.5 rounded bg-[#2a2a2a] text-[#e6e6e6] text-[9px] font-bold uppercase tracking-widest">
                    GRAPHIC
                  </span>
                )}
                {item.canLayerOverTee && (
                  <span className="px-2 py-0.5 rounded bg-[#2a2a2a] text-[#e6e6e6] text-[9px] font-bold uppercase tracking-widest">
                    DUAL-ROLE
                  </span>
                )}
                {item.suitSetId && (
                  <span className="px-2 py-0.5 rounded bg-[#2a2a2a] text-[#e6e6e6] text-[9px] font-bold uppercase tracking-widest">
                    SUIT SET
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Item Modal — Monochrome Obsidian Standard */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl bg-[#1a1a1a] border border-white/10 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold uppercase tracking-widest text-white">
                ADD GARMENT
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live 3D Preview + Camera Scan Trigger */}
            <div className="flex items-center gap-4 p-3 rounded-xl bg-[#0e0e0e] border border-white/[0.08]">
              <div className="w-20 h-20 flex items-center justify-center shrink-0">
                {template === "socks" || template === "accessory" ? (
                  <div
                    className="w-11 h-11 rounded-lg border border-white/15"
                    style={{ backgroundColor: colorHex }}
                  />
                ) : (
                  <GarmentCanvas3D
                    template={template}
                    colorHex={colorHex}
                    isGraphic={isGraphic}
                    className="w-full h-full"
                  />
                )}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="w-8 h-8 rounded-lg bg-transparent border border-white/15 cursor-pointer"
                  />
                  <div>
                    <div className="text-xs font-bold text-white">
                      {getClosestColorName(colorHex)}
                    </div>
                    <div className="text-[10px] font-mono text-[#8c8c8c]">
                      {colorHex.toUpperCase()}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowAdd(false);
                    setShowScanner(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1a1a1a] border border-white/10 text-[#8c8c8c] hover:text-white text-[11px] font-bold uppercase tracking-widest"
                >
                  <Camera className="w-3 h-3" />
                  CAMERA SCAN
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c] mb-1">
                  CATEGORY
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    handleCategoryChange(e.target.value as GarmentCategory)
                  }
                  className="w-full rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  {CATEGORIES.filter((c) => c.id !== "all").map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#1a1a1a]">
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c] mb-1">
                  SILHOUETTE
                </label>
                <select
                  value={template}
                  onChange={(e) => setTemplate(e.target.value as GarmentTemplate)}
                  className="w-full rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  {TEMPLATES_BY_CATEGORY[category].map((t) => (
                    <option key={t.id} value={t.id} className="bg-[#1a1a1a]">
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c] mb-1">
                NAME
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Forest Corduroy Overshirt"
                className="w-full rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-white/25"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c] mb-1">
                  FIT
                </label>
                <select
                  value={fit}
                  onChange={(e) => setFit(e.target.value as FitType)}
                  className="w-full rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  {(["slim", "regular", "relaxed", "tailored"] as FitType[]).map(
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
                  TEXTURE
                </label>
                <select
                  value={texture}
                  onChange={(e) => setTexture(e.target.value as TextureType)}
                  className="w-full rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  {(
                    [
                      "cotton",
                      "heavy-cotton",
                      "linen",
                      "twill",
                      "denim",
                      "corduroy",
                      "suede",
                      "wool",
                      "knit",
                      "leather",
                    ] as TextureType[]
                  ).map((t) => (
                    <option key={t} value={t} className="bg-[#1a1a1a]">
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {category === "accessory" && (
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c] mb-1">
                  TYPE
                </label>
                <select
                  value={accessoryKind}
                  onChange={(e) =>
                    setAccessoryKind(e.target.value as AccessoryKind)
                  }
                  className="w-full rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  {(
                    ["watch", "belt", "sunglasses", "ring", "chain"] as AccessoryKind[]
                  ).map((k) => (
                    <option key={k} value={k} className="bg-[#1a1a1a]">
                      {k}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs text-[#e6e6e6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isGraphic}
                  onChange={(e) => setIsGraphic(e.target.checked)}
                  className="accent-white"
                />
                Graphic Print
              </label>

              {category === "top" && template === "shirt" && (
                <label className="flex items-center gap-2 text-xs text-[#e6e6e6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canLayerOverTee}
                    onChange={(e) => setCanLayerOverTee(e.target.checked)}
                    className="accent-white"
                  />
                  Dual-Role Layer
                </label>
              )}
            </div>

            {!isGraphic && (
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
                    FORMALITY
                  </label>
                  <span className="font-mono text-xs text-white">
                    {formality}/5
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={formality}
                  onChange={(e) =>
                    setFormality(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
                  }
                  className="w-full accent-white"
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-lg bg-white text-black text-xs font-bold uppercase tracking-widest active:scale-[0.98] transition"
            >
              SAVE
            </button>
          </form>
        </div>
      )}

      {/* White-Balanced Camera Scanner */}
      {showScanner && (
        <CameraColorScanner
          wbGains={wbGains}
          onCalibrateWB={setWbGains}
          onScanComplete={handleScanComplete}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};
