import {
  D65_WHITE_XYZ,
  OKLab,
  OKLCH,
  Vec3,
  buildBradfordAdaptationMatrix,
  clamp01,
  linearRgbToOklab,
  linearRgbToXyz,
  linearToHex,
  mulMat3Vec3,
  oklabToLinearRgb,
  oklabToOklch,
  srgbToLinear,
  xyzToLinearRgb,
} from "./colorSpace";

export type ReferenceType = "white_paper" | "gray_card";

export type LightingPresetId =
  | "daylight_6500k"
  | "warm_indoor_3000k"
  | "store_led_4200k"
  | "shade_7500k";

export type ClippingWarning =
  | "REFERENCE_CLIPPED"
  | "REFERENCE_TOO_DARK"
  | null;

export interface SamplePoint {
  /** Normalized 0..1 coordinates inside image width/height (or pixel coords when isNormalized=false) */
  x: number;
  y: number;
  /** Sample radius in pixels */
  radius: number;
}

export interface ImageBufferLike {
  width: number;
  height: number;
  data: Uint8ClampedArray | number[];
}

export interface DecodeGarmentOptions {
  mode: "reference" | "preset";
  referenceType?: ReferenceType;
  referencePoint?: SamplePoint;
  garmentPoint: SamplePoint;
  lightingPreset?: LightingPresetId;
  /** Default true — pass false when passing pixel coordinates */
  isNormalized?: boolean;
}

export interface DecodedGarmentColor {
  hex: string;
  rawPatchHex: string;
  oklch: OKLCH;
  lab: OKLab;
  confidence: number; // 0..1
  clippingWarning: ClippingWarning;
  sampleCount: number;
  referenceHex?: string;
}

/**
 * Target linear reflectance values for neutral calibration references.
 */
export const REFERENCE_TARGET_REFLECTANCE: Record<ReferenceType, number> = {
  white_paper: 0.88,
  gray_card: 0.18,
};

/**
 * Standard CIE illuminant approximate whitepoints in linear sRGB -> XYZ.
 */
export const ILLUMINANT_PRESET_META: Record<
  LightingPresetId,
  { label: string; kelvin: string; whiteXyz: Vec3 }
> = {
  daylight_6500k: {
    label: "Daylight",
    kelvin: "6500K",
    whiteXyz: D65_WHITE_XYZ,
  },
  warm_indoor_3000k: {
    label: "Warm Indoor",
    kelvin: "3000K",
    whiteXyz: linearRgbToXyz([1.0, 0.72, 0.44]),
  },
  store_led_4200k: {
    label: "Store LED",
    kelvin: "4200K",
    whiteXyz: linearRgbToXyz([1.0, 0.9, 0.78]),
  },
  shade_7500k: {
    label: "Open Shade",
    kelvin: "7500K",
    whiteXyz: linearRgbToXyz([0.86, 0.92, 1.0]),
  },
};

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function collectPatchPixels(
  image: ImageBufferLike,
  pt: SamplePoint,
  isNormalized: boolean
): Vec3[] {
  const cx = Math.round(isNormalized ? pt.x * (image.width - 1) : pt.x);
  const cy = Math.round(isNormalized ? pt.y * (image.height - 1) : pt.y);
  const r = Math.max(1, Math.round(pt.radius));
  const rSq = r * r;

  const pixels: Vec3[] = [];
  const x0 = Math.max(0, cx - r);
  const x1 = Math.min(image.width - 1, cx + r);
  const y0 = Math.max(0, cy - r);
  const y1 = Math.min(image.height - 1, cy + r);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > rSq) continue;
      const i = (y * image.width + x) * 4;
      pixels.push([image.data[i], image.data[i + 1], image.data[i + 2]]);
    }
  }
  return pixels;
}

/**
 * Inspects a reference patch for overexposure clipping or severe underexposure.
 * Triggers REFERENCE_CLIPPED if >10% of pixels have any sRGB channel >= 248.
 * Triggers REFERENCE_TOO_DARK if >10% of pixels have all sRGB channels < 15.
 */
export function evaluateReferenceClipping(pixels: Vec3[]): ClippingWarning {
  if (pixels.length === 0) return "REFERENCE_TOO_DARK";
  let clippedCount = 0;
  let darkCount = 0;
  for (const p of pixels) {
    if (p[0] >= 248 || p[1] >= 248 || p[2] >= 248) clippedCount += 1;
    if (p[0] < 15 && p[1] < 15 && p[2] < 15) darkCount += 1;
  }
  if (clippedCount / pixels.length > 0.1) return "REFERENCE_CLIPPED";
  if (darkCount / pixels.length > 0.1) return "REFERENCE_TOO_DARK";
  return null;
}

/**
 * Rejects bottom 25% luminance (crease shadows) and top 15% luminance (glare/sheen),
 * then returns the trimmed OKLab median converted back to linear RGB.
 */
function computeTrimmedOklabMedian(pixels255: Vec3[]): {
  lab: OKLab;
  lin: Vec3;
  usedCount: number;
  spread: number;
} {
  const entries = pixels255.map((p) => {
    const lin = srgbToLinear([p[0] / 255, p[1] / 255, p[2] / 255]);
    const lab = linearRgbToOklab(lin);
    return { lab };
  });

  entries.sort((a, b) => a.lab.L - b.lab.L);

  const n = entries.length;
  const start = n >= 6 ? Math.floor(n * 0.25) : 0;
  const end = n >= 6 ? Math.max(start + 1, Math.floor(n * 0.85)) : n;
  const trimmed = entries.slice(start, end);

  const L = median(trimmed.map((e) => e.lab.L));
  const a = median(trimmed.map((e) => e.lab.a));
  const b = median(trimmed.map((e) => e.lab.b));

  const lab: OKLab = { L, a, b };
  const rawLin = oklabToLinearRgb(lab);
  const lin: Vec3 = [clamp01(rawLin[0]), clamp01(rawLin[1]), clamp01(rawLin[2])];

  // Measure luminance spread for confidence score
  const spread =
    trimmed.length > 1
      ? trimmed[trimmed.length - 1].lab.L - trimmed[0].lab.L
      : 0;

  return { lab, lin, usedCount: trimmed.length, spread };
}

/**
 * Decodes a real garment photo into a calibrated hex/OKLab/OKLCH color using
 * either a neutral white-paper / 18% gray card reference OR an ambient preset.
 */
export function decodeGarmentColor(
  image: ImageBufferLike,
  options: DecodeGarmentOptions
): DecodedGarmentColor {
  const isNormalized = options.isNormalized ?? true;
  const garmentPixels = collectPatchPixels(
    image,
    options.garmentPoint,
    isNormalized
  );

  if (garmentPixels.length === 0) {
    const fallbackLab: OKLab = { L: 0.5, a: 0, b: 0 };
    return {
      hex: "#666666",
      rawPatchHex: "#666666",
      lab: fallbackLab,
      oklch: oklabToOklch(fallbackLab),
      confidence: 0,
      clippingWarning: null,
      sampleCount: 0,
    };
  }

  const trimmedGarment = computeTrimmedOklabMedian(garmentPixels);
  const rawPatchHex = linearToHex(trimmedGarment.lin);

  let clippingWarning: ClippingWarning = null;
  let referenceHex: string | undefined;
  let srcWhiteXyz: Vec3 = D65_WHITE_XYZ;
  let dstWhiteXyz: Vec3 = D65_WHITE_XYZ;

  if (options.mode === "reference" && options.referencePoint) {
    const refType = options.referenceType ?? "white_paper";
    const refPixels = collectPatchPixels(
      image,
      options.referencePoint,
      isNormalized
    );
    clippingWarning = evaluateReferenceClipping(refPixels);

    if (refPixels.length > 0) {
      const refTrim = computeTrimmedOklabMedian(refPixels);
      referenceHex = linearToHex(refTrim.lin);
      srcWhiteXyz = linearRgbToXyz(refTrim.lin);
      const targetY = REFERENCE_TARGET_REFLECTANCE[refType];
      dstWhiteXyz = [
        D65_WHITE_XYZ[0] * targetY,
        D65_WHITE_XYZ[1] * targetY,
        D65_WHITE_XYZ[2] * targetY,
      ];
    }
  } else {
    const presetId = options.lightingPreset ?? "daylight_6500k";
    srcWhiteXyz = ILLUMINANT_PRESET_META[presetId].whiteXyz;
    // Preserve relative garment lightness when applying ambient illuminant preset
    const scale = Math.max(0.01, srcWhiteXyz[1]);
    dstWhiteXyz = [
      D65_WHITE_XYZ[0] * scale,
      D65_WHITE_XYZ[1] * scale,
      D65_WHITE_XYZ[2] * scale,
    ];
  }

  const bradfordMat = buildBradfordAdaptationMatrix(srcWhiteXyz, dstWhiteXyz);
  const garmentXyz = linearRgbToXyz(trimmedGarment.lin);
  const adaptedXyz = mulMat3Vec3(bradfordMat, garmentXyz);
  const adaptedLinRaw = xyzToLinearRgb(adaptedXyz);
  const adaptedLin: Vec3 = [
    clamp01(adaptedLinRaw[0]),
    clamp01(adaptedLinRaw[1]),
    clamp01(adaptedLinRaw[2]),
  ];

  const lab = linearRgbToOklab(adaptedLin);
  const oklch = oklabToOklch(lab);
  const hex = linearToHex(adaptedLin);

  // Confidence decays smoothly with clipping warnings or high texture variance
  let confidence = options.mode === "reference" ? 0.96 : 0.72;
  if (clippingWarning === "REFERENCE_CLIPPED") confidence -= 0.45;
  if (clippingWarning === "REFERENCE_TOO_DARK") confidence -= 0.5;
  confidence -= Math.min(0.28, trimmedGarment.spread * 0.9);
  confidence = Math.max(0.1, Math.min(1, Math.round(confidence * 100) / 100));

  return {
    hex,
    rawPatchHex,
    oklch,
    lab,
    confidence,
    clippingWarning,
    sampleCount: trimmedGarment.usedCount,
    referenceHex,
  };
}
