"use client";

import { CameraControls, ContactShadows, Environment, Lightformer, useGLTF } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { Color, Mesh, MeshStandardMaterial, type Object3D } from "three";
import { MESSAGES, type Lang } from "@/lib/messages";
import { describeParts, type Part } from "@/lib/parts";

type View = { position: [number, number, number]; target: [number, number, number] };

// The bike faces +x. Its right side (exhaust) is +z.
const WHOLE_BIKE: View = { position: [2.33, 1.4, 2.65], target: [0.13, 0.52, -0.1] };

// The camera moves by itself, because the rider should not have to touch the screen.
const VIEWS: Record<Part, View> = {
  tyre_front: { position: [2.2, 0.9, 1.9], target: [0.6, 0.45, 0] },
  tyre_rear: { position: [-2.2, 0.9, -1.9], target: [-0.6, 0.45, 0] },
  brake_front: { position: [1.7, 0.7, 1.6], target: [0.65, 0.45, 0] },
  brake_rear: { position: [-1.3, 0.8, -1.9], target: [-0.6, 0.45, 0] },
  sensor_unit: { position: [-0.5, 0.9, 1.8], target: [-0.1, 0.65, 0] },
  telematics_unit: { position: [-1.9, 1.6, 1.1], target: [-0.6, 0.85, 0] },
  dashboard: { position: [-0.8, 1.9, 0.35], target: [0.4, 1.0, 0] },
  phone_mount: { position: [-0.7, 1.8, 0.6], target: [0.4, 1.0, 0.08] },
};
// Two parts at once (both tyres, both brakes) need a view of the whole bike. This is the
// left side, because the exhaust hides the rear brake on the right.
const SEVERAL_PARTS: View = { position: [0.3, 0.9, -4.3], target: [0, 0.55, 0] };

function viewFor(parts: readonly Part[]): View {
  if (parts.length === 0) return WHOLE_BIKE;
  return parts.length === 1 ? VIEWS[parts[0]] : SEVERAL_PARTS;
}

const PULSE_MS = 250 * 2 * Math.PI * 3; // three beats, then a steady glow
const GLOW = new Color("#c4281b") // Alert in DESIGN.md;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Gives every mesh its own materials, so lighting up one part leaves the others alone. */
function copyWithOwnMaterials(scene: Object3D) {
  const copy = scene.clone(true);
  copy.traverse((object) => {
    if (object instanceof Mesh) object.material = object.material.clone();
  });
  return copy;
}

function Bike({ highlight }: { highlight: readonly Part[] }) {
  const { scene } = useGLTF("/models/bike.glb", false, false);
  const bike = useMemo(() => copyWithOwnMaterials(scene), [scene]);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const changed: { material: MeshStandardMaterial; color: Color }[] = [];
    for (const part of highlight) {
      bike.getObjectByName(part)?.traverse((object) => {
        if (object instanceof Mesh && object.material instanceof MeshStandardMaterial) {
          const material = object.material;
          changed.push({ material, color: material.color.clone() });
          material.color.lerp(GLOW, 0.6);
          material.emissive.copy(GLOW);
          material.emissiveIntensity = 0.6;
        }
      });
    }

    let frame = 0;
    const start = performance.now();
    const pulse = (time: number) => {
      const elapsed = Math.max(0, time - start);
      const intensity = 0.55 + 0.35 * Math.sin(Math.min(elapsed, PULSE_MS) / 250);
      for (const { material } of changed) material.emissiveIntensity = intensity;
      invalidate();
      if (elapsed < PULSE_MS) frame = requestAnimationFrame(pulse);
    };
    if (changed.length > 0 && !prefersReducedMotion()) frame = requestAnimationFrame(pulse);
    invalidate();

    return () => {
      cancelAnimationFrame(frame);
      for (const { material, color } of changed) {
        material.color.copy(color);
        material.emissive.set(0);
      }
      invalidate();
    };
  }, [bike, highlight, invalidate]);

  return <primitive object={bike} />;
}

// The views are framed for a picture at least this wide (width / height).
const FRAMED_ASPECT = 1.15;

function Camera({ highlight }: { highlight: readonly Part[] }) {
  const controls = useRef<CameraControls>(null);
  const shown = useRef(highlight);
  const invalidate = useThree((state) => state.invalidate);
  const aspect = useThree(({ size }) => size.width / size.height);
  useEffect(() => {
    const { position, target } = viewFor(highlight);
    // In a narrower picture, step back so the sides aren't cut off.
    const back = Math.max(1, FRAMED_ASPECT / aspect);
    const [x, y, z] = position.map((value, i) => target[i] + (value - target[i]) * back);
    // Turn smoothly to a new part, but don't drift on load or when the window changes size.
    const turn = shown.current !== highlight && !prefersReducedMotion();
    shown.current = highlight;
    controls.current?.setLookAt(x, y, z, ...target, turn);
    invalidate();
  }, [highlight, aspect, invalidate]);
  return (
    <CameraControls ref={controls} minDistance={1.2} maxDistance={6} maxPolarAngle={Math.PI / 2} />
  );
}

/** Without WebGL, or if the model fails to load, the text below the picture still works. */
class PictureBoundary extends Component<
  { children: ReactNode; message: string },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return <p className="p-6 text-center">{this.props.message}</p>;
    }
    return this.props.children;
  }
}

/** The 3D bike. `highlight` lists the affected parts; pass a stable array, not a new one per render. */
export function BikeViewer({ highlight, lang }: { highlight: readonly Part[]; lang: Lang }) {
  const t = MESSAGES[lang];
  return (
    <figure className="flex w-full flex-col gap-2 lg:h-full">
      <div
        role="img"
        aria-label={t.bikePicture}
        className="relative h-[40svh] min-h-60 w-full lg:h-auto lg:min-h-120 lg:flex-1"
      >
        <PictureBoundary message={t.noPicture}>
          {/* "demand": draw only when something changes, not 60 times a second. */}
          <Canvas frameloop="demand" className="!absolute inset-0" camera={{ position: WHOLE_BIKE.position, fov: 32 }} dpr={[1, 2]}>
            <Suspense fallback={null}>
              <Bike highlight={highlight} />
              <ContactShadows frames={1} position={[0, 0, 0]} scale={4} far={1} blur={2.2} opacity={0.45} color="#16211f" />
              {/* Built from shapes, so nothing is downloaded from another server. */}
              <Environment resolution={128}>
                <color attach="background" args={["#8b9698"]} />
                <Lightformer intensity={3} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
                <Lightformer intensity={2} position={[4, 2, 4]} target={[0, 0, 0]} scale={[4, 3, 1]} />
                <Lightformer intensity={2} position={[-4, 2, -4]} target={[0, 0, 0]} scale={[4, 3, 1]} />
              </Environment>
            </Suspense>
            <Camera highlight={highlight} />
          </Canvas>
        </PictureBoundary>
      </div>
      <figcaption aria-live="polite" className="min-h-8 pb-5 text-center font-display text-2xl font-semibold text-alert">
        {highlight.length > 0 && `${t.affected}: ${describeParts(highlight, lang)}`}
      </figcaption>
    </figure>
  );
}
