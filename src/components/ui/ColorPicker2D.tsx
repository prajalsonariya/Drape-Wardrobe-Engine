"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hexToRgb, rgbToHex, rgbToHsl } from "@/engine/colorScience";
import { evaluateColorSeason } from "@/engine/seasonEngine";
import { ColorSeasonConfig } from "@/types/studio";

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c; g = x; b = 0;
  } else if (h < 120) {
    r = x; g = c; b = 0;
  } else if (h < 180) {
    r = 0; g = c; b = x;
  } else if (h < 240) {
    r = 0; g = x; b = c;
  } else if (h < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }
  return rgbToHex({
    r: (r + m) * 255,
    g: (g + m) * 255,
    b: (b + m) * 255,
  }).toUpperCase();
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

const TONE_DOT = {
  emerald: "bg-emerald-400",
  sky: "bg-sky-400",
  indigo: "bg-indigo-400",
  rose: "bg-rose-400",
};

interface ColorPicker2DProps {
  value: string;
  onChange: (hex: string) => void;
  seasonConfig: ColorSeasonConfig;
  compact?: boolean;
}

export const ColorPicker2D: React.FC<ColorPicker2DProps> = ({
  value,
  onChange,
  seasonConfig,
  compact = false,
}) => {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const svRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  // Sync external color changes (e.g. presets / shuffle)
  useEffect(() => {
    const curHex = hsvToHex(hsv.h, hsv.s, hsv.v);
    if (curHex.toLowerCase() !== value.toLowerCase()) {
      setHsv(hexToHsv(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const rgb = useMemo(() => hexToRgb(value), [value]);
  const hsl = useMemo(() => rgbToHsl(rgb), [rgb]);
  const season = useMemo(
    () => evaluateColorSeason(value, seasonConfig),
    [value, seasonConfig]
  );

  const pickFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = svRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
      setHsv((prev) => {
        const next = { h: prev.h, s, v };
        onChange(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    },
    [onChange]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    pickFromPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    pickFromPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const pureHueHex = useMemo(() => hsvToHex(hsv.h, 1, 1), [hsv.h]);

  return (
    <div className="space-y-2.5">
      {/* 2D Saturation / Value Plane */}
      <div
        ref={svRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative w-full ${
          compact ? "h-28" : "h-36"
        } rounded-xl border border-white/10 overflow-hidden cursor-crosshair touch-none`}
        style={{
          backgroundColor: pureHueHex,
          backgroundImage:
            "linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)",
        }}
      >
        <div
          className="pointer-events-none absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_6px_rgba(0,0,0,0.85)]"
          style={{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
            backgroundColor: value,
          }}
        />
      </div>

      {/* Hue Slider */}
      <input
        type="range"
        min={0}
        max={359}
        value={Math.round(hsv.h)}
        aria-label="Hue"
        onChange={(e) => {
          const h = Number(e.target.value);
          setHsv((prev) => {
            const next = { ...prev, h };
            onChange(hsvToHex(next.h, next.s, next.v));
            return next;
          });
        }}
        className="w-full h-3 rounded-full appearance-none cursor-pointer border border-white/10"
        style={{
          background:
            "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
        }}
      />

      {/* HEX / HSL / RGB Monospace Readout + Season Indicator */}
      <div className="flex items-center justify-between gap-2 bg-[#0e0e0e] border border-white/[0.08] rounded-xl px-2.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-5 h-5 rounded-md border border-white/15 shrink-0"
            style={{ backgroundColor: value }}
          />
          <input
            type="text"
            value={value.toUpperCase()}
            onChange={(e) => {
              const v = e.target.value.trim();
              if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
                onChange(v.toUpperCase());
              }
            }}
            className="w-[74px] bg-transparent font-mono text-[11px] font-bold text-white outline-none uppercase"
          />
        </div>

        <div className="hidden sm:flex items-center gap-2 font-mono text-[10px] text-[#8c8c8c]">
          <span>
            {hsl.h}° {hsl.s}% {hsl.l}%
          </span>
          <span>·</span>
          <span>
            {rgb.r},{rgb.g},{rgb.b}
          </span>
        </div>

        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#1a1a1a] border border-white/[0.08] shrink-0">
          <span className={`w-1.5 h-1.5 rounded-full ${TONE_DOT[season.tone]}`} />
          <span className="text-[9px] font-bold uppercase tracking-widest text-[#e6e6e6]">
            {season.status}
          </span>
        </div>
      </div>

      {/* Season Power Shade Swatches */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {seasonConfig.bestShades.map((s) => {
          const active = value.toLowerCase() === s.hex.toLowerCase();
          return (
            <button
              key={s.name}
              type="button"
              title={s.name}
              onClick={() => onChange(s.hex.toUpperCase())}
              className={`shrink-0 w-7 h-7 rounded-lg border transition active:scale-90 ${
                active
                  ? "border-white ring-1 ring-white scale-105"
                  : "border-white/15 hover:border-white/50"
              }`}
              style={{ backgroundColor: s.hex }}
            />
          );
        })}
      </div>
    </div>
  );
};
