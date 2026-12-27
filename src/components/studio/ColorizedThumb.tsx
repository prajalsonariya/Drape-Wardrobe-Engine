"use client";

import React, { useEffect, useRef } from "react";
import { hexToRgb } from "@/engine/colorScience";

interface ColorizedThumbProps {
  src: string;
  hex: string;
  alt: string;
  className?: string;
}

const imgCache = new Map<string, Promise<HTMLImageElement>>();

function loadImg(src: string): Promise<HTMLImageElement> {
  const cached = imgCache.get(src);
  if (cached) return cached;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
  imgCache.set(src, p);
  return p;
}

/**
 * Lightweight 2D canvas luminance-preserving thumbnail renderer for Library cards
 * so every saved piece visually displays its exact chosen color without spinning up extra WebGL contexts.
 */
export const ColorizedThumb: React.FC<ColorizedThumbProps> = ({
  src,
  hex,
  alt,
  className = "",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    loadImg(src)
      .then((img) => {
        if (!active || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const maxDim = 220;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;

        const { r: tr, g: tg, b: tb } = hexToRgb(hex);
        const lr = Math.pow(tr / 255, 2.2);
        const lg = Math.pow(tg / 255, 2.2);
        const lb = Math.pow(tb / 255, 2.2);
        const targetL = (0.299 * tr + 0.587 * tg + 0.114 * tb) / 255;
        // Automatic highlight-lift curve for ultra-dark garments (L* < 0.22)
        // so collars, buttons, and pleats remain readable in Library thumbnails.
        const isUltraDark = targetL < 0.22;
        const darkLift = isUltraDark ? (0.22 - targetL) * 0.22 : 0;

        for (let i = 0; i < d.length; i += 4) {
          const a = d[i + 3];
          if (a < 10) continue;
          const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
          const normLum = Math.min(1.08, Math.max(0.22, lum / 0.91));
          const shade = isUltraDark
            ? Math.pow(normLum, 1.35)
            : Math.pow(normLum, targetL < 0.35 ? 1.55 : 1.05);
          const specLift = isUltraDark ? darkLift * Math.pow(normLum, 2.4) : 0;
          d[i] = Math.min(255, Math.max(0, Math.round(Math.pow(Math.min(1, lr * shade + specLift), 1 / 2.2) * 255)));
          d[i + 1] = Math.min(255, Math.max(0, Math.round(Math.pow(Math.min(1, lg * shade + specLift), 1 / 2.2) * 255)));
          d[i + 2] = Math.min(255, Math.max(0, Math.round(Math.pow(Math.min(1, lb * shade + specLift), 1 / 2.2) * 255)));
        }
        ctx.putImageData(imgData, 0, 0);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [src, hex]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={alt}
      className={`max-h-full max-w-full object-contain pointer-events-none select-none ${className}`}
    />
  );
};
