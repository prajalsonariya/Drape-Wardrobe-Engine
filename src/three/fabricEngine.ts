import * as THREE from "three";
import {
  FabricId,
  FabricPreset,
  GarmentSlot,
  MaterialRegistryEntry,
  SlotState,
} from "@/types/studio";

export const FABRIC_PRESETS: Record<FabricId, FabricPreset> = {
  "heavy-cotton": {
    id: "heavy-cotton",
    label: "Heavy Cotton",
    roughness: 0.88,
    sheen: 0.35,
    sheenRoughness: 0.72,
    weaveScale: 10,
    bumpScale: 0.012,
    metalness: 0.0,
  },
  "brushed-suede": {
    id: "brushed-suede",
    label: "Brushed Suede",
    roughness: 0.94,
    sheen: 0.92,
    sheenRoughness: 0.55,
    weaveScale: 14,
    bumpScale: 0.018,
    metalness: 0.0,
  },
  "crisp-linen": {
    id: "crisp-linen",
    label: "Crisp Linen",
    roughness: 0.84,
    sheen: 0.42,
    sheenRoughness: 0.65,
    weaveScale: 16,
    bumpScale: 0.022,
    metalness: 0.0,
  },
  "wool-twill": {
    id: "wool-twill",
    label: "Wool Twill",
    roughness: 0.9,
    sheen: 0.62,
    sheenRoughness: 0.62,
    weaveScale: 12,
    bumpScale: 0.015,
    metalness: 0.0,
  },
  corduroy: {
    id: "corduroy",
    label: "Corduroy",
    roughness: 0.96,
    sheen: 0.88,
    sheenRoughness: 0.48,
    weaveScale: 18,
    bumpScale: 0.032,
    metalness: 0.0,
  },
  "full-grain-leather": {
    id: "full-grain-leather",
    label: "Full-Grain Leather",
    roughness: 0.38,
    sheen: 0.18,
    sheenRoughness: 0.35,
    weaveScale: 8,
    bumpScale: 0.01,
    metalness: 0.04,
  },
};

export const FABRIC_LIST: FabricPreset[] = Object.values(FABRIC_PRESETS);

const HARDWARE_KEYWORDS = [
  "botton",
  "button",
  "zip",
  "zipper",
  "buckle",
  "metal",
  "sole",
  "rubber",
  "lace",
  "thread",
  "stitch",
  "rivet",
  "eyelet",
  "snap",
  "hardware",
  "aglet",
];

export function guessIsCloth(materialName: string): boolean {
  const lower = materialName.toLowerCase();
  return !HARDWARE_KEYWORDS.some((kw) => lower.includes(kw));
}

export function guessSlotFromName(name: string): GarmentSlot {
  const lower = name.toLowerCase();
  if (
    lower.includes("coat") ||
    lower.includes("jacket") ||
    lower.includes("blazer") ||
    lower.includes("outer") ||
    lower.includes("overshirt") ||
    lower.includes("hoodie")
  ) {
    return "outer";
  }
  if (
    lower.includes("pant") ||
    lower.includes("trouser") ||
    lower.includes("jean") ||
    lower.includes("chino") ||
    lower.includes("short") ||
    lower.includes("bottom")
  ) {
    return "bottom";
  }
  if (
    lower.includes("boot") ||
    lower.includes("shoe") ||
    lower.includes("sneaker") ||
    lower.includes("footwear") ||
    lower.includes("sole") ||
    lower.includes("loafer")
  ) {
    return "footwear";
  }
  if (lower.includes("belt") || lower.includes("buckle")) {
    return "belt";
  }
  return "base";
}

// Cache procedural tileable bump textures per fabric
const bumpTextureCache = new Map<FabricId, THREE.CanvasTexture>();

export function getFabricBumpTexture(fabricId: FabricId): THREE.CanvasTexture {
  const cached = bumpTextureCache.get(fabricId);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let v = 128;
        if (fabricId === "corduroy") {
          // Vertical raised wales
          const wale = Math.sin((x / size) * Math.PI * 2 * 16);
          const grain = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
          v = 128 + wale * 70 + grain * 14;
        } else if (fabricId === "wool-twill") {
          // Diagonal twill weave
          const diag = Math.sin(((x + y) / size) * Math.PI * 2 * 24);
          const grain = (Math.sin(x * 31.17 + y * 17.31) * 19583.2) % 1;
          v = 128 + diag * 42 + grain * 18;
        } else if (fabricId === "crisp-linen") {
          // Crosshatch slub weave
          const warp = Math.sin((x / size) * Math.PI * 2 * 32);
          const weft = Math.sin((y / size) * Math.PI * 2 * 28);
          const slub = Math.sin(x * 0.37) * Math.cos(y * 0.23) * 20;
          v = 128 + (warp + weft) * 24 + slub;
        } else if (fabricId === "brushed-suede") {
          // Fine velvety isotropic nap
          const n1 = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const n2 = Math.sin(x * 39.346 + y * 11.135) * 23421.631;
          v = 128 + ((n1 - Math.floor(n1)) - 0.5) * 65 + ((n2 - Math.floor(n2)) - 0.5) * 35;
        } else if (fabricId === "full-grain-leather") {
          // Soft pebbled organic cell grain
          const p =
            Math.sin(x * 0.21) * Math.cos(y * 0.21) +
            Math.sin((x + y) * 0.17) * 0.6 +
            Math.cos((x - y) * 0.27) * 0.5;
          v = 128 + p * 26;
        } else {
          // Heavy Cotton jersey knit micro-loops
          const loop =
            Math.sin((x / size) * Math.PI * 2 * 32) * 0.5 +
            Math.sin((y / size) * Math.PI * 2 * 48) * 0.5;
          v = 128 + loop * 26;
        }

        const clamped = Math.max(0, Math.min(255, Math.round(v)));
        const idx = (y * size + x) * 4;
        data[idx] = clamped;
        data[idx + 1] = clamped;
        data[idx + 2] = clamped;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  bumpTextureCache.set(fabricId, texture);
  return texture;
}

// Cache grayscale luminance maps derived from original diffuse maps so tinting preserves folds/creases sharply
const grayscaleMapCache = new WeakMap<THREE.Texture, THREE.CanvasTexture | null>();

function getGrayscaleFoldMap(origMap: THREE.Texture | null | undefined): THREE.CanvasTexture | null {
  if (!origMap) return null;
  if (grayscaleMapCache.has(origMap)) {
    return grayscaleMapCache.get(origMap) ?? null;
  }

  const image = origMap.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!image) return null;

  try {
    const w = (image as HTMLImageElement).width || 0;
    const h = (image as HTMLImageElement).height || 0;
    if (w === 0 || h === 0) return null;

    // Cap to 512px for mobile GPU efficiency
    const scale = Math.min(1, 512 / Math.max(w, h));
    const cw = Math.max(64, Math.round(w * scale));
    const ch = Math.max(64, Math.round(h * scale));

    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(image as CanvasImageSource, 0, 0, cw, ch);
    const imgData = ctx.getImageData(0, 0, cw, ch);
    const d = imgData.data;

    // Compute mean luminance so we normalize around bright-gray (keeps color true instead of darkening)
    let sum = 0;
    const pxCount = cw * ch;
    for (let i = 0; i < d.length; i += 4) {
      sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    }
    const meanLum = Math.max(30, sum / pxCount);
    const gain = 212 / meanLum;

    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // Preserve fold contrast gently around bright neutral gray
      const normalized = Math.max(70, Math.min(255, Math.round(lum * gain)));
      d[i] = normalized;
      d[i + 1] = normalized;
      d[i + 2] = normalized;
    }
    ctx.putImageData(imgData, 0, 0);

    const grayTex = new THREE.CanvasTexture(canvas);
    grayTex.wrapS = origMap.wrapS;
    grayTex.wrapT = origMap.wrapT;
    grayTex.flipY = origMap.flipY;
    grayTex.colorSpace = THREE.SRGBColorSpace;
    grayTex.needsUpdate = true;

    grayscaleMapCache.set(origMap, grayTex);
    return grayTex;
  } catch {
    grayscaleMapCache.set(origMap, null);
    return null;
  }
}

export interface PreparedMeshEntry {
  mesh: THREE.Mesh;
  materialName: string;
  originalMaterial: THREE.Material;
  physicalMaterial: THREE.MeshPhysicalMaterial;
  grayscaleMap: THREE.CanvasTexture | null;
  originalBaseColor: THREE.Color;
  basePosition: THREE.Vector3;
}

export interface PreparedGarment {
  root: THREE.Object3D;
  entries: PreparedMeshEntry[];
  discoveredMaterials: MaterialRegistryEntry[];
}

/**
 * Normalizes any loaded GLB/GLTF scene to canonical height 1.85m, centered on X/Z, grounded at Y=0.
 * Prepares MeshPhysicalMaterial instances while keeping original materials intact for hardware slots.
 */
export function prepareGarmentScene(scene: THREE.Object3D): PreparedGarment {
  const clone = scene.clone(true);
  clone.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.y, size.x * 0.8, size.z, 0.001);
  const targetHeight = 1.85;
  const scaleFactor = targetHeight / maxDim;

  clone.scale.setScalar(scaleFactor);
  clone.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(clone);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  clone.position.x -= scaledCenter.x;
  clone.position.z -= scaledCenter.z;
  clone.position.y -= scaledBox.min.y;
  clone.updateMatrixWorld(true);

  const entries: PreparedMeshEntry[] = [];
  const seenMatNames = new Map<string, MaterialRegistryEntry>();

  clone.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const origMat = Array.isArray(obj.material)
      ? obj.material[0]
      : obj.material;
    if (!origMat) return;

    const matName = origMat.name || obj.name || "Material";
    if (!seenMatNames.has(matName)) {
      seenMatNames.set(matName, {
        name: matName,
        slot: guessSlotFromName(`${matName} ${obj.name}`),
        isCloth: guessIsCloth(matName),
      });
    }

    const std = origMat as THREE.MeshStandardMaterial;
    const grayscaleMap = getGrayscaleFoldMap(std.map);
    const physicalMaterial = new THREE.MeshPhysicalMaterial({
      name: matName,
      color: std.color ? std.color.clone() : new THREE.Color("#cccccc"),
      map: grayscaleMap ?? null,
      normalMap: std.normalMap ?? null,
      normalScale: std.normalScale ? std.normalScale.clone() : new THREE.Vector2(1, 1),
      aoMap: std.aoMap ?? null,
      aoMapIntensity: std.aoMapIntensity ?? 1,
      roughnessMap: std.roughnessMap ?? null,
      roughness: 0.88,
      metalness: 0,
      sheen: 0.35,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color("#ffffff"),
      side: THREE.DoubleSide,
    });

    entries.push({
      mesh: obj,
      materialName: matName,
      originalMaterial: origMat,
      physicalMaterial,
      grayscaleMap,
      originalBaseColor: std.color ? std.color.clone() : new THREE.Color("#cccccc"),
      basePosition: obj.position.clone(),
    });
  });

  return {
    root: clone,
    entries,
    discoveredMaterials: Array.from(seenMatNames.values()),
  };
}

/**
 * Applies Photoshop-grade 16.7M color + fabric finish to a MeshPhysicalMaterial.
 * Automatically lifts sheenColor on dark fabrics so espresso/obsidian/charcoal/navy
 * display grazing rim light and fold depth rather than turning flat black.
 */
export function applyFabricToMaterial(
  entry: PreparedMeshEntry,
  slotState: SlotState
): void {
  const mat = entry.physicalMaterial;
  const targetColor = new THREE.Color(slotState.colorHex);
  const preset = FABRIC_PRESETS[slotState.fabricId];

  mat.color.copy(targetColor);
  mat.roughness = slotState.roughness;
  mat.metalness = preset.metalness;

  // Perceptual luminance of the target color (0..1)
  const lum =
    0.299 * targetColor.r + 0.587 * targetColor.g + 0.114 * targetColor.b;

  // Dark fabric sheen lift for crisp grazing light depth
  if (lum < 0.28) {
    const liftAmount = Math.min(0.68, (0.3 - lum) * 1.65);
    const sheenCol = targetColor.clone().lerp(new THREE.Color("#f4f4f6"), liftAmount);
    mat.sheenColor.copy(sheenCol);
    mat.sheen = Math.max(slotState.sheen, 0.48);
  } else {
    const sheenCol = targetColor.clone().lerp(new THREE.Color("#ffffff"), 0.28);
    mat.sheenColor.copy(sheenCol);
    mat.sheen = slotState.sheen;
  }

  mat.sheenRoughness = slotState.sheenRoughness;

  // Apply procedural micro-weave bump map scaled cleanly
  const bump = getFabricBumpTexture(slotState.fabricId);
  const repeatVal = Math.max(1, slotState.weaveScale);
  bump.repeat.set(repeatVal, repeatVal);
  mat.bumpMap = bump;
  mat.bumpScale = preset.bumpScale;

  mat.needsUpdate = true;
}
