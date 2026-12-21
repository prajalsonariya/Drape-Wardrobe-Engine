import { describe, expect, it } from "vitest";
import {
  applyColorMicroNudge,
  deltaEHexOk,
  deltaEOk,
  hexToLinearRgb,
  linearRgbToOklab,
  linearToSrgb,
  srgbToLinear,
} from "../colorSpace";
import {
  ImageBufferLike,
  decodeGarmentColor,
} from "../whiteBalanceDecoder";
import { buildCalibrationCardSvg } from "../calibrationCardSvg";

function buildSplitTestImage(
  refRgb: [number, number, number],
  garmentRgb: [number, number, number],
  size = 40
): ImageBufferLike {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const src = x < size / 2 ? refRgb : garmentRgb;
      data[i] = src[0];
      data[i + 1] = src[1];
      data[i + 2] = src[2];
      data[i + 3] = 255;
    }
  }
  return { width: size, height: size, data };
}

function applyIlluminant255(
  rgb: [number, number, number],
  gain: [number, number, number]
): [number, number, number] {
  const lin = srgbToLinear([rgb[0] / 255, rgb[1] / 255, rgb[2] / 255]);
  const s = linearToSrgb([
    Math.min(1, lin[0] * gain[0]),
    Math.min(1, lin[1] * gain[1]),
    Math.min(1, lin[2] * gain[2]),
  ]);
  return [
    Math.round(s[0] * 255),
    Math.round(s[1] * 255),
    Math.round(s[2] * 255),
  ];
}

describe("White-Balanced Photo-to-Color Decoder", () => {
  it("(a) leaves color untouched within perceptual Delta-E < 1.0 under pure D65 reference", () => {
    // 18% gray card under D65 is ~[118, 118, 118] (#767676)
    const ref: [number, number, number] = [118, 118, 118];
    const garment: [number, number, number] = [74, 51, 38]; // #4A3326 Espresso
    const img = buildSplitTestImage(ref, garment);

    const res = decodeGarmentColor(img, {
      mode: "reference",
      referenceType: "gray_card",
      referencePoint: { x: 0.25, y: 0.5, radius: 5 },
      garmentPoint: { x: 0.75, y: 0.5, radius: 5 },
    });

    expect(res.clippingWarning).toBeNull();
    const expectedLab = linearRgbToOklab(hexToLinearRgb("#4A3326"));
    expect(deltaEOk(res.lab, expectedLab)).toBeLessThan(1.0);
  });

  it("(b) recovers true neutral gray/cream from a simulated 3000K yellow-cast photo", () => {
    // True 18% gray card + warm cream garment under heavy 3000K yellow-amber cast
    const warmGain: [number, number, number] = [1.0, 0.72, 0.44];
    const refCast = applyIlluminant255([118, 118, 118], warmGain);
    const garmentTrue: [number, number, number] = [180, 180, 180]; // true neutral gray
    const garmentCast = applyIlluminant255(garmentTrue, warmGain);

    const img = buildSplitTestImage(refCast, garmentCast);

    const res = decodeGarmentColor(img, {
      mode: "reference",
      referenceType: "gray_card",
      referencePoint: { x: 0.25, y: 0.5, radius: 5 },
      garmentPoint: { x: 0.75, y: 0.5, radius: 5 },
    });

    expect(res.clippingWarning).toBeNull();
    // Neutral recovered: chroma C should be very close to 0 (vastly lower than the raw yellow cast)
    const rawLab = linearRgbToOklab(hexToLinearRgb(res.rawPatchHex));
    const rawChroma = Math.sqrt(rawLab.a * rawLab.a + rawLab.b * rawLab.b);
    expect(res.oklch.C).toBeLessThan(0.02);
    expect(res.oklch.C).toBeLessThan(rawChroma * 0.25);
  });

  it("(c) triggers REFERENCE_CLIPPED on blown-out [255, 255, 255] reference patch", () => {
    const img = buildSplitTestImage([255, 255, 255], [90, 60, 50]);

    const res = decodeGarmentColor(img, {
      mode: "reference",
      referenceType: "white_paper",
      referencePoint: { x: 0.25, y: 0.5, radius: 5 },
      garmentPoint: { x: 0.75, y: 0.5, radius: 5 },
    });

    expect(res.clippingWarning).toBe("REFERENCE_CLIPPED");
    expect(res.confidence).toBeLessThan(0.6);
  });

  it("(d) ambient preset fallback neutralizes warm 3000K indoor cast without reference paper", () => {
    const warmGain: [number, number, number] = [1.0, 0.72, 0.44];
    const castNeutral = applyIlluminant255([170, 170, 170], warmGain);
    const img = buildSplitTestImage(castNeutral, castNeutral);

    const res = decodeGarmentColor(img, {
      mode: "preset",
      lightingPreset: "warm_indoor_3000k",
      garmentPoint: { x: 0.75, y: 0.5, radius: 5 },
    });

    const rawLab = linearRgbToOklab(hexToLinearRgb(res.rawPatchHex));
    const rawChroma = Math.sqrt(rawLab.a * rawLab.a + rawLab.b * rawLab.b);
    expect(res.oklch.C).toBeLessThan(rawChroma * 0.35);
  });

  it("(e) micro-nudge shifts shade smoothly and stays strictly bounded", () => {
    const base = "#4A3326";
    const lighter = applyColorMicroNudge(base, {
      warmth: 0,
      lightness: 0.1,
      depth: 0,
    });
    expect(lighter).not.toBe(base);
    expect(deltaEHexOk(base, lighter)).toBeGreaterThan(2);
    expect(deltaEHexOk(base, lighter)).toBeLessThan(12);
  });

  it("(f) generates exact ISO 85.6mm x 54mm neutral vector SVG calibration card with B2B brand name", () => {
    const svg = buildCalibrationCardSvg("Atelier Rao");
    expect(svg).toContain('width="85.6mm"');
    expect(svg).toContain('height="54mm"');
    expect(svg).toContain("ATELIER RAO");
    expect(svg).toContain('fill="#181818"');
    expect(svg).toContain('fill="#1E1E1E"');
    expect(svg).toContain('fill="#767676"');
    expect(svg).toContain('fill="#FFFFFF"');
  });
});
