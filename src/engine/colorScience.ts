/**
 * Perceptual Color Science Module (Zero external dependencies)
 * Converts HEX -> sRGB -> HSL & CIELAB for accurate harmony, contrast, and naming.
 */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number; // 0-360
  s: number; // 0-100
  l: number; // 0-100
}

export interface LAB {
  L: number; // 0-100
  a: number;
  b: number;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const n = parseInt(full, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case rn:
        h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
        break;
      case gn:
        h = ((bn - rn) / d + 2) * 60;
        break;
      case bn:
        h = ((rn - gn) / d + 4) * 60;
        break;
    }
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function rgbToLab({ r, g, b }: RGB): LAB {
  const linearize = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const rl = linearize(r);
  const gl = linearize(g);
  const bl = linearize(b);

  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const f = (t: number) =>
    t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;

  return {
    L: 116 * f(y) - 16,
    a: 500 * (f(x) - f(y)),
    b: 200 * (f(y) - f(z)),
  };
}

export function deltaE(hexA: string, hexB: string): number {
  const labA = rgbToLab(hexToRgb(hexA));
  const labB = rgbToLab(hexToRgb(hexB));
  return Math.sqrt(
    Math.pow(labA.L - labB.L, 2) +
      Math.pow(labA.a - labB.a, 2) +
      Math.pow(labA.b - labB.b, 2)
  );
}

export function isNeutralColor(hex: string): boolean {
  const { s, l } = rgbToHsl(hexToRgb(hex));
  return s <= 18 || l <= 15 || l >= 88;
}

export function getColorTemperature(hex: string): "warm" | "cool" | "neutral" {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  if (s <= 14 || l <= 12 || l >= 92) return "neutral";
  if ((h >= 0 && h <= 65) || h >= 325) return "warm";
  if (h >= 165 && h <= 275) return "cool";
  return "neutral";
}

export function hueDistance(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

export function classifyColorPair(hexA: string, hexB: string): {
  type: string;
  score: number;
} {
  const hslA = rgbToHsl(hexToRgb(hexA));
  const hslB = rgbToHsl(hexToRgb(hexB));
  const neutA = isNeutralColor(hexA);
  const neutB = isNeutralColor(hexB);
  const lightDiff = Math.abs(hslA.l - hslB.l);
  const hDiff = hueDistance(hslA.h, hslB.h);

  // Both neutrals
  if (neutA && neutB) {
    if (lightDiff >= 38) return { type: "Crisp Neutral Contrast", score: 95 };
    if (lightDiff <= 14) return { type: "Stealth Monochrome", score: 91 };
    return { type: "Tonal Neutral", score: 88 };
  }

  // Neutral anchor + Accent color (classic minimalist sweet spot)
  if (neutA || neutB) {
    return {
      type: lightDiff >= 25 ? "Neutral-Anchored Contrast" : "Muted Neutral Anchor",
      score: lightDiff >= 25 ? 94 : 86,
    };
  }

  // Two chromatic colors
  if (hDiff <= 22) {
    return lightDiff >= 20
      ? { type: "Tonal Monochrome", score: 90 }
      : { type: "Close Match (Slightly Flat)", score: 72 };
  }
  if (hDiff <= 55) {
    return { type: "Analogous Harmony", score: 88 };
  }
  if (hDiff >= 145 && hDiff <= 215) {
    // Muted complementary works great in menswear; neon clashes
    const avgSat = (hslA.s + hslB.s) / 2;
    return avgSat <= 55
      ? { type: "Refined Complementary", score: 90 }
      : { type: "High-Tension Complementary", score: 70 };
  }
  if (hDiff >= 105 && hDiff <= 140) {
    return { type: "Triadic Balance", score: 80 };
  }
  return { type: "Experimental Mix", score: 66 };
}

const NAMED_COLORS: { name: string; hex: string }[] = [
  { name: "Obsidian Black", hex: "#141518" },
  { name: "Charcoal", hex: "#2c2f36" },
  { name: "Slate Gray", hex: "#525866" },
  { name: "Heather Gray", hex: "#9ca3af" },
  { name: "Off-White", hex: "#ece9e2" },
  { name: "Crisp White", hex: "#f5f5f4" },
  { name: "Warm Cream", hex: "#e5dcc8" },
  { name: "Sand Beige", hex: "#c8b99f" },
  { name: "Khaki Tan", hex: "#a89373" },
  { name: "Camel Suede", hex: "#8e6645" },
  { name: "Espresso Brown", hex: "#4a3326" },
  { name: "Olive Drab", hex: "#46543f" },
  { name: "Forest Green", hex: "#283d30" },
  { name: "Sage Green", hex: "#7d8f7b" },
  { name: "Midnight Navy", hex: "#1c2638" },
  { name: "Indigo Denim", hex: "#2f4363" },
  { name: "Steel Blue", hex: "#56708a" },
  { name: "Ice Blue", hex: "#b8cad9" },
  { name: "Burgundy Wine", hex: "#5c2430" },
  { name: "Rust Terracotta", hex: "#944933" },
  { name: "Muted Mustard", hex: "#b38b45" },
];

export function getClosestColorName(hex: string): string {
  let best = NAMED_COLORS[0].name;
  let bestDist = Infinity;
  for (const c of NAMED_COLORS) {
    const d = deltaE(hex, c.hex);
    if (d < bestDist) {
      bestDist = d;
      best = c.name;
    }
  }
  return best;
}

export interface HSV {
  h: number; // 0-360
  s: number; // 0-1
  v: number; // 0-1
}

export function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return rgbToHex({
    r: (r + m) * 255,
    g: (g + m) * 255,
    b: (b + m) * 255,
  }).toUpperCase();
}

export function hexToHsv(hex: string): HSV {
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
  return { h, s: max === 0 ? 0 : d / max, v: max };
}
