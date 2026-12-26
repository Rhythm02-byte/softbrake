"use client";

import { CameraControls, ContactShadows, Environment, Lightformer, useCursor, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  Component,
  Suspense,
  use,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import {
  Box3,
  Color,
  Mesh,
  MathUtils,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Spherical,
  Vector3,
  type Material,
  type Object3D,
  type PerspectiveCamera,
} from "three";
import { distanceOut, fitCamera, FOV, WHOLE } from "@/lib/framing";
import { messagesFor, type Lang } from "@/lib/messages";
import { StillImage } from "./StillImage";
import { earlyModelFile } from "@/lib/model-file";
import { SPOT_NAMES, spotOf, type Spot } from "@/lib/vehicle-parts";
import { describeParts, type Part } from "@/lib/parts";
import type { Kind, Vehicle } from "@/lib/vehicles";
import { nearestTurn, wheelMeans } from "@/lib/wheel";

// Directions to look from. Every vehicle faces +x and its right side is +z.
// The distance is worked out from the picture's shape, so the vehicle is never cut off.
/** How far the rider can zoom out, as a multiple of the distance that just fits the vehicle. */
const MAX_ZOOM_OUT = 2.15;

/** One press of a turn button: eight presses go all the way round. */
const TURN_STEP = Math.PI / 4;
/** Turns the camera around the vehicle by an angle. */
type Turn = (angle: number) => void;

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
/** Room between the camera and the vehicle in a close-up, in metres. */
const CLEARANCE = 0.5;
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

/**
 * The first frame after a pause counts the whole pause as elapsed time, which would finish a turn
 * at once. So draw one frame first, then start. Returns a function that cancels it.
 */
function afterOneFrame(invalidate: () => void, start: () => void) {
  invalidate();
  let wait = requestAnimationFrame(() => {
    wait = requestAnimationFrame(start);
  });
  return () => cancelAnimationFrame(wait);
}

/** Bodywork: the vehicle's own colour under a layer of clear varnish. */
function paintOf(material: Material, paint: string) {
  return new MeshPhysicalMaterial({
    name: material.name,
    side: material.side,
    color: paint,
    metalness: 0.2,
    roughness: 0.42,
    clearcoat: 0.45,
    clearcoatRoughness: 0.12,
  });
}

/** Gives every mesh its own materials, so lighting up one part leaves the others alone. */
function copyWithOwnMaterials(scene: Object3D, paint: string) {
  const copy = scene.clone(true);
  copy.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.material =
      object.material.name === "paint" ? paintOf(object.material, paint) : object.material.clone();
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

/**
 * The corners of one part. Of a car's left and right one, only the side we look at. Seen from the
 * front or the back it moves across, so that the camera doesn't jump while the car turns.
 */
function outlineOf(vehicle: Object3D, part: Mark, kind: Kind, view: Vector3): Vector3[] {
  const object = vehicle.getObjectByName(part);
  if (!object) return [];
  vehicle.updateMatrixWorld(true);
  const { min, max } = new Box3().setFromObject(object);
  if (isPair(part, kind)) {
    const side = MathUtils.clamp((view.z / view.length()) * 3, -1, 1);
    const outer = max.z;
    min.z = outer * (side * 0.775 - 0.225);
    max.z = outer * (side * 0.775 + 0.225);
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
  turn,
  onDrawn,
  ...overlay
}: {
  vehicle: Vehicle;
  highlight: readonly Mark[];
  glow: Color;
  close: boolean;
  onSpot?: (spot: Spot) => void;
  turn: Ref<Turn>;
  /** The model is in the picture. */
  onDrawn: () => void;
} & Overlay) {
  const early = earlyModelFile(vehicle.model);
  const { scene } = useGLTF(early ? use(early) : vehicle.model, false, false);
  const { kind, paint } = vehicle;
  const bike = useMemo(() => copyWithOwnMaterials(scene, paint), [scene, paint]);
  // The first frame is drawn after this effect, and is on screen one frame later.
  useEffect(() => {
    let wait = requestAnimationFrame(() => {
      wait = requestAnimationFrame(onDrawn);
    });
    return () => cancelAnimationFrame(wait);
  }, [bike, onDrawn]);
  return (
    <>
      <Bike bike={bike} kind={kind} highlight={highlight} glow={glow} onSpot={onSpot} />
      <Camera bike={bike} kind={kind} highlight={highlight} close={close} lines={overlay.lines} turn={turn} />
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
  turn: turnRef,
}: {
  bike: Object3D;
  kind: Kind;
  highlight: readonly Mark[];
  /** Go up to the marked part instead of showing the whole vehicle. */
  close: boolean;
  lines: Overlay["lines"];
  turn: Ref<Turn>;
}) {
  const controls = useRef<CameraControls>(null);
  const shown = useRef<readonly Mark[] | null>(null);
  const points = useMemo(() => outline(bike), [bike]);
  const framed = useRef({ target: new Vector3(), distance: 1 });
  const invalidate = useThree((state) => state.invalidate);
  const fov = useThree((state) => (state.camera as PerspectiveCamera).fov);
  const aspect = useThree(({ size }) => size.width / size.height);
  const element = useThree(({ events, gl }) => (events.connected as HTMLElement | undefined) ?? gl.domElement);
  // Relative to the vehicle, so a bike and a car both stop at the same size in the picture.
  const maxDistance = useMemo(() => {
    const { position, target } = fitCamera(points, WHOLE, fov, aspect);
    return position.distanceTo(target) * MAX_ZOOM_OUT;
  }, [points, fov, aspect]);

  /** Where to stand to look from `direction`: at the whole vehicle, or close to the chosen part. */
  const frame = useCallback(
    (direction: Vector3) => {
      const part = close ? outlineOf(bike, highlight[0], kind, direction) : [];
      const near = part.length > 0;
      const { position, target } = fitCamera(near ? part : points, direction, fov, aspect);
      let distance = position.distanceTo(target);
      if (near) {
        const nearest = (maxDistance / MAX_ZOOM_OUT) * NEAREST;
        // Seen from the far side, the vehicle is in between: stay outside it.
        const outside = distanceOut(new Box3().setFromPoints(points), target, direction) + CLEARANCE;
        distance = Math.min(Math.max(distance * CLOSE_UP, nearest, outside), maxDistance);
      }
      return { target, distance };
    },
    [bike, points, kind, highlight, close, fov, aspect, maxDistance],
  );

  // While the rider turns it, move the camera so that the vehicle, or the chosen part, stays in the
  // picture. Their own zoom and shift are kept.
  const reframe = useCallback(
    (smooth: boolean) => {
      const camera = controls.current;
      if (!camera) return;
      const now = camera.getSpherical(new Spherical(), true);
      const { target, distance } = frame(new Vector3().setFromSpherical(now));
      const shifted = camera.getTarget(new Vector3(), true).sub(framed.current.target).add(target);
      void camera.moveTo(...shifted.toArray(), smooth);
      void camera.dollyTo((now.radius / framed.current.distance) * distance, smooth);
      framed.current = { target, distance };
    },
    [frame],
  );

  useEffect(() => {
    const { target, distance } = frame(viewFrom(highlight, kind));
    const position = viewFrom(highlight, kind).clone().setLength(distance).add(target);
    // Turn smoothly to a new part, but don't drift on load or when the window changes size.
    const isNew = shown.current !== highlight;
    const turn = isNew && shown.current !== null && !prefersReducedMotion();
    shown.current = highlight;
    const svg = lines.current;
    if (isNew) svg?.removeAttribute("data-drawn");

    let current = true;
    // The line draws once the camera has arrived, so it doesn't sweep across the page.
    const move = () => {
      const camera = controls.current;
      if (camera) {
        // The rider may have turned it several times round: take the short way back.
        const goal = Math.atan2(position.x - target.x, position.z - target.z);
        void camera.rotateTo(nearestTurn(camera.azimuthAngle, goal), camera.polarAngle);
      }
      framed.current = { target, distance };
      void camera
        ?.setLookAt(...position.toArray(), ...target.toArray(), turn)
        .then(() => {
          if (current) svg?.setAttribute("data-drawn", "");
        });
      invalidate();
    };
    const cancel = turn ? afterOneFrame(invalidate, move) : move();
    return () => {
      current = false;
      cancel?.();
    };
  }, [frame, kind, highlight, lines, invalidate]);

  useImperativeHandle(
    turnRef,
    () => (angle) => {
      const turnIt = (smooth: boolean) => {
        void controls.current?.rotate(angle, 0, smooth);
        reframe(smooth);
        invalidate();
      };
      if (prefersReducedMotion()) turnIt(false);
      else afterOneFrame(invalidate, () => turnIt(true));
    },
    [reframe, invalidate],
  );

  // Trackpads as in Blender: two fingers turn, a pinch zooms. The library would zoom for both, and
  // its pinch ignores maxDistance. "capture": before the library sees the event.
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      const camera = controls.current;
      const meaning = wheelMeans(event);
      if (!camera || meaning === "wheel") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (meaning === "pinch") {
        void camera.dollyTo(camera.distance * Math.exp(event.deltaY / 100));
      } else {
        const perPixel = (2 * Math.PI) / element.clientHeight; // as fast as dragging
        void camera.rotate(event.deltaX * perPixel, event.deltaY * perPixel);
        reframe(false);
      }
      invalidate();
    };
    // Safari on a Mac sends its own events for a pinch, with the scale since it began.
    let from = 0;
    const onPinch = (event: Event) => {
      const camera = controls.current;
      if (!camera || navigator.maxTouchPoints > 0) return; // touch screens: the library does it
      event.preventDefault();
      if (event.type === "gesturestart") from = camera.distance;
      else void camera.dollyTo(from / (event as Event & { scale: number }).scale);
      invalidate();
    };
    const options = { capture: true, passive: false };
    element.addEventListener("wheel", onWheel, options);
    element.addEventListener("gesturestart", onPinch, options);
    element.addEventListener("gesturechange", onPinch, options);
    return () => {
      element.removeEventListener("wheel", onWheel, options);
      element.removeEventListener("gesturestart", onPinch, options);
      element.removeEventListener("gesturechange", onPinch, options);
    };
  }, [element, reframe, invalidate]);

  return (
    <CameraControls
      ref={controls}
      smoothTime={0.18}
      minDistance={0.4}
      maxDistance={maxDistance}
      // From above down to the ground. Exactly above, "up" has no direction.
      minPolarAngle={0.01}
      maxPolarAngle={Math.PI / 2}
      onControl={() => reframe(true)}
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
      const point = anchor.clone();
      if (isPair(highlight[index], kind)) point.z = Math.abs(point.z) * (camera.position.z < 0 ? -1 : 1);
      const { x, y } = point.project(camera);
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

function TurnButton({ label, arrow, onClick }: { label: string; arrow: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-11 place-items-center hover:text-foreground"
    >
      <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2">
        <path d={arrow} />
      </svg>
    </button>
  );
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
  const turn = useRef<Turn>(null);
  const [drawn, setDrawn] = useState<string | null>(null);
  const onDrawn = useCallback(() => setDrawn(vehicle.id), [vehicle.id]);
  const beside = chosen ? undefined : sideLabel;
  const labels = useMemo(() => (beside ? [beside, caption] : [caption]), [beside]);
  const marked = useMemo<readonly Mark[]>(() => (chosen ? [chosen] : highlight), [chosen, highlight]);
  return (
    <figure className="relative flex w-full flex-col gap-2 lg:h-full">
      <div className="relative h-[40svh] min-h-60 w-full lg:h-auto lg:min-h-96 lg:flex-1">
        <div role="img" aria-label={t.picture} className="absolute inset-0">
          <PictureBoundary message={t.noPicture} model={vehicle.model}>
            {drawn !== vehicle.id && <StillImage vehicle={vehicle} />}
            {/* "demand": draw only when something changes, not 60 times a second. */}
            <Canvas
              frameloop="demand"
              className="!absolute inset-0"
              camera={{ position: WHOLE.toArray(), fov: FOV }}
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
                  turn={turn}
                  onDrawn={onDrawn}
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
        {/* Without dragging too: for keyboards, and for hands that can't drag. The lines of a report run
            down to a label below the picture, so then the buttons are at the top, out of their way. Behind them the picture fades out softly:
            a solid background would cut off the shadow. */}
        <div
          className={`absolute right-0 isolate z-20 flex items-center text-note text-quiet before:absolute before:inset-x-0 before:inset-y-2 before:-z-10 before:bg-background before:blur-md ${
            chosen || highlight.length === 0 ? "bottom-0" : beside ? "top-0 lg:top-auto lg:bottom-0" : "top-0"
          }`}
        >
          <TurnButton label={t.turnLeft} arrow="M20 12H4m6-6-6 6 6 6" onClick={() => turn.current?.(TURN_STEP)} />
          {marked.length === 0 && <span className="px-2">{t.dragToTurn}</span>}
          <TurnButton label={t.turnRight} arrow="M4 12h16m-6-6 6 6-6 6" onClick={() => turn.current?.(-TURN_STEP)} />
        </div>
      </div>
      <figcaption
        aria-live="polite"
        className={`min-h-8 pb-5 text-center font-display text-2xl font-semibold ${chosen ? "text-accent" : "text-alert"} ${beside ? "lg:hidden" : ""}`}
      >
        {chosen && (
          <span ref={caption}>
            {/* 44px high to tap; the negative margin keeps the text where it was. */}
            <a
              href="#parts"
              className="-my-2 inline-flex min-h-11 items-center underline decoration-1 underline-offset-4 lg:no-underline"
            >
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
