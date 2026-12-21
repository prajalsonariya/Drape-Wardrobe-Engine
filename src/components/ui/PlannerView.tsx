"use client";

import React, { useMemo, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useWardrobeStore } from "@/store/useWardrobeStore";
import { OutfitBoard } from "@/types/studio";
import { GarmentVisual } from "./GarmentVisual";

interface PlannerViewProps {
  onLoadBoardInToday: (board: OutfitBoard) => void;
  onToast: (msg: string) => void;
}

function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  onLoadBoardInToday,
  onToast,
}) => {
  const items = useWardrobeStore((s) => s.items);
  const calendarLogs = useWardrobeStore((s) => s.calendarLogs);
  const savedOutfits = useWardrobeStore((s) => s.savedOutfits);
  const vetoedCombos = useWardrobeStore((s) => s.vetoedCombos);
  const scheduleOutfit = useWardrobeStore((s) => s.scheduleOutfit);
  const removeCalendarEntry = useWardrobeStore((s) => s.removeCalendarEntry);
  const deleteSavedOutfit = useWardrobeStore((s) => s.deleteSavedOutfit);
  const removeVeto = useWardrobeStore((s) => s.removeVeto);

  const [tab, setTab] = useState<"calendar" | "saved" | "vetoed">("calendar");
  const [selectedDate, setSelectedDate] = useState<string>(toIso(new Date()));
  const [monthOffset, setMonthOffset] = useState(0);

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const logByDate = useMemo(
    () => new Map(calendarLogs.map((e) => [e.date, e])),
    [calendarLogs]
  );

  const viewDate = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + monthOffset);
    return d;
  }, [monthOffset]);

  const monthCells = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(toIso(new Date(year, month, day)));
    }
    return cells;
  }, [viewDate]);

  const activeEntry = logByDate.get(selectedDate) ?? null;

  return (
    <div className="space-y-4 pb-28">
      <h1 className="text-xl font-bold text-white tracking-tight">Planner</h1>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 bg-[#0e0e0e] p-1 rounded-xl border border-white/[0.08]">
        {(
          [
            { id: "calendar", label: "Calendar" },
            { id: "saved", label: `Saved (${savedOutfits.length})` },
            { id: "vetoed", label: `Vetoed (${vetoedCombos.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition ${
              tab === t.id ? "bg-white text-black" : "text-[#8c8c8c]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* CALENDAR TAB */}
      {tab === "calendar" && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#1a1a1a] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m - 1)}
                className="p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c] hover:text-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-xs font-bold uppercase tracking-widest text-white">
                {viewDate.toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </div>
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m + 1)}
                className="p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c] hover:text-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 text-center text-[9px] font-bold uppercase tracking-widest text-[#8c8c8c]">
              {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                <div key={i} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((iso, idx) => {
                if (!iso) return <div key={idx} className="h-9" />;
                const entry = logByDate.get(iso);
                const selected = iso === selectedDate;
                const dayNum = Number(iso.slice(8, 10));
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className={`h-9 rounded-lg flex flex-col items-center justify-center gap-0.5 text-xs font-mono transition ${
                      selected
                        ? "bg-white text-black font-bold"
                        : "bg-[#0e0e0e]/60 text-[#e6e6e6] hover:bg-[#2a2a2a]"
                    }`}
                  >
                    <span>{dayNum}</span>
                    {entry && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          selected
                            ? "bg-black"
                            : entry.status === "worn"
                            ? "bg-emerald-400"
                            : "bg-sky-400"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Date Card */}
          <div className="rounded-2xl bg-[#1a1a1a] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-[#8c8c8c]" />
                <span className="font-mono text-xs font-bold text-white">
                  {selectedDate}
                </span>
              </div>
              {activeEntry && (
                <button
                  type="button"
                  onClick={() => removeCalendarEntry(selectedDate)}
                  className="p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c] hover:text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {activeEntry ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  {[
                    activeEntry.board.outerId
                      ? itemMap.get(activeEntry.board.outerId)
                      : null,
                    itemMap.get(activeEntry.board.topId),
                    itemMap.get(activeEntry.board.bottomId),
                    itemMap.get(activeEntry.board.shoesId),
                  ]
                    .filter(Boolean)
                    .map((g) => (
                      <div
                        key={g!.id}
                        className="w-14 h-16 rounded-lg bg-[#23211F] p-1.5 border border-white/[0.06]"
                      >
                        <GarmentVisual item={g!} className="w-full h-full" />
                      </div>
                    ))}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
                    {activeEntry.status} · {activeEntry.occasionId}
                  </span>
                  <button
                    type="button"
                    onClick={() => onLoadBoardInToday(activeEntry.board)}
                    className="px-3 py-1.5 rounded-lg bg-white text-black text-[10px] font-bold uppercase tracking-widest"
                  >
                    Open in Today
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="text-xs text-[#8c8c8c]">No outfit logged</div>
                {savedOutfits.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {savedOutfits.slice(0, 3).map((fit) => (
                      <button
                        key={fit.id}
                        type="button"
                        onClick={() => {
                          scheduleOutfit(selectedDate, fit.board, fit.occasionId);
                          onToast("SCHEDULED");
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[10px] font-bold uppercase tracking-widest text-[#e6e6e6] hover:border-white/25"
                      >
                        + {fit.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SAVED OUTFITS TAB */}
      {tab === "saved" && (
        <div className="space-y-3">
          {savedOutfits.length === 0 ? (
            <div className="rounded-2xl bg-[#1a1a1a] border border-white/[0.08] p-8 text-center text-xs font-bold uppercase tracking-widest text-[#8c8c8c]">
              No saved outfits
            </div>
          ) : (
            savedOutfits.map((fit) => {
              const pieces = [
                fit.board.outerId ? itemMap.get(fit.board.outerId) : null,
                itemMap.get(fit.board.topId),
                itemMap.get(fit.board.bottomId),
                itemMap.get(fit.board.shoesId),
              ].filter(Boolean);

              return (
                <div
                  key={fit.id}
                  className="rounded-2xl bg-[#1a1a1a] border border-white/[0.08] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">{fit.name}</div>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c] mt-0.5">
                        {fit.occasionId}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteSavedOutfit(fit.id)}
                      className="p-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {pieces.map((p) => (
                        <span
                          key={p!.id}
                          className="w-5 h-5 rounded-full border border-white/15"
                          style={{ backgroundColor: p!.colorHex }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => onLoadBoardInToday(fit.board)}
                      className="px-3 py-1.5 rounded-lg bg-white text-black text-[10px] font-bold uppercase tracking-widest"
                    >
                      Load Today
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* VETOED COMBOS TAB */}
      {tab === "vetoed" && (
        <div className="space-y-3">
          {vetoedCombos.length === 0 ? (
            <div className="rounded-2xl bg-[#1a1a1a] border border-white/[0.08] p-8 text-center text-xs font-bold uppercase tracking-widest text-[#8c8c8c]">
              No vetoed combos
            </div>
          ) : (
            vetoedCombos.map((v) => {
              const pieces = [
                v.board.outerId ? itemMap.get(v.board.outerId) : null,
                itemMap.get(v.board.topId),
                itemMap.get(v.board.bottomId),
                itemMap.get(v.board.shoesId),
              ].filter(Boolean);

              return (
                <div
                  key={v.id}
                  className="rounded-2xl bg-[#1a1a1a] border border-white/[0.08] p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-1.5">
                    {pieces.map((p) => (
                      <span
                        key={p!.id}
                        className="w-5 h-5 rounded-full border border-white/15"
                        style={{ backgroundColor: p!.colorHex }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      removeVeto(v.id);
                      onToast("UN-VETOED");
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-[10px] font-bold uppercase tracking-widest text-white"
                  >
                    Restore
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
