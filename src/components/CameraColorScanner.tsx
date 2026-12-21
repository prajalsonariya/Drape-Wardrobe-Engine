"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, RefreshCw, Sparkles, X } from "lucide-react";
import { getClosestColorName, rgbToHex } from "@/engine/colorScience";

export interface ScannedGarmentData {
  colorHex: string;
  colorName: string;
  isGraphic: boolean;
}

interface CameraColorScannerProps {
  wbGains: { r: number; g: number; b: number } | null;
  onCalibrateWB: (gains: { r: number; g: number; b: number }) => void;
  onScanComplete: (data: ScannedGarmentData) => void;
  onClose: () => void;
}

export const CameraColorScanner: React.FC<CameraColorScannerProps> = ({
  wbGains,
  onCalibrateWB,
  onScanComplete,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [livePreview, setLivePreview] = useState<ScannedGarmentData | null>(null);

  useEffect(() => {
    let active = true;
    let mediaStream: MediaStream | null = null;

    async function startCamera() {
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (!active) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          await videoRef.current.play();
        }
      } catch {
        if (active) {
          setStreamError("CAMERA UNAVAILABLE");
        }
      }
    }

    startCamera();
    return () => {
      active = false;
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const sampleCenterPatch = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0) return null;

    const size = 96;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    const sx = Math.max(0, (video.videoWidth - video.videoWidth * 0.28) / 2);
    const sy = Math.max(0, (video.videoHeight - video.videoHeight * 0.28) / 2);
    const sw = video.videoWidth * 0.28;
    const sh = video.videoHeight * 0.28;

    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    const count = size * size;

    for (let i = 0; i < data.length; i += 4) {
      rSum += data[i];
      gSum += data[i + 1];
      bSum += data[i + 2];
    }

    const rMean = rSum / count;
    const gMean = gSum / count;
    const bMean = bSum / count;

    let varSum = 0;
    for (let i = 0; i < data.length; i += 4) {
      const dr = data[i] - rMean;
      const dg = data[i + 1] - gMean;
      const db = data[i + 2] - bMean;
      varSum += Math.sqrt(dr * dr + dg * dg + db * db);
    }
    const meanDeviation = varSum / count;

    return { rMean, gMean, bMean, meanDeviation };
  }, []);

  const handleCalibrateWhite = () => {
    const sample = sampleCenterPatch();
    if (!sample) return;
    const targetWhite = 235;
    onCalibrateWB({
      r: targetWhite / Math.max(20, sample.rMean),
      g: targetWhite / Math.max(20, sample.gMean),
      b: targetWhite / Math.max(20, sample.bMean),
    });
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate([15, 30, 15]);
      } catch {
        // ignore
      }
    }
  };

  const handleScanGarment = () => {
    const sample = sampleCenterPatch();
    if (!sample) return;
    const gains = wbGains ?? { r: 1, g: 1, b: 1 };
    const calR = Math.min(255, Math.max(0, sample.rMean * gains.r));
    const calG = Math.min(255, Math.max(0, sample.gMean * gains.g));
    const calB = Math.min(255, Math.max(0, sample.bMean * gains.b));

    const colorHex = rgbToHex({ r: calR, g: calG, b: calB });
    const colorName = getClosestColorName(colorHex);
    const isGraphic = sample.meanDeviation > 30;

    setLivePreview({ colorHex, colorName, isGraphic });
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0e0e0e] flex flex-col">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.08] bg-[#1a1a1a]">
        <span className="text-xs font-bold uppercase tracking-widest text-white">
          COLOR SCANNER
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg bg-[#0e0e0e] border border-white/10 text-[#8c8c8c] hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Camera Viewport */}
      <div className="relative flex-1 overflow-hidden flex items-center justify-center bg-[#0e0e0e]">
        {streamError ? (
          <div className="max-w-xs text-center px-6 space-y-4">
            <Camera className="w-8 h-8 text-[#8c8c8c] mx-auto" />
            <div className="text-xs font-bold uppercase tracking-widest text-[#8c8c8c]">
              {streamError}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg bg-white text-black font-bold text-xs uppercase tracking-widest"
            >
              MANUAL SWATCH
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Sampling Reticle */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-40 h-40 rounded-2xl border border-white/70">
                <div className="w-full h-full flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                </div>
              </div>
            </div>

            {/* Calibration Badge */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-[#1a1a1a]/90 border border-white/10 text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 text-[#e6e6e6]">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  wbGains ? "bg-emerald-400" : "bg-white/40"
                }`}
              />
              <span>{wbGains ? "WB LOCKED" : "WB UNCALIBRATED"}</span>
            </div>
          </>
        )}
      </div>

      {/* Bottom Controls / Captured Preview */}
      <div className="p-4 pb-7 bg-[#1a1a1a] border-t border-white/[0.08] space-y-3">
        {livePreview && (
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0e0e0e] border border-white/10">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-lg border border-white/15 shrink-0"
                style={{ backgroundColor: livePreview.colorHex }}
              />
              <div>
                <div className="text-xs font-bold text-white">
                  {livePreview.colorName}
                </div>
                <div className="text-[11px] font-mono text-[#8c8c8c] flex items-center gap-2 mt-0.5">
                  <span>{livePreview.colorHex.toUpperCase()}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setLivePreview((p) =>
                        p ? { ...p, isGraphic: !p.isGraphic } : null
                      )
                    }
                    className="px-2 py-0.5 rounded bg-[#2a2a2a] text-[#e6e6e6] font-sans text-[10px] font-bold uppercase tracking-wider"
                  >
                    {livePreview.isGraphic ? "GRAPHIC" : "PLAIN"}
                  </button>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onScanComplete(livePreview)}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white text-black font-bold text-xs uppercase tracking-widest active:scale-95 transition"
            >
              <Check className="w-3.5 h-3.5" />
              USE
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCalibrateWhite}
            disabled={Boolean(streamError)}
            className="flex items-center justify-center gap-2 py-3 rounded-lg bg-[#0e0e0e] border border-white/10 text-xs font-bold uppercase tracking-widest text-white hover:border-white/25 disabled:bg-white/[0.06] disabled:text-white/25 disabled:border-white/5 disabled:cursor-not-allowed active:scale-95 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            CALIBRATE
          </button>
          <button
            type="button"
            onClick={handleScanGarment}
            disabled={Boolean(streamError)}
            className="flex items-center justify-center gap-2 py-3 rounded-lg bg-white text-black text-xs font-bold uppercase tracking-widest disabled:bg-white/[0.06] disabled:text-white/25 disabled:cursor-not-allowed active:scale-95 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            SCAN
          </button>
        </div>
      </div>
    </div>
  );
};
