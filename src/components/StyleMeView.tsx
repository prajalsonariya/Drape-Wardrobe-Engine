"use client";

import React, { useMemo, useState } from "react";
import { Check, Layers, Plus, Sparkles, Wand2 } from "lucide-react";
import {
  GarmentItem,
  MoodConfig,
  OccasionConfig,
  OutfitSelection,
  SavedOutfit,
} from "@/types/wardrobe";
import { generateStyleMeOutfits } from "@/engine/stylingEngine";
import { OutfitStage3D } from "./OutfitStage3D";

interface StyleMeViewProps {
  items: GarmentItem[];
  savedOutfits: SavedOutfit[];
  occasions: OccasionConfig[];
  moods: MoodConfig[];
  selectedOccasionId: string;
  selectedMoodId: string;
  onSelectOccasion: (id: string) => void;
  onSelectMood: (id: string) => void;
  onAddOccasion: (occ: OccasionConfig) => void;
  onAddMood: (mood: MoodConfig) => void;
  onLoadInStudio: (selection: OutfitSelection) => void;
  onWearToday: (
    selection: OutfitSelection,
    occasionId: string,
    moodId: string
  ) => void;
}

export const StyleMeView: React.FC<StyleMeViewProps> = ({
  items,
  savedOutfits,
  occasions,
  moods,
  selectedOccasionId,
  selectedMoodId,
  onSelectOccasion,
  onSelectMood,
  onAddOccasion,
  onAddMood,
  onLoadInStudio,
  onWearToday,
}) => {
  const [layeringOn, setLayeringOn] = useState(true);
  const [mode, setMode] = useState<"favorites" | "balanced" | "untried">(
    "balanced"
  );
  const [newOccName, setNewOccName] = useState("");
  const [newMoodName, setNewMoodName] = useState("");
  const [showCustomForm, setShowCustomForm] = useState(false);

  const occasion =
    occasions.find((o) => o.id === selectedOccasionId) ?? occasions[0];
  const mood = moods.find((m) => m.id === selectedMoodId) ?? moods[0];

  const suggestions = useMemo(
    () =>
      generateStyleMeOutfits(
        items,
        savedOutfits,
        { occasion, mood, layeringOn, mode },
        4
      ),
    [items, savedOutfits, occasion, mood, layeringOn, mode]
  );

  const findItem = (id: string | null) =>
    items.find((i) => i.id === id) ?? null;

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (newOccName.trim()) {
      const id = `occ-${Date.now()}`;
      onAddOccasion({
        id,
        label: newOccName.trim(),
        description: "Custom occasion",
        minFormality: 3,
        maxFormality: 4,
        allowGraphic: false,
        allowShorts: false,
      });
      onSelectOccasion(id);
      setNewOccName("");
    }
    if (newMoodName.trim()) {
      const id = `mood-${Date.now()}`;
      onAddMood({
        id,
        label: newMoodName.trim(),
        description: "Custom mood",
        preferredContrast: "medium",
        preferredWarmth: "any",
        preferLayering: layeringOn,
      });
      onSelectMood(id);
      setNewMoodName("");
    }
    setShowCustomForm(false);
  };

  return (
    <div className="space-y-4 pb-28">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-widest text-white">
          STYLE ME
        </h2>
        <button
          type="button"
          onClick={() => setShowCustomForm((v) => !v)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[11px] font-bold uppercase tracking-widest text-[#8c8c8c] hover:text-white"
        >
          <Plus className="w-3 h-3" />
          CUSTOM
        </button>
      </div>

      {showCustomForm && (
        <form
          onSubmit={handleAddCustom}
          className="p-4 rounded-xl bg-[#1a1a1a] border border-white/10 space-y-2.5"
        >
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
            NEW TAG
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={newOccName}
              onChange={(e) => setNewOccName(e.target.value)}
              placeholder="Occasion"
              className="rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-white/25"
            />
            <input
              type="text"
              value={newMoodName}
              onChange={(e) => setNewMoodName(e.target.value)}
              placeholder="Mood"
              className="rounded-lg bg-[#0e0e0e] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-white/25"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-white text-black text-xs font-bold uppercase tracking-widest"
          >
            SAVE
          </button>
        </form>
      )}

      {/* Occasion Selector */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
          OCCASION
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {occasions.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => onSelectOccasion(o.id)}
              className={`px-3 py-2 rounded-lg text-[11px] font-bold uppercase tracking-widest whitespace-nowrap border transition ${
                o.id === occasion.id
                  ? "bg-white text-black border-white"
                  : "bg-[#0e0e0e] text-[#8c8c8c] border-white/10 hover:text-white hover:border-white/25"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mood Selector */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
          MOOD
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {moods.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMood(m.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-widest whitespace-nowrap border transition ${
                m.id === mood.id
                  ? "bg-white text-black border-white"
                  : "bg-[#0e0e0e] text-[#8c8c8c] border-white/10 hover:text-white hover:border-white/25"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mode Segmented Toggle + Layer Toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 grid grid-cols-3 bg-[#0e0e0e] p-1 rounded-xl border border-white/[0.08]">
          {(
            [
              { id: "balanced", label: "BEST" },
              { id: "untried", label: "UNTRIED" },
              { id: "favorites", label: "SAVED" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition ${
                mode === m.id
                  ? "bg-white text-black"
                  : "text-[#8c8c8c] hover:text-white"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setLayeringOn((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-[10px] font-bold uppercase tracking-widest transition ${
            layeringOn
              ? "bg-white text-black border-white"
              : "bg-[#0e0e0e] text-[#8c8c8c] border-white/10 hover:text-white"
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          LAYER
        </button>
      </div>

      {/* Ranked Outfit Cards */}
      {suggestions.length === 0 ? (
        <div className="rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-8 text-center space-y-2">
          <Wand2 className="w-5 h-5 text-[#8c8c8c] mx-auto" />
          <div className="text-xs font-bold uppercase tracking-widest text-[#8c8c8c]">
            NO MATCHES
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {suggestions.map((sug, idx) => {
            const top = findItem(sug.selection.topId);
            const outer = findItem(sug.selection.outerwearId);
            const bottom = findItem(sug.selection.bottomId);
            const socks = findItem(sug.selection.socksId);
            const shoes = findItem(sug.selection.shoesId);
            const accs = sug.selection.accessoryIds
              .map((id) => findItem(id))
              .filter(Boolean) as GarmentItem[];

            return (
              <div
                key={idx}
                className="rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0e0e0e] border border-white/10 font-mono text-xs font-bold text-white">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {sug.evaluation.score}
                    </span>
                    {sug.isUntried && (
                      <span className="px-2 py-0.5 rounded bg-[#2a2a2a] text-[#e6e6e6] text-[10px] font-bold uppercase tracking-widest">
                        UNTRIED
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
                    {sug.evaluation.harmonyLabel}
                  </span>
                </div>

                <OutfitStage3D
                  top={top}
                  outerwear={outer}
                  bottom={bottom}
                  socks={socks}
                  shoes={shoes}
                  accessories={accs}
                  layeringOn={sug.selection.layeringOn}
                  compact
                />

                <div className="text-[11px] text-[#8c8c8c] text-center truncate">
                  {[outer?.name, top?.name, bottom?.name, shoes?.name]
                    .filter(Boolean)
                    .join(" · ")}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onLoadInStudio(sug.selection)}
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-xs font-bold uppercase tracking-widest text-white hover:border-white/25 active:scale-95 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    OPEN
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onWearToday(sug.selection, occasion.id, mood.id)
                    }
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-white text-black text-xs font-bold uppercase tracking-widest active:scale-95 transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    WEAR
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
