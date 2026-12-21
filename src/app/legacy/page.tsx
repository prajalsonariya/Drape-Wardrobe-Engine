"use client";

import React, { useEffect, useState } from "react";
import { CalendarDays, Shirt, ShoppingBag, Sparkles } from "lucide-react";
import { APP_NAME } from "@/config/app";
import { useWardrobeStore } from "@/store/useWardrobeStore";
import { OutfitBoard } from "@/types/studio";
import { TodayView } from "@/components/ui/TodayView";
import { ClosetView } from "@/components/ui/ClosetView";
import { PlannerView } from "@/components/ui/PlannerView";
import { BuyCheckView } from "@/components/ui/BuyCheckView";
import { ItemDetailModal } from "@/components/ui/ItemDetailModal";

type TabId = "today" | "closet" | "planner" | "buy";

export default function HomePage() {
  const items = useWardrobeStore((s) => s.items);

  const [tab, setTab] = useState<TabId>("today");
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [inspectItemId, setInspectItemId] = useState<string | null>(null);
  const [todayOverrideBoard, setTodayOverrideBoard] =
    useState<OutfitBoard | null>(null);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const inspectItem = inspectItemId
    ? items.find((i) => i.id === inspectItemId) ?? null
    : null;

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#111111] text-[#8c8c8c] text-[10px] font-bold tracking-widest uppercase">
        {APP_NAME}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#111111] text-[#e6e6e6]">
      <div className="mx-auto max-w-md min-h-screen px-4 pt-4 flex flex-col">
        {/* Minimal Calm Header */}
        <header className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold tracking-[0.22em] uppercase text-white">
            {APP_NAME}
          </span>
        </header>

        <main className="flex-1">
          {tab === "today" && (
            <TodayView
              onToast={showToast}
              onInspectItem={(item) => setInspectItemId(item.id)}
              overrideBoard={todayOverrideBoard}
              onClearOverride={() => setTodayOverrideBoard(null)}
            />
          )}
          {tab === "closet" && (
            <ClosetView
              onSelectItem={(item) => setInspectItemId(item.id)}
              onToast={showToast}
            />
          )}
          {tab === "planner" && (
            <PlannerView
              onLoadBoardInToday={(board) => {
                setTodayOverrideBoard(board);
                setTab("today");
              }}
              onToast={showToast}
            />
          )}
          {tab === "buy" && <BuyCheckView onToast={showToast} />}
        </main>
      </div>

      {/* Dedicated Item Detail Page (Interactive 3D Viewer lives here) */}
      {inspectItem && (
        <ItemDetailModal
          item={inspectItem}
          onClose={() => setInspectItemId(null)}
          onToast={showToast}
        />
      )}

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-[#1a1a1a] border border-white/15 text-[10px] font-bold uppercase tracking-widest text-white shadow-2xl">
          {toast}
        </div>
      )}

      {/* Clean Unclipped Bottom Tab Bar with Mobile Safe-Area Padding */}
      <nav
        className="fixed bottom-0 inset-x-0 z-40 bg-[#111111]/95 backdrop-blur-xl border-t border-white/[0.08]"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 8px)" }}
      >
        <div className="mx-auto max-w-md grid grid-cols-4 px-2 pt-2 pb-1">
          {(
            [
              { id: "today", label: "Today", icon: Sparkles },
              { id: "closet", label: "Closet", icon: Shirt },
              { id: "planner", label: "Planner", icon: CalendarDays },
              { id: "buy", label: "Buy Check", icon: ShoppingBag },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition ${
                  active ? "text-white" : "text-[#8c8c8c] hover:text-[#e6e6e6]"
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.7} />
                <span
                  className={`text-[10px] tracking-wide ${
                    active ? "font-bold" : "font-medium"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
