/**
 * Pure TypeScript Perceptual Color Science Module (Zero AI, zero external APIs)
 *
 * Exact color spaces & transforms:
 *   sRGB (0..1) <-> Linear RGB (0..1) <-> CIE XYZ (D65) <-> Bradford LMS <-> OKLab / OKLCH
 *   Plus perceptual distance: deltaE_OK (scaled * 100 for intuitive reading) & CIEDE2000-style helper.
 */

export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

export interface RGB255 {
  r: number;
  g: number;
  b: number;
}

export interface OKLab {
  L: number; // 0..1
  a: number; // ~-0.4..0.4
  b: number; // ~-0.4..0.4
}

export interface OKLCH {
  L: number; // 0..1
  C: number; // 0..0.4+
  H: number; // 0..360 degrees
}

export interface CIELAB {
  L: number; // 0..100
  a: number; // ~-128..127
  b: number; // ~-128..127
}

// --- Matrix Helpers ---

export function mulMat3Vec3(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

export function mulMat3(a: Mat3, b: Mat3): Mat3 {
  const out: Mat3 = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[r][c] =
        a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c];
    }
  }
  return out;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// --- sRGB <-> Linear RGB (IEC 61966-2-1 exact piecewise) ---

export function srgbChannelToLinear(c: number): number {
  const v = clamp01(c);
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function linearChannelToSrgb(c: number): number {
  const v = clamp01(c);
  return v <= 0.0031308
    ? 12.92 * v
    : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

export function srgbToLinear(rgb: Vec3): Vec3 {
  return [
    srgbChannelToLinear(rgb[0]),
    srgbChannelToLinear(rgb[1]),
    srgbChannelToLinear(rgb[2]),
  ];
}

export function linearToSrgb(lin: Vec3): Vec3 {
  return [
    linearChannelToSrgb(lin[0]),
    linearChannelToSrgb(lin[1]),
    linearChannelToSrgb(lin[2]),
  ];
}

export function rgb255ToHex(rgb: RGB255): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`.toUpperCase();
}

export function linearToHex(lin: Vec3): string {
  const s = linearToSrgb(lin);
  return rgb255ToHex({
    r: s[0] * 255,
    g: s[1] * 255,
    b: s[2] * 255,
  });
}

// --- Linear sRGB <-> CIE XYZ (D65) ---

const M_LINEAR_SRGB_TO_XYZ: Mat3 = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041],
];

const M_XYZ_TO_LINEAR_SRGB: Mat3 = [
  [3.2404542, -1.5371385, -0.4985314],
  [-0.969266, 1.8760108, 0.041556],
  [0.0556434, -0.2040259, 1.0572252],
];

export const D65_WHITE_XYZ: Vec3 = [0.95047, 1.0, 1.08883];

export function linearRgbToXyz(lin: Vec3): Vec3 {
  return mulMat3Vec3(M_LINEAR_SRGB_TO_XYZ, lin);
}

export function xyzToLinearRgb(xyz: Vec3): Vec3 {
  return mulMat3Vec3(M_XYZ_TO_LINEAR_SRGB, xyz);
}

// --- CIE XYZ <-> Bradford Cone Response LMS ---

const M_BRADFORD: Mat3 = [
  [0.8951, 0.2664, -0.1614],
  [-0.7502, 1.7135, 0.0367],
  [0.0389, -0.0685, 1.0296],
];

const M_BRADFORD_INV: Mat3 = [
  [0.9869929, -0.1470543, 0.1599627],
  [0.4323053, 0.5183603, 0.0492912],
  [-0.0085287, 0.0400428, 0.9684867],
];

/**
 * Computes the Bradford chromatic adaptation matrix mapping colors observed
 * under `srcWhiteXyz` to neutral D65 target `dstWhiteXyz` (scaled to preserve
 * target reflectance when calibrating against white paper or 18% gray card).
 */
export function buildBradfordAdaptationMatrix(
  srcWhiteXyz: Vec3,
  dstWhiteXyz: Vec3 = D65_WHITE_XYZ
): Mat3 {
  const srcLms = mulMat3Vec3(M_BRADFORD, srcWhiteXyz);
  const dstLms = mulMat3Vec3(M_BRADFORD, dstWhiteXyz);

  const safeRatio = (d: number, s: number) =>
    Math.abs(s) < 1e-6 ? 1 : Math.max(0.25, Math.min(4.0, d / s));

  const diag: Mat3 = [
    [safeRatio(dstLms[0], srcLms[0]), 0, 0],
    [0, safeRatio(dstLms[1], srcLms[1]), 0],
    [0, 0, safeRatio(dstLms[2], srcLms[2])],
  ];

  return mulMat3(M_BRADFORD_INV, mulMat3(diag, M_BRADFORD));
}

// --- Linear sRGB <-> OKLab / OKLCH (Björn Ottosson exact matrices) ---

export function linearRgbToOklab(lin: Vec3): OKLab {
  const l = 0.4122214708 * lin[0] + 0.5363325363 * lin[1] + 0.0514459929 * lin[2];
  const m = 0.2119034982 * lin[0] + 0.6806995451 * lin[1] + 0.1073969566 * lin[2];
  const s = 0.0883024619 * lin[0] + 0.2817188376 * lin[1] + 0.6299787005 * lin[2];

  const l_ = Math.cbrt(Math.max(0, l));
  const m_ = Math.cbrt(Math.max(0, m));
  const s_ = Math.cbrt(Math.max(0, s));

  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabToLinearRgb(lab: OKLab): Vec3 {
  const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export function oklabToOklch(lab: OKLab): OKLCH {
  const C = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  let H = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { L: lab.L, C, H: C < 1e-4 ? 0 : H };
}

export function oklchToOklab(lch: OKLCH): OKLab {
  const rad = (lch.H * Math.PI) / 180;
  return {
    L: lch.L,
    a: lch.C * Math.cos(rad),
    b: lch.C * Math.sin(rad),
  };
}

/**
 * Perceptual OKLab distance (0..100 scale, roughly comparable to Delta-E).
 */
export function deltaEOk(a: OKLab, b: OKLab): number {
  const dL = a.L - b.L;
  const da = a.a - b.a;
  const db = a.b - b.b;
  return Math.sqrt(dL * dL + da * da + db * db) * 100;
}

export function hexToLinearRgb(hex: string): Vec3 {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const n = parseInt(full, 16);
  return srgbToLinear([
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255,
  ]);
}

export function deltaEHexOk(hexA: string, hexB: string): number {
  return deltaEOk(
    linearRgbToOklab(hexToLinearRgb(hexA)),
    linearRgbToOklab(hexToLinearRgb(hexB))
  );
}

// --- Linear sRGB -> D65 CIELAB & Exact CIEDE2000 (Sharma-Wu-Dalal) ---

export function linearRgbToCielab(lin: Vec3): CIELAB {
  const [x, y, z] = linearRgbToXyz(lin);
  const xr = x / D65_WHITE_XYZ[0];
  const yr = y / D65_WHITE_XYZ[1];
  const zr = z / D65_WHITE_XYZ[2];
  const eps = 216 / 24389;
  const kappa = 24389 / 27;
  const f = (t: number) => (t > eps ? Math.cbrt(t) : (kappa * t + 16) / 116);
  const fx = f(xr);
  const fy = f(yr);
  const fz = f(zr);
  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function hexToCielab(hex: string): CIELAB {
  return linearRgbToCielab(hexToLinearRgb(hex));
}

export function deltaE00(lab1: CIELAB, lab2: CIELAB): number {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  const L1 = lab1.L, a1 = lab1.a, b1 = lab1.b;
  const L2 = lab2.L, a2 = lab2.a, b2 = lab2.b;

  const C1 = Math.sqrt(a1 * a1 + b1 * b1);
  const C2 = Math.sqrt(a2 * a2 + b2 * b2);
  const Cbar = (C1 + C2) / 2;
  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + Math.pow(25, 7))));

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.sqrt(a1p * a1p + b1 * b1);
  const C2p = Math.sqrt(a2p * a2p + b2 * b2);

  const hp = (a: number, b: number) => {
    if (a === 0 && b === 0) return 0;
    const h = Math.atan2(b, a) * deg;
    return h >= 0 ? h : h + 360;
  };
  const h1p = hp(a1p, b1);
  const h2p = hp(a2p, b2);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    const diff = h2p - h1p;
    if (Math.abs(diff) <= 180) dhp = diff;
    else if (diff > 180) dhp = diff - 360;
    else dhp = diff + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);

  const Lbp = (L1 + L2) / 2;
  const Cbp = (C1p + C2p) / 2;
  let Hbp = h1p + h2p;
  if (C1p * C2p !== 0) {
    const diff = Math.abs(h1p - h2p);
    if (diff <= 180) Hbp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) Hbp = (h1p + h2p + 360) / 2;
    else Hbp = (h1p + h2p - 360) / 2;
  }

  const T =
    1 -
    0.17 * Math.cos((Hbp - 30) * rad) +
    0.24 * Math.cos(2 * Hbp * rad) +
    0.32 * Math.cos((3 * Hbp + 6) * rad) -
    0.2 * Math.cos((4 * Hbp - 63) * rad);

  const dTheta = 30 * Math.exp(-Math.pow((Hbp - 275) / 25, 2));
  const Cbp7 = Math.pow(Cbp, 7);
  const Rc = 2 * Math.sqrt(Cbp7 / (Cbp7 + Math.pow(25, 7)));
  const Lbp50 = Lbp - 50;
  const Sl = 1 + (0.015 * Lbp50 * Lbp50) / Math.sqrt(20 + Lbp50 * Lbp50);
  const Sc = 1 + 0.045 * Cbp;
  const Sh = 1 + 0.015 * Cbp * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;

  const tL = dLp / Sl;
  const tC = dCp / Sc;
  const tH = dHp / Sh;
  return Math.sqrt(tL * tL + tC * tC + tH * tH + Rt * tC * tH);
}

export function deltaE00Hex(hexA: string, hexB: string): number {
  return deltaE00(hexToCielab(hexA), hexToCielab(hexB));
}

/**
 * Applies optional micro-nudge adjustments in OKLab space, capped at ±10%.
 * Used by the Live 2.5D Eye-Match Strip so users can verify against the real garment.
 */
export function applyColorMicroNudge(
  baseHex: string,
  nudge: { warmth: number; lightness: number; depth: number }
): string {
  const clampN = (v: number) => Math.max(-0.1, Math.min(0.1, v));
  const w = clampN(nudge.warmth);
  const l = clampN(nudge.lightness);
  const d = clampN(nudge.depth);

  const lab = linearRgbToOklab(hexToLinearRgb(baseHex));
  const lch = oklabToOklch(lab);

  const adjustedL = clamp01(lab.L + l * 0.65);
  const adjustedC = Math.max(0, lch.C * (1 + d * 2.2));
  const adjustedLab = oklchToOklab({ L: adjustedL, C: adjustedC, H: lch.H });
  // Shift warm-cool along OKLab b (yellow/blue) axis gently
  adjustedLab.b += w * 0.25;
  adjustedLab.a += w * 0.06;

  const lin = oklabToLinearRgb(adjustedLab);
  return linearToHex([clamp01(lin[0]), clamp01(lin[1]), clamp01(lin[2])]);
}

/**
 * Wider OKLab/OKLCH human-eye matching adjustment for Full-Screen
 * "Phone-on-Cloth" Shade Match Mode where the user lays their phone
 * directly on the garment to match the exact shade.
 * Ranges: lightness [-0.35..+0.35], warmth [-0.25..+0.25], saturation [-0.30..+0.30].
 */
export function applyScreenMatchAdjust(
  baseHex: string,
  adj: { lightness: number; warmth: number; saturation: number }
): string {
  const l = Math.max(-0.35, Math.min(0.35, adj.lightness));
  const w = Math.max(-0.25, Math.min(0.25, adj.warmth));
  const s = Math.max(-0.3, Math.min(0.3, adj.saturation));

  const lab = linearRgbToOklab(hexToLinearRgb(baseHex));
  const lch = oklabToOklch(lab);

  const adjustedL = clamp01(lab.L + l);
  const adjustedC = Math.max(0, lch.C * (1 + s * 2.5));
  const adjustedLab = oklchToOklab({ L: adjustedL, C: adjustedC, H: lch.H });
  // Shift warm-cool gently along OKLab b (yellow/blue) and a (red/green) axes
  adjustedLab.b += w * 0.25;
  adjustedLab.a += w * 0.06;

  const lin = oklabToLinearRgb(adjustedLab);
  return linearToHex([clamp01(lin[0]), clamp01(lin[1]), clamp01(lin[2])]);
}
