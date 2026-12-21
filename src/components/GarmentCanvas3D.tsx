"use client";

import React, { useEffect, useRef } from "react";
import { GarmentTemplate } from "@/types/wardrobe";
import { hexToRgb } from "@/engine/colorScience";

const TEMPLATE_SRC: Partial<Record<GarmentTemplate, string>> = {
  tee: "/garments/tee-3d.png",
  shirt: "/garments/shirt-3d.png",
  jacket: "/garments/jacket-3d.png",
  blazer: "/garments/blazer-3d.png",
  pants: "/garments/pants-3d.png",
  shorts: "/garments/shorts-3d.png",
  sneakers: "/garments/shoes-3d.png",
  "formal-shoes": "/garments/formal-shoes-3d.png",
};

interface CachedImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

const imageCache = new Map<string, Promise<CachedImage>>();

function loadBaseImage(src: string): Promise<CachedImage> {
  const existing = imageCache.get(src);
  if (existing) return existing;

  const promise = new Promise<CachedImage>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const off = document.createElement("canvas");
      off.width = img.width;
      off.height = img.height;
      const ctx = off.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        reject(new Error("Canvas 2D unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, img.width, img.height).data;
      resolve({ width: img.width, height: img.height, data });
    };
    img.onerror = (err) => reject(err);
    img.src = src;
  });

  imageCache.set(src, promise);
  return promise;
}

interface GarmentCanvas3DProps {
  template: GarmentTemplate;
  colorHex: string;
  className?: string;
  /** Clips inner top cleanly to the torso column so sleeves never poke out behind an open jacket/blazer */
  clipToInnerChest?: boolean;
  isGraphic?: boolean;
}

export const GarmentCanvas3D: React.FC<GarmentCanvas3DProps> = ({
  template,
  colorHex,
  className = "",
  clipToInnerChest = false,
  isGraphic = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const src = TEMPLATE_SRC[template];

  useEffect(() => {
    if (!src) return;
    let cancelled = false;

    loadBaseImage(src)
      .then(({ width, height, data }) => {
        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const { r: tr, g: tg, b: tb } = hexToRgb(colorHex);
        const targetLum = (0.299 * tr + 0.587 * tg + 0.114 * tb) / 255;
        const out = ctx.createImageData(width, height);
        const dst = out.data;

        const minX = clipToInnerChest ? Math.floor(width * 0.25) : 0;
        const maxX = clipToInnerChest ? Math.ceil(width * 0.75) : width;

        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            const a = data[i + 3];
            if (a === 0) continue;

            if (clipToInnerChest && (x < minX || x > maxX)) {
              continue;
            }

            const lum =
              (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
            const shade = lum / 0.68;
            const highlight = Math.max(0, lum - 0.72) * (1.0 - targetLum) * 95;
            const contrastShade =
              targetLum > 0.75
                ? 0.85 * shade + 0.15 * Math.pow(shade, 1.45)
                : shade;

            dst[i] = Math.min(255, Math.max(0, tr * contrastShade + highlight));
            dst[i + 1] = Math.min(255, Math.max(0, tg * contrastShade + highlight));
            dst[i + 2] = Math.min(255, Math.max(0, tb * contrastShade + highlight));
            dst[i + 3] = a;
          }
        }

        ctx.putImageData(out, 0, 0);

        // Subtle graphic print motif on chest for graphic tees
        if (isGraphic && template === "tee") {
          ctx.save();
          ctx.globalAlpha = 0.26;
          ctx.strokeStyle = targetLum > 0.5 ? "#111115" : "#f4f4f5";
          ctx.lineWidth = Math.max(3, width * 0.01);
          const cx = width * 0.5;
          const cy = height * 0.38;
          const r = width * 0.12;
          ctx.strokeRect(cx - r, cy - r * 0.8, r * 2, r * 1.6);
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.65, cy + r * 0.2);
          ctx.lineTo(cx, cy - r * 0.45);
          ctx.lineTo(cx + r * 0.65, cy + r * 0.2);
          ctx.stroke();
          ctx.restore();
        }
      })
      .catch(() => {
        // ignore load errors
      });

    return () => {
      cancelled = true;
    };
  }, [src, colorHex, clipToInnerChest, isGraphic, template]);

  if (!src) {
    return (
      <div
        className={`rounded-xl border border-white/10 ${className}`}
        style={{ backgroundColor: colorHex }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className={`object-contain pointer-events-none select-none ${className}`}
    />
  );
};
