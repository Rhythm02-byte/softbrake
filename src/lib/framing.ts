// Where the camera has to stand so that the whole bike fits in the picture.
import { Vector3, type Box3 } from "three";

const UP = new Vector3(0, 1, 0);
/** Share of the picture the bike may fill. The rest is room for its shadow. */
const FILL = 0.84;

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
    .addScaledVector(right, (toRight - toLeft) / 2)
    .addScaledVector(up, (toTop - toBottom) / 2)
    .addScaledVector(forward, back);
  return { position, target: position.clone().addScaledVector(forward, depth - back) };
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
