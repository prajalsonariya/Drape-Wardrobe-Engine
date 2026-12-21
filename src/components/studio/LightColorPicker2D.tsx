"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NEUTRAL_SWATCHES } from "@/store/useStudioStore";
import { hexToHsv, hsvToHex } from "@/engine/colorScience";

interface LightColorPicker2DProps {
  value: string;
  onChange: (hex: string) => void;
}

export const LightColorPicker2D: React.FC<LightColorPicker2DProps> = ({
  value,
  onChange,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hexDraft, setHexDraft] = useState(value.toUpperCase());
  const boxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    setHexDraft(value.toUpperCase());
    const cur = hsvToHex(hsv.h, hsv.s, hsv.v);
    if (cur.toLowerCase() !== value.toLowerCase()) {
      setHsv(hexToHsv(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const pureHue = useMemo(() => hsvToHex(hsv.h, 1, 1), [hsv.h]);

  const pickAt = useCallback(
    (clientX: number, clientY: number) => {
      const el = boxRef.current;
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

  const activeName =
    NEUTRAL_SWATCHES.find(
      (s) => s.hex.toLowerCase() === value.toLowerCase()
    )?.name ?? value.toUpperCase();

  return (
    <div className="space-y-2.5">
      {/* Neutral Curated Swatches */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {NEUTRAL_SWATCHES.map((s) => {
          const active = value.toLowerCase() === s.hex.toLowerCase();
          return (
            <button
              key={s.hex}
              type="button"
              title={s.name}
              aria-label={s.name}
              onClick={() => onChange(s.hex.toUpperCase())}
              className={`shrink-0 w-7 h-7 rounded-full border transition active:scale-90 ${
                active
                  ? "border-[#1A1918] ring-2 ring-[#1A1918]/20 scale-105"
                  : "border-[#1A1918]/15 hover:border-[#1A1918]/45"
              }`}
              style={{ backgroundColor: s.hex }}
            />
          );
        })}
      </div>

      {/* Color readout + Expand full 16.7M picker */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-[#1A1918]">
          <span
            className="w-3.5 h-3.5 rounded-full border border-[#1A1918]/15"
            style={{ backgroundColor: value }}
          />
          <span className="font-medium">{activeName}</span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-[11px] font-medium text-[#6B665E] hover:text-[#1A1918] underline underline-offset-4 transition"
        >
          {expanded ? "Hide custom" : "All colors"}
        </button>
      </div>

      {/* Expandable 16.7M Color Stress-Test Picker */}
      {expanded && (
        <div className="space-y-2.5 pt-1">
          <div
            ref={boxRef}
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              pickAt(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (draggingRef.current) pickAt(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
            }}
            className="relative w-full h-32 rounded-xl overflow-hidden border border-[#1A1918]/12 cursor-crosshair touch-none"
            style={{
              backgroundColor: pureHue,
              backgroundImage:
                "linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)",
            }}
          >
            <div
              className="pointer-events-none absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.5)]"
              style={{
                left: `${hsv.s * 100}%`,
                top: `${(1 - hsv.v) * 100}%`,
                backgroundColor: value,
              }}
            />
          </div>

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
            className="w-full h-2.5 rounded-full appearance-none cursor-pointer border border-[#1A1918]/10"
            style={{
              background:
                "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
            }}
          />

          <div className="flex items-center justify-between gap-2 bg-[#F4F2EE] border border-[#1A1918]/10 rounded-lg px-2.5 py-1.5">
            <span className="text-[10px] font-medium uppercase tracking-widest text-[#6B665E]">
              Hex
            </span>
            <input
              type="text"
              value={hexDraft}
              onChange={(e) => {
                const v = e.target.value.toUpperCase();
                setHexDraft(v);
                if (/^#[0-9A-F]{6}$/.test(v)) onChange(v);
              }}
              className="w-20 bg-transparent text-right font-mono text-xs font-medium text-[#1A1918] outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
};
