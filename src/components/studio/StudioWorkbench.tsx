"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Ban,
  Bookmark,
  Check,
  Copy,
  List,
  Lock,
  Palette,
  Plus,
  RotateCcw,
  Settings,
  ShoppingBag,
  Shuffle,
  SlidersHorizontal,
  Sun,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import {
  AppTab,
  DEFAULT_SHADER_PARAMS,
  ItemOwnership,
  PrimaryGarmentTab,
  SCENE_MOODS,
  ShaderParams,
  SoleTone,
  StudioAssetKey,
  useStudioStore,
} from "@/store/useStudioStore";
import { GARMENT_TEMPLATES, getTemplateDef } from "@/types/templates";
import { GarmentStageWebGL } from "./GarmentStageWebGL";
import { LightColorPicker2D } from "./LightColorPicker2D";
import { StudioErrorBoundary } from "./StudioErrorBoundary";
import { APP_NAME } from "@/config/app";

const LibraryView = dynamic(() => import("./LibraryView").then((m) => m.LibraryView), { ssr: false });
const AddPieceSheet = dynamic(() => import("./AddPieceSheet").then((m) => m.AddPieceSheet), { ssr: false });
const OutfitBreakdownDrawer = dynamic(
  () => import("./OutfitBreakdownDrawer").then((m) => m.OutfitBreakdownDrawer),
  { ssr: false }
);
const AccountDataSection = dynamic(
  () => import("./AccountDataSection").then((m) => m.AccountDataSection),
  { ssr: false }
);
const CalibrationCardSection = dynamic(
  () => import("./CalibrationCardSection").then((m) => m.CalibrationCardSection),
  { ssr: false }
);
const ColorProfileSheet = dynamic(
  () => import("./ColorProfileSheet").then((m) => m.ColorProfileSheet),
  { ssr: false }
);
const BuyCheckSheet = dynamic(() => import("./BuyCheckSheet").then((m) => m.BuyCheckSheet), { ssr: false });
import { DressMeMode, RoomIntent, StylingOccasion } from "@/core/domain/colorProfile";
import { hexToCielab } from "@/core/color/colorSpace";
import { useCloudSync } from "@/infrastructure/storage/remote/useCloudSync";
import { useBackNavigation } from "@/hooks/useBackNavigation";

const DRESS_ME_MODES: { id: DressMeMode; label: string }[] = [
  { id: "best_match", label: "Best Match" },
  { id: "balanced", label: "Balanced" },
  { id: "full_closet", label: "Full Closet" },
];

const OCCASION_PILLS: { id: StylingOccasion; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "errand", label: "Errand" },
  { id: "friends", label: "Friends" },
  { id: "smart_casual", label: "Smart" },
  { id: "serious", label: "Serious" },
];

const ROOM_INTENT_PILLS: { id: RoomIntent; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "authority", label: "Authority" },
  { id: "warmth", label: "Warmth" },
  { id: "focus", label: "Focus" },
  { id: "ease", label: "Ease" },
  { id: "stand_out", label: "Stand Out" },
];

const GARMENT_TABS: { id: PrimaryGarmentTab; label: string }[] = [
  { id: "outer", label: "Jacket" },
  { id: "mid", label: "Mid" },
  { id: "base", label: "Top" },
  { id: "tie", label: "Tie" },
  { id: "bottom", label: "Bottom" },
  { id: "shoes", label: "Shoes" },
];

const OVERRIDE_SLOTS: { key: StudioAssetKey; label: string }[] = [
  { key: "jacket_buttons", label: "Jacket Buttons Mask" },
  { key: "shoes_sole", label: "Shoes Sole Mask" },
  { key: "belt_layer", label: "Belt (Tucked Only)" },
];

const SHADER_SLIDERS: {
  key: keyof ShaderParams;
  label: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: "foldContrast", label: "Fold Contrast", min: 0.8, max: 3.2, step: 0.05 },
  { key: "shadowRichness", label: "Shadow Depth", min: 0, max: 1.4, step: 0.02 },
  { key: "castShadowOpacity", label: "Cast Shadow", min: 0, max: 0.75, step: 0.02 },
  { key: "interiorOcclusion", label: "Interior Occlusion", min: 0.3, max: 1, step: 0.02 },
  { key: "highlightLift", label: "Highlight Lift", min: 0, max: 0.5, step: 0.01 },
  { key: "seamPop", label: "Seam / Detail Pop", min: 0, max: 1.0, step: 0.02 },
  { key: "edgeCleanup", label: "Edge Cleanup", min: 0, max: 1.5, step: 0.05 },
];

export const StudioWorkbench: React.FC = () => {
  const [hydrated, setHydrated] = useState(false);
  const servicesReady = useStudioStore((s) => s.servicesReady);
  useCloudSync(hydrated, servicesReady);
  const [showMoodPopover, setShowMoodPopover] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showLabControls, setShowLabControls] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [showColorProfile, setShowColorProfile] = useState(false);
  const [showBuyCheck, setShowBuyCheck] = useState(false);
  const [showStyleControls, setShowStyleControls] = useState(false);
  const [shuffleIdx, setShuffleIdx] = useState(0);
  const [addSheetProps, setAddSheetProps] = useState<{
    open: boolean;
    slot?: PrimaryGarmentTab;
    templateId?: string;
    hex?: string;
  }>({ open: false });
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const appTab = useStudioStore((s) => s.appTab);
  const library = useStudioStore((s) => s.library);
  const savedOutfits = useStudioStore((s) => s.savedOutfits);
  const activeLibraryItemId = useStudioStore((s) => s.activeLibraryItemId);

  const outfit = useStudioStore((s) => s.outfit);
  const soleTone = useStudioStore((s) => s.soleTone);
  const selectedGarment = useStudioStore((s) => s.selectedGarment);
  const compareOriginal = useStudioStore((s) => s.compareOriginal);
  const suitSynced = useStudioStore((s) => s.suitSynced);
  const shaderParams = useStudioStore((s) => s.shaderParams);
  const assetOverrides = useStudioStore((s) => s.assetOverrides);
  const sceneMood = useStudioStore((s) => s.sceneMood);
  const environmentOnClothes = useStudioStore((s) => s.environmentOnClothes);

  const setAppTab = useStudioStore((s) => s.setAppTab);
  const setSelectedGarment = useStudioStore((s) => s.setSelectedGarment);
  const setCompareOriginal = useStudioStore((s) => s.setCompareOriginal);
  const setSoleTone = useStudioStore((s) => s.setSoleTone);
  const setSceneMood = useStudioStore((s) => s.setSceneMood);
  const setEnvironmentOnClothes = useStudioStore((s) => s.setEnvironmentOnClothes);

  const updateLibraryItem = useStudioStore((s) => s.updateLibraryItem);
  const deleteLibraryItem = useStudioStore((s) => s.deleteLibraryItem);
  const duplicateLibraryItem = useStudioStore((s) => s.duplicateLibraryItem);
  const wearLibraryItemInOutfit = useStudioStore((s) => s.wearLibraryItemInOutfit);
  const clearActiveLibraryItem = useStudioStore((s) => s.clearActiveLibraryItem);

  const setGarmentHex = useStudioStore((s) => s.setGarmentHex);
  const setGarmentTemplate = useStudioStore((s) => s.setGarmentTemplate);
  const toggleOuterEnabled = useStudioStore((s) => s.toggleOuterEnabled);
  const setOuterState = useStudioStore((s) => s.setOuterState);
  const toggleBaseTucked = useStudioStore((s) => s.toggleBaseTucked);
  const toggleMidEnabled = useStudioStore((s) => s.toggleMidEnabled);
  const toggleTieEnabled = useStudioStore((s) => s.toggleTieEnabled);
  const wearFullSuit = useStudioStore((s) => s.wearFullSuit);
  const mixSeparates = useStudioStore((s) => s.mixSeparates);

  const saveCurrentOutfit = useStudioStore((s) => s.saveCurrentOutfit);
  const loadSavedOutfit = useStudioStore((s) => s.loadSavedOutfit);
  const deleteSavedOutfit = useStudioStore((s) => s.deleteSavedOutfit);

  const setShaderParam = useStudioStore((s) => s.setShaderParam);
  const resetShaderParams = useStudioStore((s) => s.resetShaderParams);
  const setAssetOverride = useStudioStore((s) => s.setAssetOverride);
  const clearAssetOverride = useStudioStore((s) => s.clearAssetOverride);
  const hydrateFromServices = useStudioStore((s) => s.hydrateFromServices);
  const activeOrganization = useStudioStore((s) => s.activeOrganization);
  const brandTitle =
    activeOrganization?.branding?.displayTitle ||
    activeOrganization?.name ||
    APP_NAME;
  const colorProfile = useStudioStore((s) => s.colorProfile);
  const wearLogs = useStudioStore((s) => s.wearLogs);
  const lockedSlots = useStudioStore((s) => s.lockedSlots);
  const activeOccasion = useStudioStore((s) => s.activeOccasion);
  const roomIntent = useStudioStore((s) => s.roomIntent);
  const dressMeMode = useStudioStore((s) => s.dressMeMode);
  const lastRecipeCaption = useStudioStore((s) => s.lastRecipeCaption);
  const setActiveOccasion = useStudioStore((s) => s.setActiveOccasion);
  const setRoomIntent = useStudioStore((s) => s.setRoomIntent);
  const setDressMeMode = useStudioStore((s) => s.setDressMeMode);
  const toggleLockSlot = useStudioStore((s) => s.toggleLockSlot);
  const dressMe = useStudioStore((s) => s.dressMe);
  const wearToday = useStudioStore((s) => s.wearToday);
  const vetoCurrentOutfit = useStudioStore((s) => s.vetoCurrentOutfit);

  useEffect(() => {
    setHydrated(true);
    void hydrateFromServices();
  }, [hydrateFromServices]);

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1600);
  };

  useBackNavigation({
    onBack: () => {
      if (addSheetProps.open) {
        setAddSheetProps({ open: false });
        return true;
      }
      if (showColorProfile) {
        setShowColorProfile(false);
        return true;
      }
      if (showBuyCheck) {
        setShowBuyCheck(false);
        return true;
      }
      if (showBreakdown) {
        setShowBreakdown(false);
        return true;
      }
      if (showSettings) {
        setShowSettings(false);
        return true;
      }
      if (showMoodPopover) {
        setShowMoodPopover(false);
        return true;
      }
      if (showStyleControls) {
        setShowStyleControls(false);
        return true;
      }
      if (appTab === "solo") {
        clearActiveLibraryItem();
        setAppTab("outfit");
        return true;
      }
      if (appTab === "library") {
        setAppTab("outfit");
        return true;
      }
      return false;
    },
    onExitWarn: (msg) => {
      setToast(msg);
      setTimeout(() => setToast(null), 2100);
    },
  });

  const activeMood = useMemo(
    () => SCENE_MOODS.find((m) => m.id === sceneMood) ?? SCENE_MOODS[0],
    [sceneMood]
  );
  const isDark = activeMood.isDark;

  const activeSlotState = outfit[selectedGarment];
  const activeDef = getTemplateDef(activeSlotState.templateId);
  const outerDef = getTemplateDef(outfit.outer.templateId);
  const hasBothOuterStates = Boolean(
    outerDef?.states.open && outerDef?.states.closed
  );
  const slotTemplates = useMemo(
    () => GARMENT_TEMPLATES.filter((t) => t.slot === selectedGarment),
    [selectedGarment]
  );
  const libraryItemsForSlot = useMemo(
    () => library.filter((i) => i.slot === selectedGarment),
    [library, selectedGarment]
  );
  const activeLibItem = activeLibraryItemId
    ? library.find((i) => i.id === activeLibraryItemId) ?? null
    : null;

  const hasActiveSuitPiece = useMemo(() => {
    const outerDef = outfit.outer.enabled
      ? getTemplateDef(outfit.outer.templateId)
      : undefined;
    const midDef = outfit.mid.enabled
      ? getTemplateDef(outfit.mid.templateId)
      : undefined;
    const bottomDef = getTemplateDef(outfit.bottom.templateId);
    return Boolean(outerDef?.suitSetId || midDef?.suitSetId || bottomDef?.suitSetId);
  }, [
    outfit.outer.enabled,
    outfit.outer.templateId,
    outfit.mid.enabled,
    outfit.mid.templateId,
    outfit.bottom.templateId,
  ]);

  const liveTelemetryCaption = useMemo(() => {
    if (!colorProfile?.isEnabled) return null;
    const baseL = hexToCielab(outfit.base.hex).L;
    const compareL = outfit.outer.enabled
      ? hexToCielab(outfit.outer.hex).L
      : hexToCielab(outfit.bottom.hex).L;
    const deltaL = Math.abs(compareL - baseL);
    const contrastLabel =
      deltaL >= 42
        ? "High-Contrast"
        : deltaL >= 20
        ? "Balanced Contrast"
        : "Low-Contrast";
    const seasonLabel = colorProfile.seasonLabel ?? "";
    const intentLabel =
      ROOM_INTENT_PILLS.find((p) => p.id === roomIntent)?.label ?? "";
    const occasionLabel =
      OCCASION_PILLS.find((p) => p.id === activeOccasion)?.label ?? "";
    const activeIds = [
      outfit.outer.enabled ? outfit.outer.itemId : "",
      outfit.mid.enabled ? outfit.mid.itemId : "",
      outfit.base.itemId ?? "",
      outfit.bottom.itemId ?? "",
      outfit.shoes.itemId ?? "",
    ].filter(Boolean);
    const sig = activeIds.join("|");
    const recentlyWorn =
      sig.length > 0 &&
      wearLogs.some((log) => {
        const wornMs = Date.parse(log.wornOnDate);
        if (!Number.isFinite(wornMs)) return false;
        const daysAgo = (Date.now() - wornMs) / (1000 * 60 * 60 * 24);
        return daysAgo <= 3 && log.garmentItemIds.join("|") === sig;
      });
    const parts = [contrastLabel];
    if (seasonLabel) parts.push(seasonLabel);
    if (intentLabel && roomIntent !== "auto") parts.push(intentLabel);
    else if (occasionLabel) parts.push(occasionLabel);
    parts.push(recentlyWorn ? "Recently Worn" : "Fresh Rotation");
    return parts.join(" · ");
  }, [
    colorProfile,
    outfit.base.hex,
    outfit.base.itemId,
    outfit.outer.enabled,
    outfit.outer.hex,
    outfit.outer.itemId,
    outfit.mid.enabled,
    outfit.mid.itemId,
    outfit.bottom.hex,
    outfit.bottom.itemId,
    outfit.shoes.itemId,
    roomIntent,
    activeOccasion,
    wearLogs,
  ]);

  if (!hydrated) {
    return <div className="h-dvh w-full bg-[#F4F2EE]" />;
  }

  const handleCopyShader = () => {
    navigator.clipboard?.writeText(JSON.stringify(shaderParams, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleFileUpload = (key: StudioAssetKey, file?: File) => {
    if (!file) return;
    setAssetOverride(key, URL.createObjectURL(file));
    flashToast("Mask updated");
  };

  const headerBorder = isDark ? "border-white/[0.08]" : "border-[#1A1918]/[0.08]";
  const headerText = isDark ? "text-[#F4F2EE]" : "text-[#1A1918]";
  const mutedText = isDark ? "text-white/55" : "text-[#6B665E]";
  const iconHover = isDark ? "hover:bg-white/10" : "hover:bg-[#ECE8E1]";
  const pillTrack = isDark
    ? "bg-white/[0.07] border-white/[0.08]"
    : "bg-[#ECE8E1] border-[#1A1918]/[0.07]";
  const pillActive = isDark
    ? "bg-[#F4F2EE] text-[#1A1918]"
    : "bg-[#1A1918] text-[#F4F2EE]";

  return (
    <div
      className={`h-dvh w-full overflow-hidden flex flex-col ${headerText}`}
      style={{ background: appTab === "library" ? "#F4F2EE" : activeMood.bgStyle }}
    >
      {/* PINNED TOP HEADER */}
      <header
        className={`h-13 px-3 sm:px-6 flex items-center justify-between border-b shrink-0 relative z-30 ${
          appTab === "library"
            ? "border-[#1A1918]/[0.08] text-[#1A1918] bg-[#F4F2EE]"
            : headerBorder
        }`}
      >
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/drape-logo.png"
            alt={brandTitle}
            width={22}
            height={22}
            className="w-[22px] h-[22px] object-contain shrink-0"
          />
          <span className="text-[11px] font-semibold tracking-[0.22em] uppercase">
            {brandTitle}
          </span>
        </div>

        {/* 3 Calm Top Pills: Outfit · Library · Solo */}
        <div
          className={`flex p-0.5 rounded-full border ${
            appTab === "library"
              ? "bg-[#ECE8E1] border-[#1A1918]/[0.07]"
              : pillTrack
          }`}
        >
          {(["outfit", "library", "solo"] as AppTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setAppTab(t);
                if (t !== "solo") clearActiveLibraryItem();
              }}
              className={`px-3 py-1 rounded-full text-[11px] font-medium capitalize transition ${
                appTab === t
                  ? appTab === "library"
                    ? "bg-[#1A1918] text-[#F4F2EE]"
                    : pillActive
                  : appTab === "library"
                  ? "text-[#6B665E] hover:text-[#1A1918]"
                  : `${mutedText} hover:opacity-100`
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Quiet Buy Check, Lighting / Mood & Settings Icons */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setShowBuyCheck(true)}
            aria-label="Buy Check"
            title="Buy Check"
            className={`p-2 rounded-full transition ${
              appTab === "library"
                ? "text-[#6B665E] hover:bg-[#ECE8E1]"
                : `${mutedText} ${iconHover}`
            }`}
          >
            <ShoppingBag className="w-4 h-4" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={() => setShowMoodPopover((v) => !v)}
            aria-label="Lighting and Mood"
            className={`p-2 rounded-full transition ${
              showMoodPopover
                ? appTab === "library"
                  ? "bg-[#1A1918] text-[#F4F2EE]"
                  : pillActive
                : `${appTab === "library" ? "text-[#6B665E] hover:bg-[#ECE8E1]" : `${mutedText} ${iconHover}`}`
            }`}
          >
            <Sun className="w-4 h-4" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            aria-label="Settings"
            className={`p-2 rounded-full transition ${
              appTab === "library"
                ? "text-[#6B665E] hover:bg-[#ECE8E1]"
                : `${mutedText} ${iconHover}`
            }`}
          >
            <Settings className="w-4 h-4" strokeWidth={1.7} />
          </button>
        </div>

        {/* Compact Lighting / Mood Popover */}
        {showMoodPopover && (
          <div className="absolute right-3 top-14 z-50 w-60 rounded-2xl bg-[#FAF9F7] text-[#1A1918] border border-[#1A1918]/12 shadow-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6B665E]">
                Scene Mood
              </span>
              <button
                type="button"
                onClick={() => setShowMoodPopover(false)}
                className="p-0.5 rounded-full text-[#6B665E] hover:bg-[#ECE8E1]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1">
              {SCENE_MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSceneMood(m.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${
                    sceneMood === m.id
                      ? "bg-[#1A1918] text-[#F4F2EE]"
                      : "text-[#1A1918] hover:bg-[#ECE8E1]"
                  }`}
                >
                  <span>{m.label}</span>
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/15"
                    style={{ background: m.stageStyle }}
                  />
                </button>
              ))}
            </div>

            <label className="flex items-center justify-between gap-2 pt-2 border-t border-[#1A1918]/10 cursor-pointer">
              <span className="text-xs font-medium text-[#1A1918]">
                Environment on clothes
              </span>
              <input
                type="checkbox"
                checked={environmentOnClothes}
                onChange={(e) => setEnvironmentOnClothes(e.target.checked)}
                className="accent-[#1A1918] w-4 h-4"
              />
            </label>
          </div>
        )}
      </header>

      {/* BODY */}
      {appTab === "library" ? (
        <LibraryView
          onOpenAdd={(slot) => setAddSheetProps({ open: true, slot })}
        />
      ) : appTab === "outfit" && library.length === 0 ? (
        /* EMPTY FIRST-LAUNCH OUTFIT STATE */
        <div
          className="flex-1 min-h-0 flex flex-col items-center justify-center px-6 text-center gap-4"
          style={{ background: activeMood.stageStyle }}
        >
          <div className="space-y-1.5">
            <h2 className="text-base font-medium">Your outfit stage is empty</h2>
            <p className={`text-xs ${mutedText}`}>
              Add garments to your Library to start building outfits.
            </p>
          </div>
          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAddSheetProps({ open: true })}
              className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-medium active:scale-95 transition ${pillActive}`}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Piece
            </button>
            <button
              type="button"
              onClick={() => setAppTab("solo")}
              className={`text-xs underline underline-offset-4 ${mutedText}`}
            >
              Preview templates in Solo
            </button>
          </div>
        </div>
      ) : (
        /* PINNED FULL-VIEWPORT STAGE + CONTROL TRAY */
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row lg:items-stretch overflow-hidden">
          {/* STAGE */}
          <section
            className="flex-1 min-h-0 relative overflow-hidden"
            style={{ background: activeMood.stageStyle }}
          >
            <StudioErrorBoundary fallbackTitle="Stage Paused">
              <GarmentStageWebGL
                mode={appTab === "solo" ? "solo" : "outfit"}
                bottomLeftSlot={
                  appTab === "outfit" ? (
                    <button
                    type="button"
                    onClick={() => setShowBreakdown(true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium backdrop-blur-md border shadow-sm transition ${
                      isDark
                        ? "bg-[#1A1918]/85 border-white/12 text-[#F4F2EE]"
                        : "bg-[#FAF9F7]/90 border-[#1A1918]/10 text-[#1A1918]"
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    Breakdown
                  </button>
                ) : undefined
              }
            />
            </StudioErrorBoundary>
          </section>

          {/* PINNED BOTTOM TRAY (Mobile) / RIGHT RAIL (Desktop) */}
          <aside className="shrink-0 w-full lg:w-[376px] bg-[#FAF9F7] text-[#1A1918] border-t lg:border-t-0 lg:border-l border-[#1A1918]/[0.09] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:p-5 space-y-3 max-h-[44dvh] lg:max-h-full overflow-y-auto">
            {/* Garment Selector Tabs */}
            <div className="grid grid-cols-6 border-b border-[#1A1918]/10">
              {GARMENT_TABS.map((tab) => {
                const isSelected = selectedGarment === tab.id;
                const isOff =
                  appTab === "outfit" &&
                  ((tab.id === "outer" && !outfit.outer.enabled) ||
                    (tab.id === "mid" && !outfit.mid.enabled) ||
                    (tab.id === "tie" && !outfit.tie.enabled));
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setSelectedGarment(tab.id);
                      if (appTab === "solo") clearActiveLibraryItem();
                    }}
                    className={`pb-2 text-[11px] font-medium transition relative ${
                      isSelected
                        ? "text-[#1A1918]"
                        : isOff
                        ? "text-[#1A1918]/30"
                        : "text-[#6B665E] hover:text-[#1A1918]"
                    }`}
                  >
                    {tab.label}
                    {isSelected && (
                      <span className="absolute bottom-0 inset-x-1.5 h-[1.5px] bg-[#1A1918] rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* OUTFIT MODE CONTROLS */}
            {appTab === "outfit" && (
              <>
                {/* Compact Dress Me Bar + Collapsible Occasion / Intent / Mode */}
                <div className="space-y-1.5 pb-1 border-b border-[#1A1918]/[0.06]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const caption = dressMe(shuffleIdx);
                        setShuffleIdx((prev) => prev + 1);
                        flashToast(
                          caption ? "Outfit updated" : "Add Top, Bottom & Shoes first"
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1A1918] text-[#F4F2EE] text-[10px] font-medium"
                    >
                      <Shuffle className="w-3 h-3" />
                      Dress Me
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowStyleControls((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] font-medium transition ${
                        showStyleControls
                          ? "bg-[#ECE8E1] border-[#1A1918]/35 text-[#1A1918]"
                          : "border-[#1A1918]/15 text-[#6B665E] hover:text-[#1A1918]"
                      }`}
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      {OCCASION_PILLS.find((o) => o.id === activeOccasion)?.label}
                      {roomIntent !== "auto"
                        ? ` · ${ROOM_INTENT_PILLS.find((i) => i.id === roomIntent)?.label}`
                        : ""}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLockSlot(selectedGarment)}
                      title={
                        lockedSlots[selectedGarment]
                          ? "Unlock slot"
                          : "Lock current piece while shuffling"
                      }
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] font-medium ${
                        lockedSlots[selectedGarment]
                          ? "bg-[#ECE8E1] border-[#1A1918]/40 text-[#1A1918]"
                          : "border-[#1A1918]/15 text-[#6B665E]"
                      }`}
                    >
                      {lockedSlots[selectedGarment] ? (
                        <Lock className="w-3 h-3" />
                      ) : (
                        <Unlock className="w-3 h-3" />
                      )}
                      {lockedSlots[selectedGarment] ? "Locked" : "Lock"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        wearToday();
                        flashToast("Logged as worn today");
                      }}
                      className="px-2 py-1 rounded-full border border-[#1A1918]/15 text-[10px] font-medium text-[#1A1918]"
                    >
                      Wear
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        vetoCurrentOutfit();
                        flashToast("Combo vetoed");
                      }}
                      title="Never suggest this combo again"
                      className="p-1 rounded-full border border-[#1A1918]/15 text-[#6B665E] hover:text-[#1A1918]"
                    >
                      <Ban className="w-3 h-3" />
                    </button>
                  </div>

                  {showStyleControls && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pr-3">
                        {OCCASION_PILLS.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => {
                              setActiveOccasion(o.id);
                              setShuffleIdx(0);
                            }}
                            className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-medium border transition ${
                              activeOccasion === o.id
                                ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                                : "border-[#1A1918]/12 text-[#6B665E] hover:text-[#1A1918]"
                            }`}
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pr-3">
                        {ROOM_INTENT_PILLS.map((intent) => (
                          <button
                            key={intent.id}
                            type="button"
                            onClick={() => {
                              setRoomIntent(intent.id);
                              setShuffleIdx(0);
                            }}
                            className={`shrink-0 px-2 py-0.5 rounded-full text-[9px] font-medium border transition ${
                              roomIntent === intent.id
                                ? "bg-[#ECE8E1] border-[#1A1918]/35 text-[#1A1918]"
                                : "border-[#1A1918]/10 text-[#6B665E] hover:text-[#1A1918]"
                            }`}
                          >
                            {intent.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1 p-0.5 rounded-full bg-[#ECE8E1] border border-[#1A1918]/[0.08]">
                        {DRESS_ME_MODES.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setDressMeMode(m.id);
                              setShuffleIdx(0);
                            }}
                            className={`flex-1 py-1 rounded-full text-[9px] font-medium transition ${
                              dressMeMode === m.id
                                ? "bg-[#1A1918] text-[#F4F2EE]"
                                : "text-[#6B665E] hover:text-[#1A1918]"
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {liveTelemetryCaption && (
                    <div className="text-[10px] text-[#6B665E] truncate">
                      {liveTelemetryCaption}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleOuterEnabled}
                    className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-medium border transition ${
                      outfit.outer.enabled
                        ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                        : "bg-transparent text-[#6B665E] border-[#1A1918]/15"
                    }`}
                  >
                    Jacket {outfit.outer.enabled ? "On" : "Off"}
                  </button>

                  {outfit.outer.enabled && hasBothOuterStates && (
                    <button
                      type="button"
                      onClick={() =>
                        setOuterState(
                          outfit.outer.state === "open" ? "closed" : "open"
                        )
                      }
                      className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-medium border transition ${
                        outfit.outer.state === "closed"
                          ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                          : "bg-transparent text-[#6B665E] border-[#1A1918]/15"
                      }`}
                    >
                      {outfit.outer.state === "open" ? "Open" : "Closed"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={toggleBaseTucked}
                    className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-medium border transition ${
                      outfit.base.tucked
                        ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                        : "bg-transparent text-[#6B665E] border-[#1A1918]/15"
                    }`}
                  >
                    {outfit.base.tucked ? "Tucked" : "Untucked"}
                  </button>

                  <button
                    type="button"
                    onClick={toggleMidEnabled}
                    className={`py-1.5 px-2.5 rounded-xl text-[11px] font-medium border transition ${
                      outfit.mid.enabled
                        ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                        : "bg-transparent text-[#6B665E] border-[#1A1918]/15"
                    }`}
                  >
                    Mid
                  </button>

                  <button
                    type="button"
                    onClick={toggleTieEnabled}
                    className={`py-1.5 px-2.5 rounded-xl text-[11px] font-medium border transition ${
                      outfit.tie.enabled
                        ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                        : "bg-transparent text-[#6B665E] border-[#1A1918]/15"
                    }`}
                  >
                    Tie
                  </button>
                </div>

                {/* Slot Library Items + quick + Add tile */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setAddSheetProps({ open: true, slot: selectedGarment })
                    }
                    className="shrink-0 flex items-center gap-1 px-3 py-2 rounded-xl border border-dashed border-[#1A1918]/25 text-[11px] font-medium text-[#6B665E] hover:text-[#1A1918] hover:border-[#1A1918]/50 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>

                  {libraryItemsForSlot.map((item) => {
                    const active = activeSlotState.itemId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => wearLibraryItemInOutfit(item)}
                        className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-medium transition ${
                          active
                            ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                            : "bg-[#F4F2EE] text-[#1A1918] border-[#1A1918]/10 hover:border-[#1A1918]/30"
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: item.hex }}
                        />
                        <span className="truncate max-w-[110px]">{item.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Suit Actions (only when a blazer, waistcoat, or suit trouser is active) */}
                {hasActiveSuitPiece && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={wearFullSuit}
                      className={`py-1.5 rounded-xl text-[11px] font-medium border transition ${
                        suitSynced
                          ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                          : "border-[#1A1918]/15 text-[#1A1918]"
                      }`}
                    >
                      Wear 3-Piece Suit
                    </button>
                    <button
                      type="button"
                      onClick={mixSeparates}
                      className={`py-1.5 rounded-xl text-[11px] font-medium border transition ${
                        !suitSynced
                          ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                          : "border-[#1A1918]/15 text-[#1A1918]"
                      }`}
                    >
                      Mix / Separates
                    </button>
                  </div>
                )}

                {/* Sole Tone when Shoes tab is selected */}
                {selectedGarment === "shoes" && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-widest text-[#6B665E] mr-1">
                      Sole
                    </span>
                    {(["cream", "white", "gum", "tonal"] as SoleTone[]).map(
                      (tone) => (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => setSoleTone(tone)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-medium capitalize border transition ${
                            soleTone === tone
                              ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                              : "border-[#1A1918]/15 text-[#6B665E]"
                          }`}
                        >
                          {tone}
                        </button>
                      )
                    )}
                  </div>
                )}

                {/* Save Outfit + Minimal Saved Strip */}
                <div className="flex items-center gap-2 pt-1 border-t border-[#1A1918]/[0.08]">
                  <button
                    type="button"
                    onClick={() => {
                      saveCurrentOutfit(`Outfit ${savedOutfits.length + 1}`);
                      flashToast("Outfit saved");
                    }}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1A1918] text-[#F4F2EE] text-[11px] font-medium active:scale-95 transition"
                  >
                    <Bookmark className="w-3 h-3" />
                    Save Outfit
                  </button>

                  {savedOutfits.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      {savedOutfits.map((fit) => (
                        <div
                          key={fit.id}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F2EE] border border-[#1A1918]/10 text-[10px] font-medium"
                        >
                          <button
                            type="button"
                            onClick={() => loadSavedOutfit(fit.id)}
                          >
                            {fit.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSavedOutfit(fit.id)}
                            aria-label="Delete saved outfit"
                            className="text-[#6B665E] hover:text-[#1A1918]"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* SOLO MODE CONTROLS (No outfit-level toggles!) */}
            {appTab === "solo" && (
              <div className="space-y-3">
                {/* Template selector */}
                <div className="flex flex-wrap gap-1.5">
                  {slotTemplates.map((tpl) => {
                    const isActive = activeSlotState.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setGarmentTemplate(selectedGarment, tpl.id);
                          if (activeLibItem) {
                            updateLibraryItem(activeLibItem.id, {
                              templateId: tpl.id,
                            });
                          }
                        }}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium border transition ${
                          isActive
                            ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                            : "border-[#1A1918]/15 text-[#6B665E] hover:text-[#1A1918]"
                        }`}
                      >
                        {tpl.label}
                      </button>
                    );
                  })}
                </div>

                {/* Color Picker */}
                <LightColorPicker2D
                  value={activeSlotState.hex}
                  onChange={(hex) => setGarmentHex(selectedGarment, hex)}
                />

                {/* Editing an existing Library Item vs Previewing a Template */}
                {activeLibItem ? (
                  <div className="space-y-2.5 pt-2 border-t border-[#1A1918]/10">
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={activeLibItem.name}
                        onChange={(e) =>
                          updateLibraryItem(activeLibItem.id, {
                            name: e.target.value,
                          })
                        }
                        className="col-span-2 rounded-lg bg-[#F4F2EE] border border-[#1A1918]/10 px-2.5 py-1.5 text-xs outline-none"
                      />
                      <select
                        value={activeLibItem.status}
                        onChange={(e) =>
                          updateLibraryItem(activeLibItem.id, {
                            status: e.target.value as ItemOwnership,
                          })
                        }
                        className="rounded-lg bg-[#F4F2EE] border border-[#1A1918]/10 px-2 py-1.5 text-xs outline-none"
                      >
                        <option value="owned">Owned</option>
                        <option value="wishlist">Wishlist</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => wearLibraryItemInOutfit(activeLibItem)}
                        className="py-2 rounded-xl bg-[#1A1918] text-[#F4F2EE] text-[11px] font-medium"
                      >
                        Wear
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          duplicateLibraryItem(activeLibItem.id);
                          flashToast("Duplicated");
                        }}
                        className="py-2 rounded-xl border border-[#1A1918]/15 text-[11px] font-medium"
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteLibraryItem(activeLibItem.id);
                          flashToast("Deleted");
                        }}
                        className="py-2 rounded-xl border border-[#1A1918]/15 text-[11px] font-medium text-[#6B665E] hover:text-[#1A1918] inline-flex items-center justify-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setAddSheetProps({
                        open: true,
                        slot: selectedGarment,
                        templateId: activeSlotState.templateId,
                        hex: activeSlotState.hex,
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#1A1918] text-[#F4F2EE] text-xs font-medium active:scale-[0.99] transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add to Library
                  </button>
                )}
              </div>
            )}
          </aside>
        </main>
      )}

      {/* SETTINGS DRAWER (Shader Lab behind Show Lab Controls, Replace PNG, Hold: Original) */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-[#1A1918]/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#FAF9F7] text-[#1A1918] border border-[#1A1918]/12 p-5 shadow-2xl space-y-4 max-h-[86dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.16em]">
                Settings
              </span>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="p-1.5 rounded-full text-[#6B665E] hover:bg-[#ECE8E1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Hold: Original A/B check */}
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#F4F2EE] border border-[#1A1918]/[0.08]">
              <span className="text-xs font-medium">Compare Original PNG</span>
              <button
                type="button"
                onPointerDown={() => setCompareOriginal(true)}
                onPointerUp={() => setCompareOriginal(false)}
                onPointerLeave={() => setCompareOriginal(false)}
                onClick={() => setCompareOriginal(!compareOriginal)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium border transition ${
                  compareOriginal
                    ? "bg-[#1A1918] text-[#F4F2EE] border-[#1A1918]"
                    : "border-[#1A1918]/20 text-[#1A1918]"
                }`}
              >
                {compareOriginal ? "Showing Original" : "Toggle Original"}
              </button>
            </div>

            {/* Optional Masks Upload */}
            <div className="space-y-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B665E]">
                Upload / Replace Mask PNG
              </span>
              {OVERRIDE_SLOTS.map((slot) => {
                const isOverridden = Boolean(assetOverrides[slot.key]);
                return (
                  <div
                    key={slot.key}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileUpload(slot.key, e.dataTransfer.files?.[0]);
                    }}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F4F2EE] border border-dashed border-[#1A1918]/15"
                  >
                    <span className="text-xs font-medium">{slot.label}</span>
                    <div className="flex items-center gap-1.5">
                      {isOverridden && (
                        <button
                          type="button"
                          onClick={() => clearAssetOverride(slot.key)}
                          className="text-[10px] text-[#6B665E] underline"
                        >
                          Reset
                        </button>
                      )}
                      <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-[#1A1918] text-[#F4F2EE] text-[10px] font-medium">
                        {isOverridden ? "Replaced" : "Choose PNG"}
                        <input
                          type="file"
                          accept="image/png,image/webp"
                          className="hidden"
                          onChange={(e) =>
                            handleFileUpload(slot.key, e.target.files?.[0])
                          }
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Show Lab Controls toggle */}
            <div className="pt-2 border-t border-[#1A1918]/10 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-medium">Show Lab Controls</span>
                <input
                  type="checkbox"
                  checked={showLabControls}
                  onChange={(e) => setShowLabControls(e.target.checked)}
                  className="accent-[#1A1918] w-4 h-4"
                />
              </label>

              {showLabControls && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B665E]">
                      Shader Lab v2
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyShader}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium border border-[#1A1918]/15 hover:bg-[#ECE8E1]"
                      >
                        {copied ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copied ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        onClick={resetShaderParams}
                        aria-label="Reset shader values"
                        className="p-1 rounded-md border border-[#1A1918]/15 text-[#6B665E] hover:text-[#1A1918]"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {SHADER_SLIDERS.map((spec) => (
                      <label key={spec.key} className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#6B665E]">{spec.label}</span>
                          <span className="font-mono">
                            {shaderParams[spec.key].toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={spec.min}
                          max={spec.max}
                          step={spec.step}
                          value={shaderParams[spec.key]}
                          onChange={(e) =>
                            setShaderParam(spec.key, Number(e.target.value))
                          }
                          className="w-full accent-[#1A1918]"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="text-[10px] text-[#6B665E]">
                    Defaults: contrast {DEFAULT_SHADER_PARAMS.foldContrast} · depth{" "}
                    {DEFAULT_SHADER_PARAMS.shadowRichness} · lift{" "}
                    {DEFAULT_SHADER_PARAMS.highlightLift} · seam{" "}
                    {DEFAULT_SHADER_PARAMS.seamPop} · edge{" "}
                    {DEFAULT_SHADER_PARAMS.edgeCleanup}
                  </div>
                </div>
              )}
            </div>

            {/* ACCOUNT & DATA (Local Session Mode: Profile, Switcher, Backup, Reset) */}
            <AccountDataSection onToast={flashToast} />

            {/* COLOR PROFILE RULEBOOK (Decoupled — OFF until explicitly activated) */}
            <div className="pt-3 border-t border-[#1A1918]/10 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B665E]">
                  Color Profile
                </div>
                <div className="text-[11px] text-[#1A1918]">
                  {colorProfile?.isEnabled
                    ? `${colorProfile.seasonLabel} · Active`
                    : "Neutral (Off by default)"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  setShowColorProfile(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1A1918] text-[#F4F2EE] text-[11px] font-medium"
              >
                <Palette className="w-3.5 h-3.5" />
                {colorProfile ? "Edit" : "Configure"}
              </button>
            </div>

            {/* COLOR CALIBRATION CARD (Pure Vector SVG + True 100% A4 Print Sheet) */}
            <CalibrationCardSection />
          </div>
        </div>
      )}

      {/* ADD PIECE 3-STEP SHEET */}
      {addSheetProps.open && (
        <AddPieceSheet
          initialSlot={addSheetProps.slot}
          initialTemplateId={addSheetProps.templateId}
          initialHex={addSheetProps.hex}
          onNeedCalibrationCard={() => {
            setAddSheetProps({ open: false });
            setShowSettings(true);
          }}
          onClose={() => setAddSheetProps({ open: false })}
        />
      )}

      {/* OUTFIT BREAKDOWN DRAWER */}
      {showBreakdown && (
        <OutfitBreakdownDrawer
          onClose={() => setShowBreakdown(false)}
          onSwapSlot={(slot) => setSelectedGarment(slot)}
        />
      )}

      {/* MODULE 2: 5-STEP COLOR PROFILE BUILDER */}
      {showColorProfile && (
        <ColorProfileSheet
          onClose={() => setShowColorProfile(false)}
          onToast={flashToast}
        />
      )}

      {/* MODULE 2: DELIBERATE BUY CHECK */}
      {showBuyCheck && (
        <BuyCheckSheet
          onNeedCalibrationCard={() => {
            setShowBuyCheck(false);
            setShowSettings(true);
          }}
          onClose={() => setShowBuyCheck(false)}
        />
      )}

      {/* QUIET TOAST */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[60] px-3.5 py-1.5 rounded-full bg-[#1A1918] text-[#F4F2EE] text-[11px] font-medium shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
