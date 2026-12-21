/**
 * Hardcoded Color Psychology & Vibe Intelligence Module
 * Expand or customize these tables anytime with your personal research.
 */

import { getColorTemperature, hexToRgb, isNeutralColor, rgbToHsl } from "./colorScience";

export interface ColorPsychologyProfile {
  archetype: string;
  energy: string;
  impression: string;
  bestMoods: string[];
}

export function analyzeOutfitPsychology(hexes: string[]): ColorPsychologyProfile {
  if (hexes.length === 0) {
    return {
      archetype: "Blank Canvas",
      energy: "Neutral",
      impression: "Select garments to read the visual psychology.",
      bestMoods: ["relaxed"],
    };
  }

  const hsls = hexes.map((h) => rgbToHsl(hexToRgb(h)));
  const avgL = hsls.reduce((acc, c) => acc + c.l, 0) / hsls.length;
  const maxL = Math.max(...hsls.map((c) => c.l));
  const minL = Math.min(...hsls.map((c) => c.l));
  const contrast = maxL - minL;
  const temps = hexes.map(getColorTemperature);
  const warmCount = temps.filter((t) => t === "warm").length;
  const coolCount = temps.filter((t) => t === "cool").length;
  const allNeutral = hexes.every(isNeutralColor);

  if (allNeutral && avgL < 32) {
    return {
      archetype: "Architectural Noir",
      energy: "Focused & Commanding",
      impression:
        "Projects quiet authority, precision, and modern minimalism—zero visual noise.",
      bestMoods: ["sharp", "low-key", "bold"],
    };
  }

  if (allNeutral && contrast >= 45) {
    return {
      archetype: "High-Contrast Minimal",
      energy: "Crisp & Decisive",
      impression:
        "Clean light-to-dark separation draws attention upward and reads instantly put-together.",
      bestMoods: ["sharp", "bold"],
    };
  }

  if (warmCount > coolCount) {
    return {
      archetype: "Grounded Earth Tones",
      energy: "Approachable & Warm",
      impression:
        "Natural organic hues feel effortless, mature, and inviting—ideal for catching up with friends.",
      bestMoods: ["relaxed", "cozy", "low-key"],
    };
  }

  if (coolCount > warmCount) {
    return {
      archetype: "Composed Cool Palette",
      energy: "Calm & Trustworthy",
      impression:
        "Cool blues and slates signal composure, reliability, and understated sharpness.",
      bestMoods: ["sharp", "relaxed", "low-key"],
    };
  }

  return {
    archetype: "Balanced Studio Neutral",
    energy: "Effortless & Versatile",
    impression:
      "Even temperature and restrained saturation keep the focus on fit and fabric texture.",
    bestMoods: ["relaxed", "sharp", "low-key"],
  };
}
