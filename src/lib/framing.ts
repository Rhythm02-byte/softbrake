// Where the camera has to stand so that the whole bike fits in the picture.
import { Vector3, type Box3 } from "three";

const UP = new Vector3(0, 1, 0);
/** Where the camera looks from when a vehicle appears. The still images use the same view. */
export const WHOLE = new Vector3(2.2, 0.88, 2.75);
/** The camera's vertical angle in degrees. */
export const FOV = 32;
/** Share of the picture the bike may fill. The rest is room for its shadow. */
export const FILL = 0.84;

/**
 * The closest camera position that shows every point, looking from `direction`.
 * `fov` is the vertical angle in degrees, `aspect` the picture's width / height.
 */
export function fitCamera(
  points: readonly Vector3[],
  direction: Vector3,
  fov: number,
  aspect: number,
): { position: Vector3; target: Vector3 } {
  const forward = direction.clone().normalize().negate();
  const right = new Vector3().crossVectors(forward, UP).normalize();
  const up = new Vector3().crossVectors(right, forward);
  const tanY = Math.tan((fov * Math.PI) / 360) * FILL;
  const tanX = tanY * aspect;

  // How far the points reach towards each edge, allowing for perspective.
  let [toRight, toLeft, toTop, toBottom] = [-Infinity, -Infinity, -Infinity, -Infinity];
  let depth = 0;
  for (const point of points) {
    const x = point.dot(right);
    const y = point.dot(up);
    const z = point.dot(forward);
    toRight = Math.max(toRight, x - z * tanX);
    toLeft = Math.max(toLeft, -x - z * tanX);
    toTop = Math.max(toTop, y - z * tanY);
    toBottom = Math.max(toBottom, -y - z * tanY);
    depth += z / points.length;
  }

  const back = Math.min(-(toRight + toLeft) / (2 * tanX), -(toTop + toBottom) / (2 * tanY));
  const position = new Vector3()
    .addScaledVector(right, middle(points, right, forward, back, (toRight - toLeft) / 2))
    .addScaledVector(up, middle(points, up, forward, back, (toTop - toBottom) / 2))
    .addScaledVector(forward, back);
  return { position, target: position.clone().addScaledVector(forward, depth - back) };
}

/**
 * Where the camera has to stand along `axis` so that there is as much room on one side of the bike
 * as on the other. In the direction that decides the distance, `start` is already right.
 */
function middle(points: readonly Vector3[], axis: Vector3, forward: Vector3, back: number, start: number) {
  let at = start;
  for (let i = 0; i < 6; i++) {
    let [low, high, lowDepth, highDepth] = [Infinity, -Infinity, 1, 1];
    for (const point of points) {
      const depth = point.dot(forward) - back;
      const seen = (point.dot(axis) - at) / depth;
      if (seen < low) [low, lowDepth] = [seen, depth];
      if (seen > high) [high, highDepth] = [seen, depth];
    }
    at += (low + high) / (1 / lowDepth + 1 / highDepth); // exact, unless other points become the outer ones
  }
  return at;
}

/** How far it is from `from`, inside the box, to the box's surface along `direction`. */
export function distanceOut(box: Box3, from: Vector3, direction: Vector3): number {
  const { x, y, z } = direction.clone().normalize();
  const along = (step: number, min: number, max: number, at: number) =>
    step === 0 ? Infinity : ((step > 0 ? max : min) - at) / step;
  return Math.max(
    0,
    Math.min(
      along(x, box.min.x, box.max.x, from.x),
      along(y, box.min.y, box.max.y, from.y),
      along(z, box.min.z, box.max.z, from.z),
    ),
  );
}
