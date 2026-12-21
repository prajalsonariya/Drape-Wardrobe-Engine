"use client";

import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  CameraPresetId,
  ClosetItem,
  LightingPresetId,
  SlotState,
} from "@/types/studio";
import { useWardrobeStore } from "@/store/useWardrobeStore";
import {
  applyFabricToMaterial,
  FABRIC_PRESETS,
  prepareGarmentScene,
} from "@/three/fabricEngine";

const TOUR_ORDER: CameraPresetId[] = ["upper", "full", "back", "detail"];

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getPresetPose(
  preset: CameraPresetId,
  center: THREE.Vector3,
  radius: number
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  switch (preset) {
    case "upper":
      return {
        target: new THREE.Vector3(center.x, center.y + radius * 0.22, center.z),
        pos: new THREE.Vector3(
          center.x,
          center.y + radius * 0.26,
          center.z + radius * 1.95
        ),
      };
    case "back":
      return {
        target: center.clone(),
        pos: new THREE.Vector3(
          center.x,
          center.y + radius * 0.08,
          center.z - radius * 2.55
        ),
      };
    case "detail":
      return {
        target: new THREE.Vector3(center.x + radius * 0.04, center.y + radius * 0.16, center.z),
        pos: new THREE.Vector3(
          center.x + radius * 0.34,
          center.y + radius * 0.22,
          center.z + radius * 1.15
        ),
      };
    case "full":
    default:
      return {
        target: center.clone(),
        pos: new THREE.Vector3(
          center.x,
          center.y + radius * 0.1,
          center.z + radius * 2.75
        ),
      };
  }
}

function StudioLights({ preset }: { preset: LightingPresetId }) {
  const cfg = useMemo(() => {
    switch (preset) {
      case "daylight":
        return {
          hemiInt: 0.85,
          keyPos: [2.8, 4.4, 3.6] as [number, number, number],
          keyInt: 1.9,
          keyColor: "#F9FBFF",
          fillColor: "#D6E2F0",
          rimInt: 1.1,
        };
      case "cafe":
        return {
          hemiInt: 0.62,
          keyPos: [2.6, 3.8, 3.2] as [number, number, number],
          keyInt: 1.75,
          keyColor: "#FDEBD3",
          fillColor: "#D7C9BA",
          rimInt: 1.0,
        };
      case "rim":
        return {
          hemiInt: 0.38,
          keyPos: [2.2, 4.0, 2.6] as [number, number, number],
          keyInt: 1.2,
          keyColor: "#F2F4F8",
          fillColor: "#AAB2C0",
          rimInt: 2.3,
        };
      case "neutral":
      default:
        return {
          hemiInt: 0.68,
          keyPos: [-2.6, 3.8, 3.4] as [number, number, number],
          keyInt: 1.75,
          keyColor: "#FFF8EE",
          fillColor: "#DCE4EE",
          rimInt: 1.25,
        };
    }
  }, [preset]);

  return (
    <>
      <hemisphereLight args={["#F5F3EE", "#2B2926", cfg.hemiInt]} />
      <directionalLight
        position={cfg.keyPos}
        intensity={cfg.keyInt}
        color={cfg.keyColor}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[3.2, 2.2, 2.0]} intensity={0.62} color={cfg.fillColor} />
      <directionalLight position={[0, 2.8, -3.2]} intensity={cfg.rimInt} color="#FFFFFF" />

      {/* Declarative softbox environment — zero external CDN presets */}
      <Environment resolution={256} frames={1}>
        {/* Warm-neutral softbox key (upper-left front) */}
        <Lightformer
          form="rect"
          intensity={1.65}
          position={[-3.5, 3.2, 3.0]}
          rotation={[0.3, 0.7, 0]}
          scale={[4.5, 4.5, 1]}
          color="#FFF7EC"
        />
        {/* Cool subtle fill (right) */}
        <Lightformer
          form="rect"
          intensity={0.95}
          position={[4.0, 1.8, 1.6]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[4.5, 3.8, 1]}
          color="#DCE6F2"
        />
        {/* Crisp rear rim panel */}
        <Lightformer
          form="rect"
          intensity={1.55}
          position={[0, 2.6, -4.0]}
          rotation={[0, 0, 0]}
          scale={[5.5, 3.2, 1]}
          color="#FFFFFF"
        />
        {/* Soft overhead bounce */}
        <Lightformer
          form="rect"
          intensity={0.7}
          position={[0, 5.2, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[7, 7, 1]}
          color="#F5F3EF"
        />
      </Environment>
    </>
  );
}

function AutoFramedModel({
  item,
  materialKey,
  exploded,
  onFramed,
}: {
  item: ClosetItem;
  materialKey: string;
  exploded: boolean;
  onFramed: (center: THREE.Vector3, radius: number) => void;
}) {
  const { scene } = useGLTF(item.modelUrl!);
  const { invalidate } = useThree();

  const materialRegistry = useWardrobeStore((s) => s.materialRegistry);
  const registerModelMaterials = useWardrobeStore((s) => s.registerModelMaterials);

  const prepared = useMemo(() => prepareGarmentScene(scene), [scene]);
  const explodeProgress = useRef(0);

  // Measure bounding box once for consistent framing with generous padding
  useEffect(() => {
    const box = new THREE.Box3().setFromObject(prepared.root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const radius = Math.max(size.x, size.y, size.z, 0.5) * 0.58;
    onFramed(center, radius);
    registerModelMaterials(materialKey, prepared.discoveredMaterials);
  }, [prepared, materialKey, registerModelMaterials, onFramed]);

  // Apply color, fabric finish, and cloth vs hardware tagging
  useEffect(() => {
    const preset = FABRIC_PRESETS[item.fabricId];
    const slotState: SlotState = {
      colorHex: item.colorHex,
      fabricId: item.fabricId,
      roughness: item.materialOverrides?.roughness ?? preset.roughness,
      sheen: item.materialOverrides?.sheen ?? preset.sheen,
      sheenRoughness: item.materialOverrides?.sheenRoughness ?? preset.sheenRoughness,
      weaveScale: item.materialOverrides?.weaveScale ?? preset.weaveScale,
      visible: true,
      locked: false,
    };

    const registry = materialRegistry[materialKey] ?? prepared.discoveredMaterials;
    const regMap = new Map(registry.map((r) => [r.name, r]));

    for (const entry of prepared.entries) {
      const reg = regMap.get(entry.materialName);
      const isCloth = reg ? reg.isCloth : true;
      if (isCloth) {
        applyFabricToMaterial(entry, slotState);
        entry.mesh.material = entry.physicalMaterial;
      } else {
        entry.mesh.material = entry.originalMaterial;
      }
    }
    invalidate();
  }, [item, materialKey, materialRegistry, prepared, invalidate]);

  // Smooth exploded inspection offset
  useFrame((_, delta) => {
    const target = exploded ? 1 : 0;
    const diff = target - explodeProgress.current;
    if (Math.abs(diff) < 0.002) {
      explodeProgress.current = target;
      return;
    }
    explodeProgress.current = THREE.MathUtils.lerp(
      explodeProgress.current,
      target,
      Math.min(1, delta * 5.2)
    );
    const eased = easeInOutCubic(explodeProgress.current);
    prepared.entries.forEach((entry, idx) => {
      const spread = (idx - (prepared.entries.length - 1) / 2) * 0.14;
      const worldScale = new THREE.Vector3();
      entry.mesh.parent?.getWorldScale(worldScale);
      entry.mesh.position.set(
        entry.basePosition.x,
        entry.basePosition.y,
        entry.basePosition.z + (spread * eased) / Math.max(0.0001, worldScale.z)
      );
    });
    invalidate();
  });

  useEffect(() => {
    invalidate();
  }, [exploded, invalidate]);

  return <primitive object={prepared.root} />;
}

function CameraRig({
  preset,
  requestId,
  autoTour,
  onCancelTour,
  center,
  radius,
  controlsRef,
}: {
  preset: CameraPresetId;
  requestId: number;
  autoTour: boolean;
  onCancelTour: () => void;
  center: THREE.Vector3;
  radius: number;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera, invalidate } = useThree();
  const animRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    startR: number;
    endR: number;
    startAz: number;
    endAz: number;
    startY: number;
    endY: number;
    startT: THREE.Vector3;
    endT: THREE.Vector3;
  }>({
    active: false,
    elapsed: 0,
    duration: 0.9,
    startR: 2.5,
    endR: 2.5,
    startAz: 0,
    endAz: 0,
    startY: 1,
    endY: 1,
    startT: new THREE.Vector3(),
    endT: new THREE.Vector3(),
  });
  const tourIdx = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const glideTo = useCallback(
    (targetPreset: CameraPresetId, duration = 0.9) => {
      const pose = getPresetPose(targetPreset, center, radius);
      const curT = controlsRef.current?.target.clone() ?? center.clone();
      const sOff = camera.position.clone().sub(curT);
      const eOff = pose.pos.clone().sub(pose.target);

      const sAz = Math.atan2(sOff.x, sOff.z);
      let eAz = Math.atan2(eOff.x, eOff.z);
      let dAz = eAz - sAz;
      while (dAz > Math.PI) dAz -= Math.PI * 2;
      while (dAz < -Math.PI) dAz += Math.PI * 2;
      eAz = sAz + dAz;

      animRef.current = {
        active: true,
        elapsed: 0,
        duration,
        startR: Math.hypot(sOff.x, sOff.z),
        endR: Math.hypot(eOff.x, eOff.z),
        startAz: sAz,
        endAz: eAz,
        startY: camera.position.y,
        endY: pose.pos.y,
        startT: curT,
        endT: pose.target,
      };
      invalidate();
    },
    [camera, center, radius, controlsRef, invalidate]
  );

  // Snap gently when model framing completes or preset changes
  useEffect(() => {
    glideTo(autoTour ? TOUR_ORDER[0] : preset, requestId === 0 ? 0.01 : 0.95);
    if (autoTour) tourIdx.current = 0;
  }, [preset, requestId, autoTour, glideTo]);

  useEffect(() => {
    if (!autoTour && timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [autoTour]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const onStart = () => {
      animRef.current.active = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (autoTour) onCancelTour();
    };
    const onChange = () => invalidate();
    controls.addEventListener("start", onStart);
    controls.addEventListener("change", onChange);
    return () => {
      controls.removeEventListener("start", onStart);
      controls.removeEventListener("change", onChange);
    };
  }, [controlsRef, autoTour, onCancelTour, invalidate]);

  useFrame((_, delta) => {
    const a = animRef.current;
    if (!a.active) return;
    a.elapsed += Math.min(delta, 0.05);
    const t = easeInOutCubic(Math.min(1, a.elapsed / a.duration));
    const curT = a.startT.clone().lerp(a.endT, t);
    const r = THREE.MathUtils.lerp(a.startR, a.endR, t);
    const az = THREE.MathUtils.lerp(a.startAz, a.endAz, t);
    const y = THREE.MathUtils.lerp(a.startY, a.endY, t);

    camera.position.set(
      curT.x + Math.sin(az) * r,
      y,
      curT.z + Math.cos(az) * r
    );
    if (controlsRef.current) {
      controlsRef.current.target.copy(curT);
      controlsRef.current.update();
    }
    if (a.elapsed >= a.duration) {
      a.active = false;
      if (autoTour) {
        timerRef.current = setTimeout(() => {
          tourIdx.current = (tourIdx.current + 1) % TOUR_ORDER.length;
          glideTo(TOUR_ORDER[tourIdx.current], 1.15);
        }, 1400);
      }
    } else {
      invalidate();
    }
  });

  return null;
}

class ViewerErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center text-[11px] font-bold uppercase tracking-widest text-[#8c8c8c]">
          3D UNAVAILABLE
        </div>
      );
    }
    return this.props.children;
  }
}

export interface ItemViewer3DProps {
  item: ClosetItem;
  materialKey: string;
  cameraPreset: CameraPresetId;
  cameraRequestId: number;
  lightingPreset: LightingPresetId;
  exploded: boolean;
  autoTour: boolean;
  onCancelTour: () => void;
}

export const ItemViewer3D: React.FC<ItemViewer3DProps> = ({
  item,
  materialKey,
  cameraPreset,
  cameraRequestId,
  lightingPreset,
  exploded,
  autoTour,
  onCancelTour,
}) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const frameRef = useRef<{ center: THREE.Vector3; radius: number }>({
    center: new THREE.Vector3(0, 0.92, 0),
    radius: 0.92,
  });
  const [frameVersion, setFrameVersion] = React.useState(0);

  const handleFramed = useCallback((center: THREE.Vector3, radius: number) => {
    frameRef.current = { center, radius };
    setFrameVersion((v) => v + 1);
  }, []);

  if (!item.modelUrl) return null;

  return (
    <div
      className="relative w-full h-full rounded-2xl overflow-hidden border border-white/[0.08] touch-none"
      style={{
        background:
          "radial-gradient(circle at 50% 38%, #2B2926 0%, #1F1E1C 100%)",
      }}
    >
      <ViewerErrorBoundary>
        <Canvas
          frameloop="demand"
          dpr={[1, 2]}
          shadows
          camera={{ position: [0, 1.0, 2.55], fov: 35, near: 0.05, far: 30 }}
          gl={{
            antialias: true,
            alpha: true,
            toneMapping: THREE.NeutralToneMapping,
            toneMappingExposure: 1.0,
          }}
        >
          <StudioLights preset={lightingPreset} />
          <Suspense fallback={null}>
            <AutoFramedModel
              key={item.modelUrl}
              item={item}
              materialKey={materialKey}
              exploded={exploded}
              onFramed={handleFramed}
            />
          </Suspense>
          <ContactShadows
            frames={1}
            position={[0, 0, 0]}
            opacity={0.45}
            scale={3.6}
            blur={2.4}
            far={2.2}
          />
          <OrbitControls
            ref={controlsRef}
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            minDistance={0.55}
            maxDistance={4.8}
            maxPolarAngle={Math.PI * 0.56}
          />
          <CameraRig
            key={frameVersion}
            preset={cameraPreset}
            requestId={cameraRequestId}
            autoTour={autoTour}
            onCancelTour={onCancelTour}
            center={frameRef.current.center}
            radius={frameRef.current.radius}
            controlsRef={controlsRef}
          />
        </Canvas>
      </ViewerErrorBoundary>
    </div>
  );
};
