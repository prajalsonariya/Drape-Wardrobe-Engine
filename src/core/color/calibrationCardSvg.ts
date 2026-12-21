/**
 * Pure Vector SVG Neutral Calibration Card Generator
 *
 * Exact ISO/IEC 7810 ID-1 credit-card dimensions: 85.6mm x 54.0mm.
 * Uses strictly neutral R=G=B fills so ZERO color cast enters calibration:
 *   - Frame:           #181818
 *   - Black (4%):      #1E1E1E
 *   - 18% Gray (Y=.18):#767676
 *   - White (unprinted matte paper): #FFFFFF with 0.2mm hairline outline
 */

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function verticalRulerTicks(x: number, yTop: number, yBottom: number): string {
  const count = 20;
  const parts: string[] = [
    `<line x1="${x}" y1="${yTop}" x2="${x}" y2="${yBottom}" stroke="#595959" stroke-width="0.14" />`,
  ];
  for (let i = 0; i <= count; i++) {
    const y = yTop + ((yBottom - yTop) * i) / count;
    const isMajor = i === 0 || i === count || i === count / 2;
    const half = isMajor ? 0.85 : 0.42;
    parts.push(
      `<line x1="${(x - half).toFixed(2)}" y1="${y.toFixed(2)}" x2="${(x + half).toFixed(2)}" y2="${y.toFixed(2)}" stroke="#595959" stroke-width="0.14" />`
    );
  }
  return parts.join("\n  ");
}

function horizontalRulerTicks(xLeft: number, xRight: number, y: number): string {
  const count = 12;
  const parts: string[] = [
    `<line x1="${xLeft}" y1="${y}" x2="${xRight}" y2="${y}" stroke="#595959" stroke-width="0.14" />`,
  ];
  for (let i = 0; i <= count; i++) {
    const x = xLeft + ((xRight - xLeft) * i) / count;
    const isMajor = i === 0 || i === count || i === count / 2;
    const h = isMajor ? 1.1 : 0.55;
    parts.push(
      `<line x1="${x.toFixed(2)}" y1="${(y - h).toFixed(2)}" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" stroke="#595959" stroke-width="0.14" />`
    );
  }
  return parts.join("\n  ");
}

function centerReticle(cx: number, cy: number, color: string): string {
  const r = 1.65;
  return [
    `<line x1="${(cx - r).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(cx + r).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="${color}" stroke-width="0.16" />`,
    `<line x1="${cx.toFixed(2)}" y1="${(cy - r).toFixed(2)}" x2="${cx.toFixed(2)}" y2="${(cy + r).toFixed(2)}" stroke="${color}" stroke-width="0.16" />`,
  ].join("\n  ");
}

export function buildCalibrationCardSvg(brandTitle = "DRAPE"): string {
  const cleanTitle = escapeXml(
    (brandTitle.trim() || "DRAPE").toUpperCase().slice(0, 26)
  );

  // ISO ID-1 geometry (mm)
  const W = 85.6;
  const H = 54.0;
  const padX = 4.0;
  const yHeaderLine = 8.4;
  const yPatchTop = 9.7;
  const yPatchBottom = 45.2;
  const patchH = yPatchBottom - yPatchTop;

  // 3 vertical patches matching reference proportions: narrow Black, wide 18% Gray, wide White
  const gap = 2.6;
  const blackX = padX;
  const blackW = 15.0;
  const grayX = blackX + blackW + gap;
  const grayW = 28.5;
  const whiteX = grayX + grayW + gap;
  const whiteW = W - padX - whiteX;

  const yRuler = 47.0;
  const yFooterLine = 48.2;
  const yFooterText = 51.0;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="85.6mm" height="54mm" viewBox="0 0 ${W} ${H}">
  <!-- Matte Charcoal Card Base (#181818, neutral R=G=B) -->
  <rect x="0" y="0" width="${W}" height="${H}" fill="#181818" />

  <!-- Top Header -->
  <text x="${padX}" y="6.6" fill="#E8E8E8" font-family="Helvetica Neue, Arial, sans-serif" font-size="3.1" font-weight="700" letter-spacing="0.45">${cleanTitle}</text>
  <text x="${W - padX}" y="6.6" fill="#A0A0A0" font-family="Helvetica Neue, Arial, sans-serif" font-size="1.95" font-weight="500" letter-spacing="0.28" text-anchor="end">NEUTRAL CALIBRATION</text>
  <line x1="${padX}" y1="${yHeaderLine}" x2="${W - padX}" y2="${yHeaderLine}" stroke="#595959" stroke-width="0.16" />

  <!-- Patch 1: Black (4% reflectance, #1E1E1E) -->
  <rect x="${blackX}" y="${yPatchTop}" width="${blackW}" height="${patchH}" fill="#1E1E1E" />

  <!-- Vertical Hairline Ruler 1 -->
  ${verticalRulerTicks(blackX + blackW + gap / 2, yPatchTop, yPatchBottom)}

  <!-- Patch 2: 18% Neutral Gray (linear Y=0.18, #767676) -->
  <rect x="${grayX}" y="${yPatchTop}" width="${grayW}" height="${patchH}" fill="#767676" />
  ${centerReticle(grayX + grayW / 2, yPatchTop + patchH / 2, "#A8A8A8")}

  <!-- Vertical Hairline Ruler 2 -->
  ${verticalRulerTicks(grayX + grayW + gap / 2, yPatchTop, yPatchBottom)}

  <!-- Patch 3: White (Unprinted matte paper, #FFFFFF with 0.2mm hairline outline) -->
  <rect x="${whiteX}" y="${yPatchTop}" width="${whiteW}" height="${patchH}" fill="#FFFFFF" stroke="#BDBDBD" stroke-width="0.2" />
  ${centerReticle(whiteX + whiteW / 2, yPatchTop + patchH / 2, "#B0B0B0")}

  <!-- Bottom Micro-Tick Tracks -->
  ${horizontalRulerTicks(blackX, blackX + blackW, yRuler)}
  ${horizontalRulerTicks(grayX, grayX + grayW, yRuler)}
  ${horizontalRulerTicks(whiteX, whiteX + whiteW, yRuler)}

  <!-- Bottom Footer Divider & Technical Labels -->
  <line x1="${padX}" y1="${yFooterLine}" x2="${W - padX}" y2="${yFooterLine}" stroke="#595959" stroke-width="0.16" />
  <text x="${blackX}" y="${yFooterText}" fill="#B0B0B0" font-family="Helvetica Neue, Arial, sans-serif" font-size="1.6" font-weight="500" letter-spacing="0.22">BLACK</text>
  <text x="${grayX}" y="${yFooterText}" fill="#B0B0B0" font-family="Helvetica Neue, Arial, sans-serif" font-size="1.6" font-weight="500" letter-spacing="0.22">18% GRAY</text>
  <text x="${whiteX}" y="${yFooterText}" fill="#B0B0B0" font-family="Helvetica Neue, Arial, sans-serif" font-size="1.6" font-weight="500" letter-spacing="0.22">WHITE</text>
  <text x="${W - padX}" y="${yFooterText}" fill="#B0B0B0" font-family="Helvetica Neue, Arial, sans-serif" font-size="1.6" font-weight="500" letter-spacing="0.22" text-anchor="end">D65</text>
</svg>`;
}
