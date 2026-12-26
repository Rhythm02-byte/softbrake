"use client";

import { CameraControls, ContactShadows, Environment, Lightformer, useCursor, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Box3,
  Color,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Object3D,
  type PerspectiveCamera,
} from "three";
import { fitCamera } from "@/lib/framing";
import { messagesFor, type Lang } from "@/lib/messages";
import { SPOT_NAMES, spotOf, type Spot } from "@/lib/vehicle-parts";
import { describeParts, type Part } from "@/lib/parts";
import type { Kind, Vehicle } from "@/lib/vehicles";

// Directions to look from. Every vehicle faces +x and its right side is +z.
// The distance is worked out from the picture's shape, so the vehicle is never cut off.
const WHOLE = new Vector3(2.2, 0.88, 2.75);
/** How far the rider can zoom out, as a multiple of the distance that just fits the vehicle. */
const MAX_ZOOM_OUT = 2.15;

/** An object of the model that can be marked: a part a report is about, or one the rider looks up. */
type Mark = Part | Spot;

// The camera moves by itself, because the rider should not have to touch the screen.
const BIKE_VIEWS: Record<Mark, Vector3> = {
  tyre_front: new Vector3(1.6, 0.45, 1.9),
  tyre_rear: new Vector3(-1.6, 0.45, -1.9),
  brake_front: new Vector3(1.05, 0.25, 1.6),
  brake_rear: new Vector3(-0.7, 0.35, -1.9),
  sensor_unit: new Vector3(-0.4, 0.25, 1.8),
  telematics_unit: new Vector3(-1.3, 0.75, 1.1),
  dashboard: new Vector3(-1.2, 0.9, 0.8),
  phone_mount: new Vector3(-1.1, 0.8, 0.9),
  headlight: new Vector3(2.2, 0.5, 1.3),
  axle_front: new Vector3(1.05, 0.25, 1.6),
  axle_rear: new Vector3(-0.7, 0.35, -1.9),
  chain: new Vector3(-0.4, 0.3, -2),
  oil_filter: new Vector3(1.2, 0.2, 1.5),
};
const CAR_VIEWS: Partial<Record<Mark, Vector3>> = {
  tyre_front: new Vector3(1.6, 0.45, 1.9),
  tyre_rear: new Vector3(-1.6, 0.45, -1.9),
  brake_front: new Vector3(0.7, 0.3, 2),
  brake_rear: new Vector3(-0.7, 0.3, -2),
  sensor_unit: new Vector3(2.2, 0.6, 1.2),
  telematics_unit: new Vector3(-1.3, 1.1, 1.4),
  dashboard: new Vector3(2.2, 1.5, 0.6),
  phone_mount: new Vector3(2.2, 1.5, 0.8),
  headlight: new Vector3(2.4, 0.5, 1.5),
  oil_filter: new Vector3(2.4, 0.9, 1.2),
};
/** How much of the vehicle stays around a part the rider looks up: 1 would fill the picture with it. */
const CLOSE_UP = 2.6;
/** Small parts such as an axle: never nearer than this share of the distance that fits the vehicle. */
const NEAREST = 0.42;
// What hides a part. It is taken off while the part is highlighted. Not every bike has all of them.
const COVERS: Record<Kind, Partial<Record<Mark, string[]>>> = {
  car: {
    brake_front: ["rims_front"],
    brake_rear: ["rims_rear"],
    dashboard: ["windows"],
    phone_mount: ["windows"],
  },
  bike: { oil_filter: ["fairing", "headers", "skid_plate"] },
};
// What goes see-through instead, because without it nothing would be left to recognise.
const FADED: Partial<Record<Mark, string[]>> = { oil_filter: ["body", "windows"] };
const FADED_OPACITY = 0.14;
// Two parts at once (both tyres, both brakes): the left side, because the exhaust hides the
// rear brake on the right.
const SEVERAL_PARTS = new Vector3(0.3, 0.35, -4.3);

function viewFrom(parts: readonly Mark[], kind: Kind): Vector3 {
  if (parts.length === 0) return WHOLE;
  if (parts.length > 1) return SEVERAL_PARTS;
  return (kind === "car" && CAR_VIEWS[parts[0]]) || BIKE_VIEWS[parts[0]];
}

const PULSE_MS = 250 * 2 * Math.PI * 3; // three beats, then a steady glow
const ALERT = new Color("#c4281b"); // Alert in DESIGN.md: the part a report is about
const CHOSEN = new Color("#12a594"); // Accent, lighter so that it shows on black parts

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

/** A part with several materials is a group of meshes, so its name can be on the parent. */
function clickedSpot(object: Object3D | null): Spot | null {
  for (let o = object; o; o = o.parent) {
    const spot = spotOf(o.name);
    if (spot) return spot;
  }
  return null;
}

/** The corners of every object's box: a close fit around the bike, and quick to check. */
function outline(bike: Object3D): Vector3[] {
  const points: Vector3[] = [];
  bike.updateMatrixWorld(true);
  bike.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const { min, max } = new Box3().setFromObject(object);
    for (const x of [min.x, max.x])
      for (const y of [min.y, max.y])
        for (const z of [min.z, max.z]) points.push(new Vector3(x, y, z));
  });
  return points;
}

const isPair = (part: Mark, kind: Kind) => kind === "car" && /^(tyre|brake|headlight)/.test(part);

/** The corners of one part. Of a car's left and right one, only the side we look at. */
function outlineOf(vehicle: Object3D, part: Mark, kind: Kind, view: Vector3): Vector3[] {
  const object = vehicle.getObjectByName(part);
  if (!object) return [];
  vehicle.updateMatrixWorld(true);
  const { min, max } = new Box3().setFromObject(object);
  if (isPair(part, kind)) {
    if (view.z > 0) min.z = max.z * 0.55;
    else max.z = min.z * 0.55;
  }
  return [min.x, max.x].flatMap((x) =>
    [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z))),
  );
}

type Overlay = {
  /** Two groups, a pale edge and the red line, each with one path per highlighted part. It is what the path coordinates are relative to. */
  lines: RefObject<SVGSVGElement | null>;
  labels: readonly RefObject<HTMLElement | null>[];
};

function Scene({
  vehicle,
  highlight,
  glow,
  close,
  onSpot,
  ...overlay
}: { vehicle: Vehicle; highlight: readonly Mark[]; glow: Color; close: boolean; onSpot?: (spot: Spot) => void } & Overlay) {
  const { scene } = useGLTF(vehicle.model, false, false);
  const { kind } = vehicle;
  const bike = useMemo(() => copyWithOwnMaterials(scene), [scene]);
  return (
    <>
      <Bike bike={bike} kind={kind} highlight={highlight} glow={glow} onSpot={onSpot} />
      <Camera bike={bike} kind={kind} highlight={highlight} close={close} lines={overlay.lines} />
      <Lines bike={bike} kind={kind} highlight={highlight} {...overlay} />
    </>
  );
}

function Bike({
  bike,
  kind,
  highlight,
  glow,
  onSpot,
}: {
  bike: Object3D;
  kind: Kind;
  highlight: readonly Mark[];
  glow: Color;
  onSpot?: (spot: Spot) => void;
}) {
  const [over, setOver] = useState(false);
  useCursor(over);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const changed: { material: MeshStandardMaterial; color: Color }[] = [];
    const covers: Object3D[] = [];
    const faded: { material: MeshStandardMaterial; opacity: number; transparent: boolean; depthWrite: boolean }[] = [];
    for (const part of highlight) {
      for (const name of (kind === "car" && FADED[part]) || []) {
        bike.getObjectByName(name)?.traverse((object) => {
          if (!(object instanceof Mesh && object.material instanceof MeshStandardMaterial)) return;
          const material = object.material;
          const { opacity, transparent, depthWrite } = material;
          faded.push({ material, opacity, transparent, depthWrite });
          Object.assign(material, { opacity: FADED_OPACITY, transparent: true, depthWrite: false });
          material.needsUpdate = true;
        });
      }
      for (const name of COVERS[kind][part] ?? []) {
        const cover = bike.getObjectByName(name);
        if (!cover) continue;
        cover.visible = false;
        covers.push(cover);
      }
      bike.getObjectByName(part)?.traverse((object) => {
        if (object instanceof Mesh && object.material instanceof MeshStandardMaterial) {
          const material = object.material;
          changed.push({ material, color: material.color.clone() });
          material.color.lerp(glow, 0.6);
          material.emissive.copy(glow);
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
      for (const cover of covers) cover.visible = true;
      for (const { material, ...before } of faded) {
        Object.assign(material, before);
        material.needsUpdate = true;
      }
      for (const { material, color } of changed) {
        material.color.copy(color);
        material.emissive.set(0);
      }
      invalidate();
    };
  }, [bike, kind, highlight, glow, invalidate]);

  if (!onSpot) return <primitive object={bike} />;
  // The buttons under the picture do the same, for keyboards and screen readers.
  return (
    <primitive
      object={bike}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation(); // only the part in front, not those behind it
        const spot = clickedSpot(event.object);
        if (spot && event.delta < 6) onSpot(spot); // more than that was turning the bike
      }}
      onPointerMove={(event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        setOver(clickedSpot(event.object) !== null);
      }}
      onPointerOut={() => setOver(false)}
    />
  );
}

function Camera({
  bike,
  kind,
  highlight,
  close,
  lines,
}: {
  bike: Object3D;
  kind: Kind;
  highlight: readonly Mark[];
  /** Go up to the marked part instead of showing the whole vehicle. */
  close: boolean;
  lines: Overlay["lines"];
}) {
  const controls = useRef<CameraControls>(null);
  const shown = useRef<readonly Mark[] | null>(null);
  const points = useMemo(() => outline(bike), [bike]);
  const invalidate = useThree((state) => state.invalidate);
  const fov = useThree((state) => (state.camera as PerspectiveCamera).fov);
  const aspect = useThree(({ size }) => size.width / size.height);
  // Relative to the vehicle, so a bike and a car both stop at the same size in the picture.
  const maxDistance = useMemo(() => {
    const { position, target } = fitCamera(points, WHOLE, fov, aspect);
    return position.distanceTo(target) * MAX_ZOOM_OUT;
  }, [points, fov, aspect]);

  useEffect(() => {
    const view = viewFrom(highlight, kind);
    const part = close ? outlineOf(bike, highlight[0], kind, view) : [];
    const near = part.length > 0;
    const { position, target } = fitCamera(near ? part : points, view, fov, aspect);
    if (near) {
      const back = position.distanceTo(target) * CLOSE_UP;
      const nearest = (maxDistance / MAX_ZOOM_OUT) * NEAREST;
      position.sub(target).setLength(Math.min(Math.max(back, nearest), maxDistance)).add(target);
    }
    // Turn smoothly to a new part, but don't drift on load or when the window changes size.
    const isNew = shown.current !== highlight;
    const turn = isNew && shown.current !== null && !prefersReducedMotion();
    shown.current = highlight;
    const svg = lines.current;
    if (isNew) svg?.removeAttribute("data-drawn");

    let current = true;
    // The line draws once the camera has arrived, so it doesn't sweep across the page.
    const move = () => {
      void controls.current
        ?.setLookAt(...position.toArray(), ...target.toArray(), turn)
        .then(() => {
          if (current) svg?.setAttribute("data-drawn", "");
        });
      invalidate();
    };
    // The first frame after a pause counts the whole pause as elapsed time, which would finish
    // the turn at once. So draw one frame first, then start turning.
    let wait = 0;
    if (turn) {
      invalidate();
      wait = requestAnimationFrame(() => {
        wait = requestAnimationFrame(move);
      });
    } else {
      move();
    }
    return () => {
      current = false;
      cancelAnimationFrame(wait);
    };
  }, [bike, points, kind, highlight, close, fov, aspect, maxDistance, lines, invalidate]);

  return (
    <CameraControls
      ref={controls}
      smoothTime={0.18}
      minDistance={0.4}
      maxDistance={maxDistance}
      maxPolarAngle={Math.PI / 2}
    />
  );
}

/** Where the line starts. A tyre's middle is the brake, so tyres are marked where they touch the road. */
function anchorOf(bike: Object3D, part: Mark, kind: Kind, view: Vector3): Vector3 {
  const object = bike.getObjectByName(part);
  if (!object) return new Vector3();
  const box = new Box3().setFromObject(object);
  const anchor = box.getCenter(new Vector3());
  if (part === "tyre_front" || part === "tyre_rear") anchor.y = box.min.y + 0.05;
  // On a car these are a left and a right one, with nothing in the middle: take the side we see.
  if (isPair(part, kind)) {
    anchor.z = view.z > 0 ? box.max.z : box.min.z;
  }
  return anchor;
}

const LABEL_GAP = 10;

/** Straight down from the part, then across to the label. Nothing across if the label is below. */
function pathTo(label: DOMRect, x: number, y: number): string {
  if (x > label.left - LABEL_GAP && x < label.right + LABEL_GAP) {
    return `M${x} ${y}V${label.top - LABEL_GAP / 2}`;
  }
  const side = x <= label.left ? label.left - LABEL_GAP : label.right + LABEL_GAP;
  return `M${x} ${y}V${label.top + label.height / 2}H${side}`;
}

/** Keeps the lines attached to the parts whenever the picture is drawn. */
function Lines({
  bike,
  kind,
  highlight,
  lines,
  labels,
}: { bike: Object3D; kind: Kind; highlight: readonly Mark[] } & Overlay) {
  const invalidate = useThree((state) => state.invalidate);
  const anchors = useMemo(
    () => highlight.map((part) => anchorOf(bike, part, kind, viewFrom(highlight, kind))),
    [bike, kind, highlight],
  );

  // The label can move without the picture changing, for example with the language.
  useEffect(() => {
    const observer = new ResizeObserver(() => invalidate());
    for (const label of labels) if (label.current) observer.observe(label.current);
    return () => observer.disconnect();
  }, [labels, highlight, invalidate]);

  useFrame(({ camera, gl }) => {
    const svg = lines.current;
    // On wide screens the label is beside the bike, on narrow ones below it. The other is hidden.
    const label = labels.map((ref) => ref.current?.getBoundingClientRect()).find((r) => r?.width);
    if (!svg || !label) return;
    const origin = svg.getBoundingClientRect();
    const picture = gl.domElement.getBoundingClientRect();
    const box = new DOMRect(
      label.x - origin.x,
      label.y - origin.y,
      label.width,
      label.height,
    );
    anchors.forEach((anchor, index) => {
      const { x, y } = anchor.clone().project(camera);
      const path = pathTo(
        box,
        picture.x - origin.x + ((x + 1) / 2) * picture.width,
        picture.y - origin.y + ((1 - y) / 2) * picture.height,
      );
      for (const group of svg.children) group.children[index]?.setAttribute("d", path);
    });
  });
  return null;
}

/** Without WebGL, or if the model fails to load, the text below the picture still works. */
class PictureBoundary extends Component<
  { children: ReactNode; message: string; model: string },
  { failed: string | null }
> {
  state = { failed: null };
  componentDidCatch() {
    this.setState({ failed: this.props.model });
  }
  render() {
    // Choosing another vehicle tries again.
    if (this.state.failed === this.props.model) {
      return <p className="p-6 text-center">{this.props.message}</p>;
    }
    return this.props.children;
  }
}

/**
 * The 3D vehicle. `highlight` lists the affected parts; pass a stable array, not a new one per render.
 * `sideLabel` is an element beside the picture that names the part on wide screens. Without it, the
 * name is always below the picture.
 */
export function BikeViewer({
  vehicle,
  highlight,
  chosen = null,
  spec,
  onSpot,
  lang,
  sideLabel,
}: {
  vehicle: Vehicle;
  highlight: readonly Part[];
  /** The part the rider looks up. It is marked instead of the affected ones, in teal. */
  chosen?: Spot | null;
  /** The one thing to know about the chosen part, shown under its name. */
  spec?: string;
  /** The rider clicked a part. Turns clicking on. */
  onSpot?: (spot: Spot) => void;
  lang: Lang;
  sideLabel?: RefObject<HTMLElement | null>;
}) {
  const t = messagesFor(lang, vehicle.kind);
  const lines = useRef<SVGSVGElement>(null);
  const caption = useRef<HTMLSpanElement>(null);
  const beside = chosen ? undefined : sideLabel;
  const labels = useMemo(() => (beside ? [beside, caption] : [caption]), [beside]);
  const marked = useMemo<readonly Mark[]>(() => (chosen ? [chosen] : highlight), [chosen, highlight]);
  return (
    <figure className="relative flex w-full flex-col gap-2 lg:h-full">
      <div
        role="img"
        aria-label={t.picture}
        className="relative h-[40svh] min-h-60 w-full lg:h-auto lg:min-h-120 lg:flex-1"
      >
        <PictureBoundary message={t.noPicture} model={vehicle.model}>
          {/* "demand": draw only when something changes, not 60 times a second. */}
          <Canvas
            frameloop="demand"
            className="!absolute inset-0"
            camera={{ position: WHOLE.toArray(), fov: 32 }}
            dpr={[1, 2]}
          >
            {/* The key starts each vehicle with its own camera and shadow. */}
            <Suspense key={vehicle.id} fallback={null}>
              <Scene
                vehicle={vehicle}
                highlight={marked}
                glow={chosen ? CHOSEN : ALERT}
                close={chosen !== null}
                onSpot={onSpot}
                lines={lines}
                labels={labels}
              />
              <ContactShadows
                frames={1}
                position={[0, 0, 0]}
                scale={vehicle.kind === "car" ? 8 : 4}
                far={1}
                blur={2.2}
                opacity={0.45}
                color="#16211f"
              />
              {/* Built from shapes, so nothing is downloaded from another server. */}
              <Environment resolution={128}>
                <color attach="background" args={["#8b9698"]} />
                <Lightformer intensity={3} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
                <Lightformer intensity={2} position={[4, 2, 4]} target={[0, 0, 0]} scale={[4, 3, 1]} />
                <Lightformer intensity={2} position={[-4, 2, -4]} target={[0, 0, 0]} scale={[4, 3, 1]} />
              </Environment>
            </Suspense>
          </Canvas>
        </PictureBoundary>
      </div>
      <figcaption
        aria-live="polite"
        className={`min-h-8 pb-5 text-center font-display text-2xl font-semibold ${chosen ? "text-accent" : "text-alert"} ${beside ? "lg:hidden" : ""}`}
      >
        {chosen && (
          <span ref={caption}>
            <a href="#parts" className="underline decoration-1 underline-offset-4 lg:no-underline">
              {SPOT_NAMES[chosen][lang]}
            </a>
          </span>
        )}
        {chosen && spec && <span className="block text-action leading-snug text-foreground">{spec}</span>}
        {!chosen && highlight.length > 0 && (
          <span ref={caption}>{`${t.affected}: ${describeParts(highlight, lang, vehicle.kind)}`}</span>
        )}
      </figcaption>
      <svg
        ref={lines}
        aria-hidden
        className="part-lines pointer-events-none absolute inset-0 z-10 size-full overflow-visible"
      >
        <g className="stroke-background" strokeWidth={6}>
          {marked.map((part) => (
            <path key={part} pathLength={1} />
          ))}
        </g>
        <g className={chosen ? "stroke-accent" : "stroke-alert"} strokeWidth={2}>
          {marked.map((part) => (
            <path key={part} pathLength={1} />
          ))}
        </g>
      </svg>
    </figure>
  );
}
