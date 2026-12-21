"use client";

import React, { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { FabricRelighter } from "@/webgl/fabricRelighter";
import {
  PrimaryGarmentTab,
  SCENE_MOODS,
  useStudioStore,
} from "@/store/useStudioStore";

const MIN_ZOOM = 1.0;
const MAX_ZOOM = 4.0;

interface GarmentStageWebGLProps {
  mode: "outfit" | "solo";
  bottomLeftSlot?: React.ReactNode;
}

export const GarmentStageWebGL: React.FC<GarmentStageWebGLProps> = ({
  mode,
  bottomLeftSlot,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FabricRelighter | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [assetTick, setAssetTick] = useState(0);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const panDragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  const outfit = useStudioStore((s) => s.outfit);
  const soleTone = useStudioStore((s) => s.soleTone);
  const compareOriginal = useStudioStore((s) => s.compareOriginal);
  const selectedGarment = useStudioStore((s) => s.selectedGarment);
  const shaderParams = useStudioStore((s) => s.shaderParams);
  const assetOverrides = useStudioStore((s) => s.assetOverrides);
  const sceneMood = useStudioStore((s) => s.sceneMood);
  const environmentOnClothes = useStudioStore((s) => s.environmentOnClothes);
  const setSelectedGarment = useStudioStore((s) => s.setSelectedGarment);

  const isDarkScene =
    SCENE_MOODS.find((m) => m.id === sceneMood)?.isDark ?? false;

  // Reset zoom cleanly when switching between Outfit and Solo
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [mode]);

  // Initialize WebGL2 engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onContextLost = (event: Event) => {
      event.preventDefault();
      setWebglError("Graphics context paused — tap to restore.");
    };
    const onContextRestored = () => {
      setWebglError(null);
      setAssetTick((t) => t + 1);
    };

    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    try {
      const engine = new FabricRelighter(canvas, () => {
        setAssetTick((t) => t + 1);
      });
      engineRef.current = engine;
      engine.syncAssets(useStudioStore.getState().assetOverrides);
      return () => {
        canvas.removeEventListener("webglcontextlost", onContextLost);
        canvas.removeEventListener("webglcontextrestored", onContextRestored);
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      setWebglError(
        err instanceof Error ? err.message : "WebGL2 unavailable"
      );
    }
  }, []);

  // Sync uploaded asset overrides
  useEffect(() => {
    engineRef.current?.syncAssets(assetOverrides);
  }, [assetOverrides]);

  // Resize WebGL2 drawing buffer to crisp DPR up to 3x
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const STAGE_ASPECT = 3 / 5;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const padX = 12;
      const padY = 14;
      const availW = Math.max(120, rect.width - padX * 2);
      const availH = Math.max(180, rect.height - padY * 2);

      let cssW = availW;
      let cssH = cssW / STAGE_ASPECT;
      if (cssH > availH) {
        cssH = availH;
        cssW = cssH * STAGE_ASPECT;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.max(360, Math.round(cssW * dpr));
      const h = Math.max(600, Math.round(cssH * dpr));

      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const st = useStudioStore.getState();
      engineRef.current?.render({
        outfit: st.outfit,
        viewMode: mode,
        selectedGarment: st.selectedGarment,
        params: st.shaderParams,
        soleTone: st.soleTone,
        compareOriginal: st.compareOriginal,
        sceneMood: st.sceneMood,
        environmentOnClothes: st.environmentOnClothes,
        zoom,
        pan,
      });
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // On-demand WebGL2 redraw (including GPU zoom & pan!)
  useEffect(() => {
    engineRef.current?.render({
      outfit,
      viewMode: mode,
      selectedGarment,
      params: shaderParams,
      soleTone,
      compareOriginal,
      sceneMood,
      environmentOnClothes,
      zoom,
      pan,
    });
  }, [
    outfit,
    mode,
    selectedGarment,
    shaderParams,
    soleTone,
    compareOriginal,
    sceneMood,
    environmentOnClothes,
    zoom,
    pan,
    assetTick,
  ]);

  const clampZoom = (z: number) =>
    Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(z.toFixed(2))));

  const clampPan = (p: { x: number; y: number }, z: number) => {
    if (z <= 1) return { x: 0, y: 0 };
    const limit = (z - 1) * 0.5;
    return {
      x: Math.max(-limit, Math.min(limit, p.x)),
      y: Math.max(-limit, Math.min(limit, p.y)),
    };
  };

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleZoomBy = (delta: number) => {
    setZoom((prev) => {
      const next = clampZoom(prev + delta);
      setPan((p) => clampPan(p, next));
      return next;
    });
  };

  // Cursor-anchored mouse wheel zoom directly in WebGL2 coordinates
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = (e.clientX - rect.left) / rect.width - 0.5;
    const cy = (e.clientY - rect.top) / rect.height - 0.5;

    const nextZoom = clampZoom(zoom + (e.deltaY < 0 ? 0.25 : -0.25));
    if (nextZoom === zoom) return;

    const ratio = nextZoom / zoom;
    const nextPan = clampPan(
      {
        x: cx - (cx - pan.x) * ratio,
        y: cy - (cy - pan.y) * ratio,
      },
      nextZoom
    );
    setZoom(nextZoom);
    setPan(nextPan);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist, zoom };
      panDragRef.current.active = false;
      return;
    }

    panDragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const next = clampZoom(
        pinchStartRef.current.zoom * (dist / Math.max(1, pinchStartRef.current.dist))
      );
      setZoom(next);
      setPan((p) => clampPan(p, next));
      return;
    }

    const drag = panDragRef.current;
    const canvas = canvasRef.current;
    if (!drag.active || !canvas) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;

    if (zoom > 1 && drag.moved) {
      const rect = canvas.getBoundingClientRect();
      setPan(
        clampPan(
          {
            x: drag.origX + dx / Math.max(1, rect.width),
            y: drag.origY + dy / Math.max(1, rect.height),
          },
          zoom
        )
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasTap =
      pointersRef.current.size === 1 &&
      panDragRef.current.active &&
      !panDragRef.current.moved;

    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    panDragRef.current.active = false;

    if (wasTap && mode === "outfit" && canvasRef.current && engineRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const hit = engineRef.current.hitTest(nx, ny, zoom, pan);
      if (hit && hit !== "belt") {
        setSelectedGarment(hit as PrimaryGarmentTab);
      }
    }
  };

  const handleDoubleClick = () => {
    if (zoom > 1.05) {
      handleReset();
    } else {
      setZoom(2.2);
    }
  };

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center text-xs opacity-60 px-6 text-center">
        {webglError}
      </div>
    );
  }

  const pillSurface = isDarkScene
    ? "bg-[#1A1918]/85 border-white/12 text-[#F4F2EE]"
    : "bg-[#FAF9F7]/90 border-[#1A1918]/10 text-[#1A1918]";

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      className={`absolute inset-0 flex items-center justify-center overflow-hidden touch-none select-none ${
        zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
      }`}
    >
      <canvas ref={canvasRef} className="block pointer-events-none" />

      {/* Optional bottom-left corner slot (e.g., Breakdown pill in Outfit mode) */}
      {bottomLeftSlot && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-3 z-10"
        >
          {bottomLeftSlot}
        </div>
      )}

      {/* Razor-Sharp Zoom Pill (100% – 400%) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className={`absolute bottom-3 right-3 z-10 flex items-center gap-0.5 backdrop-blur-md border rounded-full p-0.5 shadow-sm ${pillSurface}`}
      >
        <button
          type="button"
          onClick={() => handleZoomBy(-0.25)}
          disabled={zoom <= MIN_ZOOM}
          aria-label="Zoom out"
          className="p-1.5 rounded-full hover:bg-black/10 disabled:opacity-30 transition"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => (zoom > 1.2 ? handleReset() : setZoom(2.2))}
          title="Toggle 220% zoom"
          className="px-1.5 py-1 rounded-full font-mono text-[10px] font-medium hover:bg-black/10 transition min-w-[42px]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => handleZoomBy(0.25)}
          disabled={zoom >= MAX_ZOOM}
          aria-label="Zoom in"
          className="p-1.5 rounded-full hover:bg-black/10 disabled:opacity-30 transition"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset zoom"
            className="p-1.5 rounded-full opacity-70 hover:opacity-100 hover:bg-black/10 transition"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
};
