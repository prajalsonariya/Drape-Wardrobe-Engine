"use client";

import React, { useEffect, useRef } from "react";
import { FabricRelighter } from "@/webgl/fabricRelighter";
import {
  DEFAULT_OUTFIT,
  PrimaryGarmentTab,
  useStudioStore,
} from "@/store/useStudioStore";

interface LiveTemplatePreviewProps {
  slot: PrimaryGarmentTab;
  templateId: string;
  hex: string;
  className?: string;
}

/**
 * Compact live WebGL2 garment preview (transparent background) so it sits
 * cleanly over any matte studio surface / overhead spotlight pool.
 */
export const LiveTemplatePreview: React.FC<LiveTemplatePreviewProps> = ({
  slot,
  templateId,
  hex,
  className = "w-full h-full",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FabricRelighter | null>(null);
  const shaderParams = useStudioStore((s) => s.shaderParams);
  const assetOverrides = useStudioStore((s) => s.assetOverrides);
  const soleTone = useStudioStore((s) => s.soleTone);

  const renderNow = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const previewOutfit = {
      ...DEFAULT_OUTFIT,
      [slot]: {
        ...DEFAULT_OUTFIT[slot],
        templateId,
        hex,
      },
    };
    engine.render({
      outfit: previewOutfit,
      viewMode: "solo",
      selectedGarment: slot,
      params: shaderParams,
      soleTone,
      compareOriginal: false,
      sceneMood: "gallery",
      environmentOnClothes: false,
      zoom: 1,
      pan: { x: 0, y: 0 },
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const engine = new FabricRelighter(canvas, () => {
        renderNow();
      });
      engineRef.current = engine;
      engine.syncAssets(useStudioStore.getState().assetOverrides);
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      // ignore if WebGL2 unavailable
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.syncAssets(assetOverrides);
  }, [assetOverrides]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const aspect = 3 / 5;
      let cssH = rect.height;
      let cssW = cssH * aspect;
      if (cssW > rect.width) {
        cssW = rect.width;
        cssH = cssW / aspect;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      canvas.width = Math.max(240, Math.round(cssW * dpr));
      canvas.height = Math.max(400, Math.round(cssH * dpr));
      renderNow();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, templateId, hex]);

  useEffect(() => {
    renderNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, templateId, hex, shaderParams, soleTone]);

  return (
    <div
      ref={containerRef}
      className={`flex items-center justify-center overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="block pointer-events-none" />
    </div>
  );
};
