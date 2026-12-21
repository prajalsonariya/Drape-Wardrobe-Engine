/**
 * White-Balanced Garment Color Extractor (Phase 2 Stub)
 *
 * Future-proof module interface so real camera photos of T-shirts, jackets,
 * pants, or shoes can be white-balanced and decoded directly into the exact
 * `{ hex, finish }` outfit state schema used by `useStudioStore`.
 */

export interface WhiteBalanceCalibration {
  gainR: number;
  gainG: number;
  gainB: number;
  referenceNote?: string;
}

export interface ExtractedGarmentColor {
  hex: string;
  confidence: number;
  sampledPixels: number;
}

/**
 * Decodes a real garment photo using an optional white-balance calibration.
 * Currently returns a clean fallback stub — implement full K-means + shadow
 * rejection in the next phase without changing call sites.
 */
export async function extractWhiteBalancedHex(
  _imageSource: File | Blob | string,
  _calibration?: WhiteBalanceCalibration
): Promise<ExtractedGarmentColor> {
  return {
    hex: "#4A3326",
    confidence: 0,
    sampledPixels: 0,
  };
}
