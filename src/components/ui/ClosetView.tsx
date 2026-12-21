"use client";

import React, { useMemo, useRef, useState } from "react";
import { Image as ImageIcon, Plus, Upload, X } from "lucide-react";
import { useWardrobeStore } from "@/store/useWardrobeStore";
import {
  ClosetCategory,
  ClosetItem,
  ClosetTemplate,
  FabricId,
  OccasionId,
} from "@/types/studio";
import { FABRIC_LIST, FABRIC_PRESETS } from "@/three/fabricEngine";
import { getClosestColorName } from "@/engine/colorScience";
import { getItemRotationStatus } from "@/engine/outfitRecommender";
import { GarmentVisual } from "./GarmentVisual";
import { ColorPicker2D } from "./ColorPicker2D";

const FILTERS: { id: ClosetCategory | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "outer", label: "Outer" },
  { id: "tops", label: "Tops" },
  { id: "bottoms", label: "Bottoms" },
  { id: "shoes", label: "Shoes" },
];

type SortKey = "least" | "most" | "recent";

const DEFAULT_TEMPLATE_BY_CAT: Record<ClosetCategory, ClosetTemplate> = {
  outer: "jacket",
  tops: "tee",
  bottoms: "pants",
  shoes: "sneakers",
};

interface ClosetViewProps {
  onSelectItem: (item: ClosetItem) => void;
  onToast: (msg: string) => void;
}

export const ClosetView: React.FC<ClosetViewProps> = ({
  onSelectItem,
  onToast,
}) => {
  const items = useWardrobeStore((s) => s.items);
  const seasonConfig = useWardrobeStore((s) => s.seasonConfig);
  const addItem = useWardrobeStore((s) => s.addItem);

  const [filter, setFilter] = useState<ClosetCategory | "all">("all");
  const [sortBy, setSortBy] = useState<SortKey>("least");
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<ClosetCategory>("tops");
  const [template, setTemplate] = useState<ClosetTemplate>("tee");
  const [fabricId, setFabricId] = useState<FabricId>("heavy-cotton");
  const [colorHex, setColorHex] = useState("#4A583E");
  const [price, setPrice] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>();
  const [modelUrl, setModelUrl] = useState<string | undefined>();
  const [occasions, setOccasions] = useState<OccasionId[]>([
    "errand",
    "friends",
  ]);

  const photoRef = useRef<HTMLInputElement | null>(null);
  const glbRef = useRef<HTMLInputElement | null>(null);

  const visibleItems = useMemo(() => {
    const base =
      filter === "all" ? items : items.filter((i) => i.category === filter);
    return [...base].sort((a, b) => {
      if (sortBy === "least") return a.wearDates.length - b.wearDates.length;
      if (sortBy === "most") return b.wearDates.length - a.wearDates.length;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [items, filter, sortBy]);

  const handlePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleGlbFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setModelUrl(URL.createObjectURL(file));
    onToast("GLB ATTACHED");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const colorName = getClosestColorName(colorHex);
    const defaultModel =
      !modelUrl && template === "tee"
        ? "/models/tshirt.glb"
        : !modelUrl && template === "shirt"
        ? "/models/realistic_dress_shirt.glb"
        : modelUrl;

    addItem({
      id: `item-${Date.now()}`,
      name: name.trim() || `${colorName} ${template}`,
      category,
      colorHex: colorHex.toUpperCase(),
      colorName,
      fabricId,
      fit: "regular",
      occasions: occasions.length ? occasions : ["errand"],
      price: price ? Number(price) : undefined,
      wearDates: [],
      createdAt: new Date().toISOString().slice(0, 10),
      template,
      modelUrl: defaultModel,
      photoDataUrl,
    });
    setName("");
    setPrice("");
    setPhotoDataUrl(undefined);
    setModelUrl(undefined);
    setShowAdd(false);
    onToast("PIECE ADDED");
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h1 className="text-xl font-bold text-white tracking-tight">Closet</h1>
          <span className="font-mono text-xs text-[#8c8c8c]">{items.length}</span>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-black text-xs font-bold uppercase tracking-widest active:scale-95 transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Piece
        </button>
      </div>

      {/* Filter Chips + Sort */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest whitespace-nowrap border transition ${
                filter === f.id
                  ? "bg-white text-black border-white"
                  : "bg-[#0e0e0e] text-[#8c8c8c] border-white/10"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortKey)}
          className="rounded-lg bg-[#0e0e0e] border border-white/10 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#e6e6e6] shrink-0"
        >
          <option value="least" className="bg-[#1a1a1a]">
            Least Worn
          </option>
          <option value="most" className="bg-[#1a1a1a]">
            Most Worn
          </option>
          <option value="recent" className="bg-[#1a1a1a]">
            Recent
          </option>
        </select>
      </div>

      {/* 2-Column Editorial Grid */}
      <div className="grid grid-cols-2 gap-3">
        {visibleItems.map((item) => {
          const status = getItemRotationStatus(item, seasonConfig);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item)}
              className="rounded-2xl bg-[#1a1a1a] border border-white/[0.08] overflow-hidden text-left flex flex-col hover:border-white/25 active:scale-[0.98] transition"
            >
              <div
                className="w-full h-36 p-3 flex items-center justify-center relative"
                style={{
                  background:
                    "radial-gradient(circle at 50% 42%, #2A2825 0%, #1D1C1A 100%)",
                }}
              >
                <GarmentVisual item={item} show3DBadge className="w-full h-full" />
                {status && (
                  <span
                    className={`absolute top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-widest border ${
                      status === "Avoid Color"
                        ? "bg-[#0e0e0e]/90 border-rose-400/40 text-rose-400"
                        : status === "Overused"
                        ? "bg-[#0e0e0e]/90 border-white/20 text-[#e6e6e6]"
                        : "bg-[#0e0e0e]/90 border-emerald-400/30 text-emerald-400"
                    }`}
                  >
                    {status}
                  </span>
                )}
              </div>

              <div className="p-3 space-y-1">
                <div className="text-xs font-bold text-white truncate">
                  {item.name}
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#8c8c8c]">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                      style={{ backgroundColor: item.colorHex }}
                    />
                    <span className="truncate">
                      {FABRIC_PRESETS[item.fabricId].label}
                    </span>
                  </span>
                  <span className="font-mono shrink-0 ml-1">
                    {item.wearDates.length} wears
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Add Piece Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl bg-[#1a1a1a] border border-white/10 p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-widest text-white">
                Add Piece
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => photoRef.current?.click()}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[10px] font-bold uppercase tracking-widest text-white"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                {photoDataUrl ? "Photo Ready" : "Upload Photo"}
              </button>
              <button
                type="button"
                onClick={() => glbRef.current?.click()}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[10px] font-bold uppercase tracking-widest text-white"
              >
                <Upload className="w-3.5 h-3.5" />
                {modelUrl ? "GLB Ready" : "Import .GLB"}
              </button>
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoFile}
                className="hidden"
              />
              <input
                ref={glbRef}
                type="file"
                accept=".glb,.gltf"
                onChange={handleGlbFile}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select
                value={category}
                onChange={(e) => {
                  const cat = e.target.value as ClosetCategory;
                  setCategory(cat);
                  setTemplate(DEFAULT_TEMPLATE_BY_CAT[cat]);
                }}
                className="rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="outer" className="bg-[#1a1a1a]">
                  Outer
                </option>
                <option value="tops" className="bg-[#1a1a1a]">
                  Tops
                </option>
                <option value="bottoms" className="bg-[#1a1a1a]">
                  Bottoms
                </option>
                <option value="shoes" className="bg-[#1a1a1a]">
                  Shoes
                </option>
              </select>

              <select
                value={fabricId}
                onChange={(e) => setFabricId(e.target.value as FabricId)}
                className="rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white"
              >
                {FABRIC_LIST.map((f) => (
                  <option key={f.id} value={f.id} className="bg-[#1a1a1a]">
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Piece name"
                className="rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-white/25"
              />
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Price ₹"
                className="rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs font-mono text-white placeholder:text-white/25"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["home", "errand", "friends", "serious"] as OccasionId[]).map(
                (occ) => {
                  const active = occasions.includes(occ);
                  return (
                    <button
                      key={occ}
                      type="button"
                      onClick={() =>
                        setOccasions((prev) =>
                          prev.includes(occ)
                            ? prev.filter((o) => o !== occ)
                            : [...prev, occ]
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest border ${
                        active
                          ? "bg-white text-black border-white"
                          : "bg-[#0e0e0e] text-[#8c8c8c] border-white/10"
                      }`}
                    >
                      {occ}
                    </button>
                  );
                }
              )}
            </div>

            <ColorPicker2D
              compact
              value={colorHex}
              onChange={setColorHex}
              seasonConfig={seasonConfig}
            />

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-white text-black text-xs font-bold uppercase tracking-widest"
            >
              Save to Closet
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
