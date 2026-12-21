"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { OutfitEvaluation } from "@/types/wardrobe";

interface StyleHudProps {
  evaluation: OutfitEvaluation;
  onApplySuggestions?: () => void;
}

const DOT_TONES: Record<OutfitEvaluation["verdictTone"], string> = {
  emerald: "bg-emerald-400",
  sky: "bg-sky-400",
  indigo: "bg-indigo-400",
  rose: "bg-rose-400",
};

export const StyleHud: React.FC<StyleHudProps> = ({
  evaluation,
  onApplySuggestions,
}) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="w-full rounded-xl bg-[#1a1a1a] border border-white/[0.08] p-4 space-y-3">
      {/* Summary Row */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0e0e0e] border border-white/10 font-mono text-xs font-bold text-white tabular-nums shrink-0">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                DOT_TONES[evaluation.verdictTone]
              }`}
            />
            {evaluation.score}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-2 truncate">
              <span>{evaluation.verdict}</span>
              <span className="text-[10px] font-medium normal-case tracking-normal text-[#8c8c8c] truncate">
                · {evaluation.harmonyLabel}
              </span>
            </div>
          </div>
        </div>
        <div className="text-[#8c8c8c] shrink-0">
          {expanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </div>
      </button>

      {/* 60-30-10 Visual Palette Bar */}
      {evaluation.palette.length > 0 && (
        <div className="flex h-1.5 w-full rounded-full overflow-hidden border border-white/10">
          {evaluation.palette.map((p, idx) => (
            <div
              key={`${p.hex}-${idx}`}
              style={{ width: `${p.weight}%`, backgroundColor: p.hex }}
              title={p.label}
            />
          ))}
        </div>
      )}

      {/* Warnings — Recessed Monochrome Well + Micro Rose Dot */}
      {evaluation.warnings.length > 0 && (
        <div className="space-y-1.5">
          {evaluation.warnings.map((w, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2 text-[11px] text-[#e6e6e6] bg-[#0e0e0e] border border-white/10 rounded-lg px-2.5 py-2"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0 mt-1.5" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Expanded Details */}
      {expanded && (
        <div className="pt-3 border-t border-white/[0.08] space-y-3">
          <div className="text-xs text-[#e6e6e6] leading-relaxed">
            {evaluation.psychologyRead}
          </div>

          {/* 4-Pillar Score Bars */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            {[
              { label: "HARMONY", val: evaluation.breakdown.colorHarmony },
              { label: "TEXTURE & FIT", val: evaluation.breakdown.textureAndFit },
              { label: "OCCASION", val: evaluation.breakdown.occasionMatch },
              { label: "MOOD", val: evaluation.breakdown.moodAlignment },
            ].map((m) => (
              <div
                key={m.label}
                className="bg-[#0e0e0e] rounded-lg p-2.5 border border-white/[0.08]"
              >
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
                    {m.label}
                  </span>
                  <span className="font-mono text-white font-bold">{m.val}</span>
                </div>
                <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-white rounded-full"
                    style={{ width: `${m.val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Styling Notes */}
          {evaluation.tips.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#8c8c8c]">
                STYLING NOTES
              </div>
              {evaluation.tips.map((tip, i) => (
                <div
                  key={i}
                  className="text-xs text-[#e6e6e6] flex items-start gap-2"
                >
                  <span className="w-1 h-1 rounded-full bg-white/60 shrink-0 mt-2" />
                  <span>{tip}</span>
                </div>
              ))}
            </div>
          )}

          {onApplySuggestions && (
            <button
              type="button"
              onClick={onApplySuggestions}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0e0e0e] border border-white/10 text-white hover:border-white/25 text-xs font-bold uppercase tracking-widest active:scale-[0.98] transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AUTO-MATCH
            </button>
          )}
        </div>
      )}
    </div>
  );
};
