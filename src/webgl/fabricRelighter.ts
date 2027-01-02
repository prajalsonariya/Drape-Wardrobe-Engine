import {
  DEFAULT_STUDIO_ASSETS,
  GarmentKey,
  OutfitState,
  SOLE_TONE_HEX,
  SceneMoodId,
  ShaderParams,
  SoleTone,
  StudioAssetKey,
  ViewMode,
} from "@/store/useStudioStore";
import { getTemplateDef } from "@/types/templates";

export interface StageRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const VIRTUAL_W = 1080;
const VIRTUAL_H = 1800;

const OUTFIT_RECTS = {
  upper: { x: 165, y: 20, w: 750, h: 1000 } as StageRect,
  lower: { x: 165, y: 660, w: 750, h: 1000 } as StageRect,
  shoes: { x: 355, y: 1360, w: 370, h: 493 } as StageRect,
};

const PANTS_WAIST_STAGE_Y = (660 + (98 / 1536) * 1000) / VIRTUAL_H;

const ENV_MODE_INDEX: Record<SceneMoodId, number> = {
  gallery: 0,
  spotlight: 1,
  daylight: 2,
  golden: 3,
  evening: 4,
};

const VERT_SRC = `#version 300 es
precision highp float;

in vec2 aPos;
in vec2 aUv;

uniform vec4 uRect;    // virtual 0..1 rect
uniform float uZoom;   // 1.0 .. 4.0 GPU zoom
uniform vec2 uPan;     // virtual 0..1 pan offset

out vec2 vUv;
out vec2 vStageUv;

void main() {
  vUv = aUv;
  vec2 stagePos = uRect.xy + aPos * uRect.zw;
  vStageUv = stagePos;
  // Apply zoom & pan around stage center directly in vertex shader (razor-sharp WebGL2 buffer!)
  vec2 centered = (stagePos - vec2(0.5)) * uZoom + vec2(0.5) + uPan;
  vec2 clip = vec2(centered.x * 2.0 - 1.0, 1.0 - centered.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

// v2 Dynamic-Range Photographic Relighting Shader:
// - Alpha-weighted sampling (eliminates dark border halo fringe)
// - Interior 3rd-97th luminance stretch + DoG Seam/Detail Pop
// - Adaptive non-plastic Highlight Lift on dark fabrics
// - Two-stage contact + ambient inter-layer shadows
// - Optional Environment Lighting on Clothes (linear space, zero tint when OFF)
// - Premultiplied alpha output
const FABRIC_FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
in vec2 vStageUv;

uniform sampler2D uTex;
uniform vec2 uTexSize;
uniform vec3 uTargetColor;
uniform float uLumMin;
uniform float uLumMid;
uniform float uLumMax;

uniform float uFoldContrast;
uniform float uShadowRichness;
uniform float uHighlightLift;
uniform float uSeamPop;
uniform float uEdgeCleanup;
uniform float uOcclusion;

uniform int uEnvMode; // 0=gallery/off, 1=spotlight, 2=daylight, 3=golden, 4=evening
uniform int uIsShoe;
uniform int uCompareOriginal;
uniform int uUntinted;
uniform vec2 uCropU;

uniform int uHasShadow;
uniform sampler2D uShadowTex;
uniform vec4 uShadowRect;
uniform vec2 uShadowOffset;
uniform float uShadowOpacity;

uniform int uHasMask;
uniform sampler2D uMaskTex;
uniform vec4 uMaskRect;
uniform float uMaskWaistY;
uniform float uWaistShadowOpacity;

out vec4 fragColor;

float srgbLum(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

// Alpha-weighted neighborhood luminance (never blends transparent black RGB into edges)
float sampleWeightedLum(vec2 uv, float radiusPx) {
  vec2 px = radiusPx / uTexSize;
  vec2 offs[8] = vec2[8](
    vec2( 1.0,  0.0), vec2(-1.0,  0.0),
    vec2( 0.0,  1.0), vec2( 0.0, -1.0),
    vec2( 0.7,  0.7), vec2(-0.7,  0.7),
    vec2( 0.7, -0.7), vec2(-0.7, -0.7)
  );
  vec4 center = texture(uTex, uv);
  float sum = srgbLum(center.rgb) * center.a;
  float wSum = center.a;
  for (int i = 0; i < 8; i++) {
    vec2 suv = clamp(uv + offs[i] * px, vec2(0.0), vec2(1.0));
    vec4 s = texture(uTex, suv);
    // Skip near-transparent texels so black rgb(0,0,0,0) never bleeds into bright edges
    float w = smoothstep(0.08, 0.85, s.a);
    sum += srgbLum(s.rgb) * w;
    wSum += w;
  }
  return wSum > 0.001 ? sum / wSum : srgbLum(center.rgb);
}

float sampleShadowAlpha(sampler2D tex, vec4 rect, vec2 stageUv) {
  vec2 uv = (stageUv - rect.xy) / rect.zw;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  return texture(tex, uv).a;
}

float blurredShadow(sampler2D tex, vec4 rect, vec2 stageUv, vec2 offset, vec2 radius) {
  vec2 base = stageUv - offset;
  float s = 0.0;
  s += sampleShadowAlpha(tex, rect, base) * 0.28;
  s += sampleShadowAlpha(tex, rect, base + vec2(radius.x, 0.0)) * 0.14;
  s += sampleShadowAlpha(tex, rect, base - vec2(radius.x, 0.0)) * 0.14;
  s += sampleShadowAlpha(tex, rect, base + vec2(0.0, radius.y)) * 0.14;
  s += sampleShadowAlpha(tex, rect, base - vec2(0.0, radius.y)) * 0.14;
  s += sampleShadowAlpha(tex, rect, base + radius * 0.7) * 0.04;
  s += sampleShadowAlpha(tex, rect, base - radius * 0.7) * 0.04;
  s += sampleShadowAlpha(tex, rect, base + vec2(radius.x, -radius.y) * 0.7) * 0.04;
  s += sampleShadowAlpha(tex, rect, base + vec2(-radius.x, radius.y) * 0.7) * 0.04;
  return clamp(s, 0.0, 1.0);
}

void main() {
  if (vUv.x < uCropU.x || vUv.x > uCropU.y) discard;
  vec4 texSample = texture(uTex, vUv);
  float alpha = texSample.a;
  if (alpha < 0.015) discard;

  // Tucked top strict clipping (below waistband line + horizontal hip contour taper)
  float waistShadow = 0.0;
  if (uHasMask == 1) {
    if (vStageUv.y > uMaskWaistY + 0.008) discard;
    if (vStageUv.y > 0.33) {
      float taper = smoothstep(0.33, uMaskWaistY, vStageUv.y);
      float waistMinX = mix(0.32, 0.372, taper);
      float waistMaxX = mix(0.68, 0.631, taper);
      if (vStageUv.x < waistMinX || vStageUv.x > waistMaxX) discard;
      float edgeL = smoothstep(waistMinX, waistMinX + 0.004, vStageUv.x);
      float edgeR = smoothstep(waistMaxX, waistMaxX - 0.004, vStageUv.x);
      alpha *= min(edgeL, edgeR);
    }
    float maskAlpha = sampleShadowAlpha(uMaskTex, uMaskRect, vStageUv);
    if (maskAlpha > 0.42) discard;
    alpha *= (1.0 - smoothstep(0.14, 0.42, maskAlpha));
    if (vStageUv.y > uMaskWaistY) {
      alpha *= (1.0 - smoothstep(uMaskWaistY, uMaskWaistY + 0.008, vStageUv.y));
    }
    if (alpha < 0.015) discard;

    float waistTight = blurredShadow(uMaskTex, uMaskRect, vStageUv, vec2(0.0, -0.003), vec2(0.002, 0.003));
    float waistSoft  = blurredShadow(uMaskTex, uMaskRect, vStageUv, vec2(0.0, -0.010), vec2(0.008, 0.014));
    waistShadow = clamp(waistTight * 0.6 + waistSoft * 0.45, 0.0, 1.0) * uWaistShadowOpacity;
  }

  // Compare Original or un-tinted hardware/buttons overlay
  if (uCompareOriginal == 1 || uUntinted == 1) {
    vec3 outOrig = texSample.rgb * (uCompareOriginal == 1 ? 1.0 : uOcclusion);
    fragColor = vec4(outOrig * alpha, alpha);
    return;
  }

  // Edge-fringe guard: identify anti-aliased border pixels (alpha < 0.95)
  float edgeMask = 1.0 - smoothstep(0.55, 0.95, alpha);
  float rawLum = srgbLum(texSample.rgb);
  float blurSmall = sampleWeightedLum(vUv, 2.2);
  float blurWide  = sampleWeightedLum(vUv, 5.5);

  // Clean faint dark halo fringe on border texels without softening silhouettes
  float cleanLum = mix(rawLum, max(rawLum, blurWide), edgeMask * clamp(uEdgeCleanup, 0.0, 1.0));
  if (uEdgeCleanup > 1.0) {
    cleanLum = mix(cleanLum, uLumMid, edgeMask * (uEdgeCleanup - 1.0) * 0.5);
  }
  float effectiveLum = uIsShoe == 1 ? mix(blurSmall, cleanLum, 0.42) : cleanLum;

  // Step 1: sRGB -> Linear Light
  vec3 linearDye = pow(max(uTargetColor, vec3(0.0004)), vec3(2.2));
  float targetL = clamp(srgbLum(uTargetColor), 0.0, 1.0);

  // Step 2: Auto-Stretch White-Cloth Range (3rd-97th interior percentiles -> ~0.52 creases, ~1.10 peaks)
  float span = max(0.05, uLumMax - uLumMin);
  float tNorm = clamp((effectiveLum - uLumMin) / span, 0.0, 1.15);
  float midNorm = clamp((uLumMid - uLumMin) / span, 0.15, 0.85);
  // Map tNorm smoothly so 0 -> 0.52, midNorm -> 1.0, 1.0 -> 1.10
  float stretchedShade = tNorm <= midNorm
    ? mix(0.52, 1.0, tNorm / max(0.05, midNorm))
    : mix(1.0, 1.10, (tNorm - midNorm) / max(0.05, 1.0 - midNorm));

  // Soften contrast curve on border pixels so silhouettes never look dark-outlined
  float localContrast = mix(uFoldContrast, 0.88, edgeMask * 0.85);
  float adaptCurve = mix(1.08, 0.72, pow(targetL, 0.7)) * localContrast;
  float shade = pow(max(0.18, stretchedShade), adaptCurve);

  // Protect light colors (Cream / White) from double-darkening
  float creamProtect = smoothstep(0.68, 0.96, targetL);
  shade = mix(shade, mix(shade, 1.0, 0.34), creamProtect);

  // Step 3: Beer-Lambert Multi-Bounce Dye Model (rich deep shadows, zero milky washout)
  float foldDepth = clamp((1.0 - stretchedShade) * 1.9, 0.0, 1.0);
  vec3 richDye = pow(max(linearDye, vec3(0.0004)), vec3(1.0 + foldDepth * uShadowRichness));
  vec3 dyed = mix(linearDye, richDye, smoothstep(0.0, 0.85, foldDepth));
  vec3 lit = dyed * shade;

  // Step 4: Alpha-Aware DoG Seam / Detail Pop (keeps lapels, ribs, pockets, stitching crisp on darks)
  if (uIsShoe == 0) {
    float detail = clamp((rawLum - blurWide) * 2.2, -0.14, 0.14);
    float seamAmt = uSeamPop * (1.0 - edgeMask) * mix(1.45, 0.55, targetL);
    lit *= clamp(1.0 + detail * seamAmt * 2.2, 0.65, 1.38);
  }

  // Step 5: Adaptive Non-Plastic Dark-Fabric Highlight Lift (upper ~20% ridge highlights)
  float ridgeMask = smoothstep(0.78, 1.0, tNorm) * (1.0 - edgeMask * 0.7);
  float darkBoost = mix(1.0, 0.15, pow(targetL, 0.75));
  vec3 liftTint = mix(linearDye * 1.9 + vec3(0.03), vec3(0.95, 0.94, 0.92), 0.35);
  lit += liftTint * ridgeMask * uHighlightLift * darkBoost * (uIsShoe == 1 ? 0.55 : 0.36);

  // Step 6: Optional Environment Lighting on Clothes (linear space, zero tint when OFF)
  if (uEnvMode == 1) {
    // Spotlight: focused overhead pool (chest/shoulders brighter, hem deeper)
    float spotFalloff = mix(1.16, 0.72, smoothstep(0.12, 0.92, vStageUv.y));
    float centerBeam = 1.0 - smoothstep(0.12, 0.52, abs(vStageUv.x - 0.5)) * 0.18;
    lit *= spotFalloff * centerBeam;
  } else if (uEnvMode == 2) {
    // Natural Daylight: gentle cool-white lift from upper-left + slightly cooler shadows
    float keyDir = 1.0 + (1.0 - vStageUv.x) * 0.10 + (1.0 - vStageUv.y) * 0.08 - 0.08;
    vec3 coolTint = mix(vec3(0.96, 0.99, 1.04), vec3(1.01, 1.02, 1.03), smoothstep(0.0, 1.0, shade));
    lit *= coolTint * keyDir;
  } else if (uEnvMode == 3) {
    // Golden Hour: warm amber key tint across lit ridges + richer warm shadow falloff
    float keyMask = smoothstep(0.6, 1.05, stretchedShade);
    vec3 warmKey = mix(vec3(1.03, 0.96, 0.90), vec3(1.14, 1.02, 0.88), keyMask);
    lit *= warmKey;
  } else if (uEnvMode == 4) {
    // Evening: subtle dimming + faint cool-silver edge rim along shoulders/sleeves
    float rimEdge = smoothstep(0.05, 0.95, alpha) * (1.0 - smoothstep(0.82, 1.0, alpha));
    float upperMask = 1.0 - smoothstep(0.15, 0.85, vStageUv.y);
    lit *= 0.84;
    lit += vec3(0.55, 0.62, 0.78) * rimEdge * upperMask * 0.22;
  }

  // Step 7: Interior Occlusion
  lit *= uOcclusion;

  // Step 8: Two-Stage Inter-Layer Cast Shadow (tight 2-4px contact + softer 16-24px ambient falloff)
  float castShadow = 0.0;
  if (uHasShadow == 1) {
    float tight = blurredShadow(
      uShadowTex, uShadowRect, vStageUv,
      uShadowOffset * 0.35, vec2(0.0025, 0.0025)
    );
    float ambient = blurredShadow(
      uShadowTex, uShadowRect, vStageUv,
      uShadowOffset * 1.15, vec2(0.011, 0.012)
    );
    castShadow = clamp(tight * 0.58 + ambient * 0.52, 0.0, 1.0) * uShadowOpacity;
  }
  lit *= (1.0 - clamp(castShadow + waistShadow, 0.0, 0.72));

  // Linear -> sRGB and Premultiplied Alpha Output
  vec3 outSrgb = pow(clamp(lit, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(outSrgb * alpha, alpha);
}
`;

const GROUND_SHADOW_FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
uniform float uStrength;
out vec4 fragColor;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float dist = length(p);
  float a = smoothstep(1.0, 0.0, dist);
  a = pow(a, 2.2) * uStrength;
  // Premultiplied dark warm charcoal contact shadow
  vec3 c = vec3(0.05, 0.045, 0.04);
  fragColor = vec4(c * a, a);
}
`;

interface LoadedLayer {
  url: string;
  tex: WebGLTexture;
  width: number;
  height: number;
  lumMin: number;
  lumMid: number;
  lumMax: number;
  // Real non-transparent bounding box (normalized 0..1 inside the image)
  bboxMinX: number;
  bboxMaxX: number;
  bboxMinY: number;
  bboxMaxY: number;
  hitData: Uint8Array;
  hitW: number;
  hitH: number;
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const n = parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error("Failed to create shader");
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`Shader compile error: ${info}`);
  }
  return sh;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error("Failed to create WebGL2 program");
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${info}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

interface DrawEntry {
  key: StudioAssetKey;
  garment: GarmentKey;
  rect: StageRect;
  hex: string;
  occlusion: number;
  untinted?: boolean;
  isShoe?: boolean;
  cropU?: [number, number];
  shadowCasterKey?: StudioAssetKey;
  shadowCasterRect?: StageRect;
  shadowOffsetPx?: [number, number];
  shadowOpacity?: number;
  maskKey?: StudioAssetKey;
  maskRect?: StageRect;
  maskWaistY?: number;
  waistShadowOpacity?: number;
}

export interface RenderOptions {
  outfit: OutfitState;
  viewMode: ViewMode;
  selectedGarment: GarmentKey;
  params: ShaderParams;
  soleTone?: SoleTone;
  compareOriginal?: boolean;
  sceneMood?: SceneMoodId;
  environmentOnClothes?: boolean;
  zoom?: number;
  pan?: { x: number; y: number };
}

export class FabricRelighter {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private fabricProg: WebGLProgram;
  private shadowProg: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private layers = new Map<StudioAssetKey, LoadedLayer>();
  private loadingUrls = new Map<StudioAssetKey, string>();
  private assetUrls: Partial<Record<StudioAssetKey, string>> = {
    ...DEFAULT_STUDIO_ASSETS,
  };
  private sampleCanvas: HTMLCanvasElement | null = null;
  private disposed = false;
  private uniformCache = new Map<string, WebGLUniformLocation | null>();

  private getUniform(prog: WebGLProgram, name: string): WebGLUniformLocation | null {
    const key = prog === this.fabricProg ? `f:${name}` : `s:${name}`;
    if (this.uniformCache.has(key)) return this.uniformCache.get(key) ?? null;
    const loc = this.gl.getUniformLocation(prog, name);
    this.uniformCache.set(key, loc);
    return loc;
  }
  private lastDrawList: DrawEntry[] = [];
  private onAssetLoaded?: () => void;

  constructor(canvas: HTMLCanvasElement, onAssetLoaded?: () => void) {
    this.canvas = canvas;
    this.onAssetLoaded = onAssetLoaded;
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
    });
    if (!gl) {
      throw new Error("WebGL2 is not supported on this browser.");
    }
    this.gl = gl;

    this.fabricProg = createProgram(gl, VERT_SRC, FABRIC_FRAG_SRC);
    this.shadowProg = createProgram(gl, VERT_SRC, GROUND_SHADOW_FRAG_SRC);

    const vao = gl.createVertexArray();
    if (!vao) throw new Error("Failed to create VAO");
    this.vao = vao;
    gl.bindVertexArray(vao);

    const quad = new Float32Array([
      0, 0, 0, 0,
      1, 0, 1, 0,
      0, 1, 0, 1,
      1, 1, 1, 1,
    ]);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(this.fabricProg, "aPos");
    const uvLoc = gl.getAttribLocation(this.fabricProg, "aUv");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);

    // Premultiplied alpha blending — prevents dark fringe bleed across transparent edges
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  public syncAssets(overrides: Partial<Record<StudioAssetKey, string>>): void {
    const combined: Partial<Record<StudioAssetKey, string>> = {
      ...DEFAULT_STUDIO_ASSETS,
      ...overrides,
    };
    this.assetUrls = combined;

    // Remove layers whose URL disappeared or changed; only re-fetch lazily on render
    for (const key of Array.from(this.layers.keys())) {
      const nextUrl = combined[key];
      const existing = this.layers.get(key);
      if (!nextUrl || (existing && existing.url !== nextUrl)) {
        if (existing) this.gl.deleteTexture(existing.tex);
        this.layers.delete(key);
      }
    }
    for (const key of Array.from(this.loadingUrls.keys())) {
      const nextUrl = combined[key];
      if (!nextUrl || this.loadingUrls.get(key) !== nextUrl) {
        this.loadingUrls.delete(key);
      }
    }
  }

  private ensureAsset(key: StudioAssetKey): boolean {
    const url = this.assetUrls[key];
    if (!url) return false;
    const existing = this.layers.get(key);
    if (existing && existing.url === url) return true;
    if (this.loadingUrls.get(key) !== url) {
      this.loadTexture(key, url);
    }
    return false;
  }

  private loadTexture(key: StudioAssetKey, url: string): void {
    this.loadingUrls.set(key, url);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (this.disposed) return;
      if (this.loadingUrls.get(key) !== url) return;
      this.loadingUrls.delete(key);

      const gl = this.gl;
      const tex = gl.createTexture();
      if (!tex) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      // Keep straight RGB during upload so our alpha-weighted shader samples exact un-multiplied cloth colors
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

      const sampleW = 128;
      const sampleH = 170;
      if (!this.sampleCanvas) {
        this.sampleCanvas = document.createElement("canvas");
        this.sampleCanvas.width = sampleW;
        this.sampleCanvas.height = sampleH;
      }
      const ctx = this.sampleCanvas.getContext("2d", { willReadFrequently: true });
      const hist = new Uint32Array(256);
      let opaqueCount = 0;
      const hitData = new Uint8Array(sampleW * sampleH);

      let minX = sampleW,
        maxX = 0,
        minY = sampleH,
        maxY = 0;

      if (ctx) {
        ctx.clearRect(0, 0, sampleW, sampleH);
        ctx.drawImage(img, 0, 0, sampleW, sampleH);
        const px = ctx.getImageData(0, 0, sampleW, sampleH).data;
        for (let y = 0; y < sampleH; y++) {
          for (let x = 0; x < sampleW; x++) {
            const i = y * sampleW + x;
            const a = px[i * 4 + 3];
            hitData[i] = a;
            // Real visible bounding box (alpha > 0.05)
            if (a > 13) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
            // Strictly INTERIOR opaque pixels (alpha > 0.96) for luminance calibration
            if (a > 245) {
              const bin = Math.min(
                255,
                Math.max(
                  0,
                  Math.round(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2])
                )
              );
              hist[bin] += 1;
              opaqueCount += 1;
            }
          }
        }
      }

      const pct = (p: number, fallback: number) => {
        if (opaqueCount === 0) return fallback;
        const target = Math.min(opaqueCount - 1, Math.floor(opaqueCount * p));
        let cum = 0;
        for (let b = 0; b < 256; b++) {
          cum += hist[b];
          if (cum > target) return b / 255;
        }
        return fallback;
      };

      const prev = this.layers.get(key);
      if (prev) gl.deleteTexture(prev.tex);

      const hasBox = maxX > minX && maxY > minY;
      this.layers.set(key, {
        url,
        tex,
        width: img.naturalWidth || 864,
        height: img.naturalHeight || 1152,
        lumMin: pct(0.03, 0.8),
        lumMid: pct(0.68, 0.92),
        lumMax: pct(0.97, 0.98),
        bboxMinX: hasBox ? minX / sampleW : 0.1,
        bboxMaxX: hasBox ? (maxX + 1) / sampleW : 0.9,
        bboxMinY: hasBox ? minY / sampleH : 0.1,
        bboxMaxY: hasBox ? (maxY + 1) / sampleH : 0.9,
        hitData,
        hitW: sampleW,
        hitH: sampleH,
      });

      this.onAssetLoaded?.();
    };
    img.src = url;
  }

  private fitRect(baseRect: StageRect, key: StudioAssetKey): StageRect {
    const layer = this.layers.get(key);
    if (!layer || layer.height === 0) return baseRect;
    const aspect = layer.width / layer.height;
    const newW = baseRect.h * aspect;
    const cx = baseRect.x + baseRect.w / 2;
    return { x: cx - newW / 2, y: baseRect.y, w: newW, h: baseRect.h };
  }

  /**
   * Auto-fits a solo garment so its REAL visible bounding box occupies ~72% of stage height
   * (or ~78% width if wide like shoes/ties), centered cleanly inside the frame.
   */
  private computeSoloFitRect(key: StudioAssetKey): {
    rect: StageRect;
    bottomY: number;
    visibleWidth: number;
  } {
    const layer = this.layers.get(key);
    if (!layer) {
      return {
        rect: { x: 100, y: 180, w: 880, h: 1173 },
        bottomY: 1353,
        visibleWidth: 600,
      };
    }

    const bw = Math.max(0.08, layer.bboxMaxX - layer.bboxMinX);
    const bh = Math.max(0.08, layer.bboxMaxY - layer.bboxMinY);
    const aspect = layer.width / layer.height;

    const targetVisH = VIRTUAL_H * 0.7;
    const targetVisW = VIRTUAL_W * 0.76;

    let h = targetVisH / bh;
    let w = h * aspect;

    // Ensure wide items (shoes, overshirt sleeves) stay comfortably inside horizontal margins
    if (w * bw > targetVisW) {
      w = targetVisW / bw;
      h = w / aspect;
    }

    const visCenterX = (layer.bboxMinX + layer.bboxMaxX) * 0.5;
    const visCenterY = (layer.bboxMinY + layer.bboxMaxY) * 0.5;

    const x = VIRTUAL_W * 0.5 - visCenterX * w;
    const y = VIRTUAL_H * 0.49 - visCenterY * h;
    const bottomY = y + layer.bboxMaxY * h;

    return {
      rect: { x, y, w, h },
      bottomY,
      visibleWidth: w * bw,
    };
  }

  private rectToNorm(rect: StageRect): [number, number, number, number] {
    return [
      rect.x / VIRTUAL_W,
      rect.y / VIRTUAL_H,
      rect.w / VIRTUAL_W,
      rect.h / VIRTUAL_H,
    ];
  }

  private drawGroundShadow(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    strength: number,
    zoom: number,
    pan: { x: number; y: number }
  ): void {
    const gl = this.gl;
    gl.useProgram(this.shadowProg);
    gl.bindVertexArray(this.vao);
    const rect: [number, number, number, number] = [
      (cx - rx) / VIRTUAL_W,
      (cy - ry) / VIRTUAL_H,
      (rx * 2) / VIRTUAL_W,
      (ry * 2) / VIRTUAL_H,
    ];
    gl.uniform4f(this.getUniform(this.shadowProg, "uRect"), ...rect);
    gl.uniform1f(this.getUniform(this.shadowProg, "uZoom"), zoom);
    gl.uniform2f(this.getUniform(this.shadowProg, "uPan"), pan.x, pan.y);
    gl.uniform1f(this.getUniform(this.shadowProg, "uStrength"), strength);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private drawLayer(
    entry: DrawEntry,
    params: ShaderParams,
    compareOriginal: boolean,
    envMode: number,
    zoom: number,
    pan: { x: number; y: number },
    skipFitRect = false
  ): void {
    const layer = this.layers.get(entry.key);
    if (!layer) return;

    const drawRect = skipFitRect ? entry.rect : this.fitRect(entry.rect, entry.key);
    const gl = this.gl;
    gl.useProgram(this.fabricProg);
    gl.bindVertexArray(this.vao);

    gl.uniform4f(
      this.getUniform(this.fabricProg, "uRect"),
      ...this.rectToNorm(drawRect)
    );
    gl.uniform1f(this.getUniform(this.fabricProg, "uZoom"), zoom);
    gl.uniform2f(this.getUniform(this.fabricProg, "uPan"), pan.x, pan.y);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, layer.tex);
    gl.uniform1i(this.getUniform(this.fabricProg, "uTex"), 0);
    gl.uniform2f(
      this.getUniform(this.fabricProg, "uTexSize"),
      layer.width,
      layer.height
    );

    const [r, g, b] = hexToRgb01(entry.hex);
    gl.uniform3f(this.getUniform(this.fabricProg, "uTargetColor"), r, g, b);
    gl.uniform1f(this.getUniform(this.fabricProg, "uLumMin"), layer.lumMin);
    gl.uniform1f(this.getUniform(this.fabricProg, "uLumMid"), layer.lumMid);
    gl.uniform1f(this.getUniform(this.fabricProg, "uLumMax"), layer.lumMax);
    gl.uniform1f(
      this.getUniform(this.fabricProg, "uFoldContrast"),
      params.foldContrast
    );
    gl.uniform1f(
      this.getUniform(this.fabricProg, "uShadowRichness"),
      params.shadowRichness
    );
    gl.uniform1f(
      this.getUniform(this.fabricProg, "uHighlightLift"),
      params.highlightLift
    );
    gl.uniform1f(
      this.getUniform(this.fabricProg, "uSeamPop"),
      params.seamPop
    );
    gl.uniform1f(
      this.getUniform(this.fabricProg, "uEdgeCleanup"),
      params.edgeCleanup
    );
    gl.uniform1f(
      this.getUniform(this.fabricProg, "uOcclusion"),
      entry.occlusion
    );
    gl.uniform1i(this.getUniform(this.fabricProg, "uEnvMode"), envMode);
    gl.uniform1i(
      this.getUniform(this.fabricProg, "uIsShoe"),
      entry.isShoe ? 1 : 0
    );
    gl.uniform1i(
      this.getUniform(this.fabricProg, "uCompareOriginal"),
      compareOriginal ? 1 : 0
    );
    gl.uniform1i(
      this.getUniform(this.fabricProg, "uUntinted"),
      entry.untinted ? 1 : 0
    );
    gl.uniform2f(
      this.getUniform(this.fabricProg, "uCropU"),
      entry.cropU ? entry.cropU[0] : 0.0,
      entry.cropU ? entry.cropU[1] : 1.0
    );

    const shadowLayer = entry.shadowCasterKey
      ? this.layers.get(entry.shadowCasterKey)
      : undefined;
    if (
      shadowLayer &&
      entry.shadowCasterRect &&
      entry.shadowCasterKey &&
      (entry.shadowOpacity ?? 0) > 0
    ) {
      const shRect = this.fitRect(entry.shadowCasterRect, entry.shadowCasterKey);
      gl.uniform1i(this.getUniform(this.fabricProg, "uHasShadow"), 1);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, shadowLayer.tex);
      gl.uniform1i(this.getUniform(this.fabricProg, "uShadowTex"), 1);
      gl.uniform4f(
        this.getUniform(this.fabricProg, "uShadowRect"),
        ...this.rectToNorm(shRect)
      );
      const [ox, oy] = entry.shadowOffsetPx ?? [0, 0];
      gl.uniform2f(
        this.getUniform(this.fabricProg, "uShadowOffset"),
        ox / VIRTUAL_W,
        oy / VIRTUAL_H
      );
      gl.uniform1f(
        this.getUniform(this.fabricProg, "uShadowOpacity"),
        entry.shadowOpacity ?? 0
      );
    } else {
      gl.uniform1i(this.getUniform(this.fabricProg, "uHasShadow"), 0);
    }

    const maskLayer = entry.maskKey ? this.layers.get(entry.maskKey) : undefined;
    if (maskLayer && entry.maskRect && entry.maskKey) {
      const mRect = this.fitRect(entry.maskRect, entry.maskKey);
      gl.uniform1i(this.getUniform(this.fabricProg, "uHasMask"), 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, maskLayer.tex);
      gl.uniform1i(this.getUniform(this.fabricProg, "uMaskTex"), 2);
      gl.uniform4f(
        this.getUniform(this.fabricProg, "uMaskRect"),
        ...this.rectToNorm(mRect)
      );
      gl.uniform1f(
        this.getUniform(this.fabricProg, "uMaskWaistY"),
        entry.maskWaistY ?? PANTS_WAIST_STAGE_Y
      );
      gl.uniform1f(
        this.getUniform(this.fabricProg, "uWaistShadowOpacity"),
        entry.waistShadowOpacity ?? 0.35
      );
    } else {
      gl.uniform1i(this.getUniform(this.fabricProg, "uHasMask"), 0);
    }

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private resolveOuterAssets(outfit: OutfitState): {
    back?: StudioAssetKey;
    front: StudioAssetKey;
    solo?: StudioAssetKey;
  } {
    const def = getTemplateDef(outfit.outer.templateId);
    const wantClosed = outfit.outer.state === "closed";
    const chosen =
      (wantClosed && def?.states.closed) ||
      def?.states.open ||
      def?.states.closed;
    if (chosen) {
      this.ensureAsset(chosen.front);
      if (chosen.back) this.ensureAsset(chosen.back);
      if (chosen.solo) this.ensureAsset(chosen.solo);
      return chosen;
    }
    this.ensureAsset("jacket_back");
    this.ensureAsset("jacket_front");
    return { back: "jacket_back", front: "jacket_front", solo: "jacket_original" };
  }

  private resolveMidAssets(outfit: OutfitState): {
    back?: StudioAssetKey;
    front: StudioAssetKey;
  } | null {
    if (!outfit.mid.enabled) return null;
    const def = getTemplateDef(outfit.mid.templateId);
    if (def?.states.open) {
      this.ensureAsset(def.states.open.front);
      if (def.states.open.back) this.ensureAsset(def.states.open.back);
      return def.states.open;
    }
    return null;
  }

  private resolveBaseAsset(
    outfit: OutfitState,
    hasLayerOver: boolean
  ): StudioAssetKey {
    const def = getTemplateDef(outfit.base.templateId);
    if (
      outfit.mid.enabled &&
      outfit.mid.templateId === "crewneck_sweater" &&
      outfit.base.templateId === "tshirt_default"
    ) {
      this.ensureAsset("tshirt_crewneck");
      return "tshirt_crewneck";
    }
    if (!hasLayerOver && def?.solo) {
      this.ensureAsset(def.solo);
      return def.solo;
    }
    if (def?.states.open) {
      this.ensureAsset(def.states.open.front);
      return def.states.open.front;
    }
    const fallback: StudioAssetKey = hasLayerOver
      ? "tshirt_layered"
      : "tshirt_original";
    this.ensureAsset(fallback);
    return fallback;
  }

  private resolveBottomAssets(outfit: OutfitState): {
    back?: StudioAssetKey;
    front: StudioAssetKey;
  } {
    const def = getTemplateDef(outfit.bottom.templateId);
    if (def?.states.open) {
      this.ensureAsset(def.states.open.front);
      if (def.states.open.back) this.ensureAsset(def.states.open.back);
      return { back: def.states.open.back, front: def.states.open.front };
    }
    this.ensureAsset("pants_back");
    this.ensureAsset("pants_front");
    return { back: "pants_back", front: "pants_front" };
  }

  private resolveShoesAsset(outfit: OutfitState): StudioAssetKey {
    const def = getTemplateDef(outfit.shoes.templateId);
    if (def?.solo) {
      this.ensureAsset(def.solo);
      return def.solo;
    }
    this.ensureAsset("shoes");
    return "shoes";
  }

  public render(opts: RenderOptions): void {
    const {
      outfit,
      viewMode,
      selectedGarment,
      params,
      soleTone = "cream",
      compareOriginal = false,
      sceneMood = "gallery",
      environmentOnClothes = false,
      zoom = 1,
      pan = { x: 0, y: 0 },
    } = opts;

    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const envMode = environmentOnClothes ? ENV_MODE_INDEX[sceneMood] : 0;
    const isDarkScene = sceneMood === "spotlight" || sceneMood === "evening";
    const groundShadowMult = isDarkScene ? 1.65 : 1.0;

    const drawList: DrawEntry[] = [];
    const soleHex =
      soleTone === "tonal" ? outfit.shoes.hex : SOLE_TONE_HEX[soleTone];

    const pushButtons = (rect: StageRect) => {
      if (this.ensureAsset("jacket_buttons")) {
        drawList.push({
          key: "jacket_buttons",
          garment: "outer",
          rect,
          hex: "#FFFFFF",
          occlusion: 1.0,
          untinted: true,
        });
      }
    };

    const pushShoeSole = (rect: StageRect, cropU?: [number, number]) => {
      if (this.ensureAsset("shoes_sole")) {
        drawList.push({
          key: "shoes_sole",
          garment: "shoes",
          rect,
          hex: soleHex,
          occlusion: 1.0,
          isShoe: true,
          cropU,
        });
      }
    };

    if (viewMode === "solo") {
      const def = getTemplateDef(outfit[selectedGarment].templateId);
      let soloKey: StudioAssetKey | undefined = def?.solo;
      if (selectedGarment === "outer") {
        const outer = this.resolveOuterAssets(outfit);
        soloKey = outer.solo ?? outer.front;
      }
      if (!soloKey) {
        soloKey =
          def?.states.open?.front ?? def?.states.closed?.front ?? "tshirt_original";
      }
      if (!this.ensureAsset(soloKey)) {
        // Wait cleanly for the requested template texture rather than flashing a stale fallback
        this.lastDrawList = [];
        return;
      }

      const fit = this.computeSoloFitRect(soloKey);

      // Hug floor shadow tightly under bottom visible pixel; skip extra floating ovals on footwear
      if (selectedGarment !== "shoes") {
        this.drawGroundShadow(
          540,
          fit.bottomY + 12,
          fit.visibleWidth * 0.36,
          16,
          Math.min(0.42, 0.16 * groundShadowMult),
          zoom,
          pan
        );
      }

      drawList.push({
        key: soloKey,
        garment: selectedGarment,
        rect: fit.rect,
        hex: outfit[selectedGarment].hex,
        occlusion: 1.0,
        isShoe: selectedGarment === "shoes",
      });
      if (selectedGarment === "shoes") pushShoeSole(fit.rect);
      if (selectedGarment === "outer") pushButtons(fit.rect);

      this.lastDrawList = drawList;
      for (const entry of drawList) {
        this.drawLayer(entry, params, compareOriginal, envMode, zoom, pan, true);
      }
      return;
    }

    // FULL OUTFIT SANDWICH
    const { upper, lower } = OUTFIT_RECTS;
    const jacketOn = outfit.outer.enabled;
    const midAssets = this.resolveMidAssets(outfit);
    const hasLayerOver = jacketOn || Boolean(midAssets);
    const tucked = outfit.base.tucked;

    const outerAssets = this.resolveOuterAssets(outfit);
    const baseAsset = this.resolveBaseAsset(outfit, hasLayerOver);
    const bottomAssets = this.resolveBottomAssets(outfit);
    const shoesAsset = this.resolveShoesAsset(outfit);

    // 0. Footwear — split pair horizontally so left/right collars align dead-center under each pant/shorts leg
    const isShorts = bottomAssets.front === "shorts_front";
    const leftLegCenterX = isShorts ? 423.2 : 433.5;
    const rightLegCenterX = isShorts ? 655.9 : 647.5;
    const shoeW = 430;
    const shoeH = 573;
    const shoeY = 1352;
    const splitU = 0.528;
    const leftCollarU = 0.396;
    const rightCollarU = 0.66;

    const leftShoeRect: StageRect = {
      x: leftLegCenterX - leftCollarU * shoeW,
      y: shoeY,
      w: shoeW,
      h: shoeH,
    };
    const rightShoeRect: StageRect = {
      x: rightLegCenterX - rightCollarU * shoeW,
      y: shoeY,
      w: shoeW,
      h: shoeH,
    };

    // Per-shoe soft contact shadows directly under each sole
    this.drawGroundShadow(
      leftLegCenterX - 18,
      1768,
      78,
      16,
      Math.min(0.5, 0.24 * groundShadowMult),
      zoom,
      pan
    );
    this.drawGroundShadow(
      rightLegCenterX + 18,
      1768,
      78,
      16,
      Math.min(0.5, 0.24 * groundShadowMult),
      zoom,
      pan
    );

    drawList.push({
      key: shoesAsset,
      garment: "shoes",
      rect: leftShoeRect,
      hex: outfit.shoes.hex,
      occlusion: 1.0,
      isShoe: true,
      cropU: [0.0, splitU],
    });
    pushShoeSole(leftShoeRect, [0.0, splitU]);

    drawList.push({
      key: shoesAsset,
      garment: "shoes",
      rect: rightShoeRect,
      hex: outfit.shoes.hex,
      occlusion: 1.0,
      isShoe: true,
      cropU: [splitU, 1.0],
    });
    pushShoeSole(rightShoeRect, [splitU, 1.0]);

    // 1. Blazer / Jacket Back
    if (jacketOn && outerAssets.back && this.ensureAsset(outerAssets.back)) {
      drawList.push({
        key: outerAssets.back,
        garment: "outer",
        rect: upper,
        hex: outfit.outer.hex,
        occlusion: params.interiorOcclusion,
      });
    }

    // 2. Waistcoat / Crewneck Back
    if (midAssets?.back && this.ensureAsset(midAssets.back)) {
      drawList.push({
        key: midAssets.back,
        garment: "mid",
        rect: upper,
        hex: outfit.mid.hex,
        occlusion: Math.min(1.0, params.interiorOcclusion + 0.08),
      });
    }

    // 3. Pants Back
    if (bottomAssets.back && this.ensureAsset(bottomAssets.back)) {
      drawList.push({
        key: bottomAssets.back,
        garment: "bottom",
        rect: lower,
        hex: outfit.bottom.hex,
        occlusion: params.interiorOcclusion,
      });
    }

    const topShadowCaster = midAssets
      ? midAssets.front
      : jacketOn
      ? outerAssets.front
      : undefined;

    if (tucked) {
      drawList.push({
        key: baseAsset,
        garment: "base",
        rect: upper,
        hex: outfit.base.hex,
        occlusion: 1.0,
        shadowCasterKey: topShadowCaster,
        shadowCasterRect: topShadowCaster ? upper : undefined,
        shadowOffsetPx: [5, 4],
        shadowOpacity: params.castShadowOpacity,
        maskKey: bottomAssets.front,
        maskRect: lower,
        maskWaistY: PANTS_WAIST_STAGE_Y,
        waistShadowOpacity: params.castShadowOpacity * 0.9,
      });

      if (outfit.tie.enabled && this.ensureAsset("necktie")) {
        drawList.push({
          key: "necktie",
          garment: "tie",
          rect: upper,
          hex: outfit.tie.hex,
          occlusion: 1.0,
          maskKey: bottomAssets.front,
          maskRect: lower,
          maskWaistY: PANTS_WAIST_STAGE_Y,
          waistShadowOpacity: 0.16,
        });
      }

      drawList.push({
        key: bottomAssets.front,
        garment: "bottom",
        rect: lower,
        hex: outfit.bottom.hex,
        occlusion: 1.0,
      });

      if (outfit.belt.enabled && this.ensureAsset("belt_layer")) {
        drawList.push({
          key: "belt_layer",
          garment: "belt",
          rect: lower,
          hex: outfit.belt.hex,
          occlusion: 1.0,
        });
      }
    } else {
      drawList.push({
        key: bottomAssets.front,
        garment: "bottom",
        rect: lower,
        hex: outfit.bottom.hex,
        occlusion: 1.0,
        shadowCasterKey: baseAsset,
        shadowCasterRect: upper,
        shadowOffsetPx: [0, 12],
        shadowOpacity: params.castShadowOpacity * 0.8,
      });

      drawList.push({
        key: baseAsset,
        garment: "base",
        rect: upper,
        hex: outfit.base.hex,
        occlusion: 1.0,
        shadowCasterKey: topShadowCaster,
        shadowCasterRect: topShadowCaster ? upper : undefined,
        shadowOffsetPx: [5, 4],
        shadowOpacity: params.castShadowOpacity,
      });

      if (outfit.tie.enabled && this.ensureAsset("necktie")) {
        drawList.push({
          key: "necktie",
          garment: "tie",
          rect: upper,
          hex: outfit.tie.hex,
          occlusion: 1.0,
        });
      }
    }

    // 4. Waistcoat / Crewneck Front
    if (midAssets) {
      drawList.push({
        key: midAssets.front,
        garment: "mid",
        rect: upper,
        hex: outfit.mid.hex,
        occlusion: 1.0,
        shadowCasterKey: jacketOn ? outerAssets.front : undefined,
        shadowCasterRect: jacketOn ? upper : undefined,
        shadowOffsetPx: [5, 4],
        shadowOpacity: params.castShadowOpacity * 0.85,
      });
    }

    // 5. Blazer / Jacket Front (+ optional buttons mask)
    if (jacketOn) {
      drawList.push({
        key: outerAssets.front,
        garment: "outer",
        rect: upper,
        hex: outfit.outer.hex,
        occlusion: 1.0,
      });
      pushButtons(upper);
    }

    this.lastDrawList = drawList;
    for (const entry of drawList) {
      this.drawLayer(entry, params, compareOriginal, envMode, zoom, pan, false);
    }
  }

  public hitTest(
    normX: number,
    normY: number,
    zoom = 1,
    pan = { x: 0, y: 0 }
  ): GarmentKey | null {
    // Invert vertex shader zoom/pan transform to recover stage UV
    const stageX = (normX - 0.5 - pan.x) / zoom + 0.5;
    const stageY = (normY - 0.5 - pan.y) / zoom + 0.5;

    for (let i = this.lastDrawList.length - 1; i >= 0; i--) {
      const entry = this.lastDrawList[i];
      if (entry.untinted) continue;
      const layer = this.layers.get(entry.key);
      if (!layer) continue;

      const fitted = this.fitRect(entry.rect, entry.key);
      const u = (stageX - fitted.x / VIRTUAL_W) / (fitted.w / VIRTUAL_W);
      const v = (stageY - fitted.y / VIRTUAL_H) / (fitted.h / VIRTUAL_H);
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      if (entry.cropU && (u < entry.cropU[0] || u > entry.cropU[1])) continue;

      const hx = Math.min(layer.hitW - 1, Math.floor(u * layer.hitW));
      const hy = Math.min(layer.hitH - 1, Math.floor(v * layer.hitH));
      if (layer.hitData[hy * layer.hitW + hx] > 40) {
        return entry.garment;
      }
    }
    return null;
  }

  public dispose(): void {
    this.disposed = true;
    this.loadingUrls.clear();
    this.sampleCanvas = null;
    this.uniformCache.clear();
    const gl = this.gl;
    this.layers.forEach((l) => gl.deleteTexture(l.tex));
    this.layers.clear();
    gl.deleteProgram(this.fabricProg);
    gl.deleteProgram(this.shadowProg);
    gl.deleteVertexArray(this.vao);
  }
}
