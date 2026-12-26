import { Box3, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { distanceOut, fitCamera } from "./framing";

// Roughly the bike: 2 m long, 1.2 m high, 0.8 m wide.
const corners = [-1, 1].flatMap((x) =>
  [0, 1.2].flatMap((y) => [-0.4, 0.4].map((z) => new Vector3(x, y, z))),
);

describe("fitCamera", () => {
  const directions = [new Vector3(2, 1, 2.6), new Vector3(-2, 1, 1), new Vector3(0.3, 0.3, -4)];
  const aspects = [0.6, 1, 1.8];

  it.each(directions.flatMap((d) => aspects.map((a) => [d, a] as const)))(
    "keeps every corner in the picture, close to an edge (%o, aspect %d)",
    (direction, aspect) => {
      const { position, target } = fitCamera(corners, direction, 32, aspect);
      const camera = new PerspectiveCamera(32, aspect, 0.1, 100);
      camera.position.copy(position);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      const reach = corners
        .map((corner) => corner.clone().project(camera))
        .flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]);
      expect(Math.max(...reach)).toBeCloseTo(0.84, 5);
    },
  );
});

describe("distanceOut", () => {
  const car = new Box3(new Vector3(-2, 0, -0.9), new Vector3(2, 1.5, 0.9));
  const wheel = new Vector3(1.3, 0.3, 0.8);

  it("is short on the wheel's own side and goes through the car on the other", () => {
    expect(distanceOut(car, wheel, new Vector3(0, 0, 5))).toBeCloseTo(0.1);
    expect(distanceOut(car, wheel, new Vector3(0, 0, -5))).toBeCloseTo(1.7);
    expect(distanceOut(car, wheel, new Vector3(0, 1, -1))).toBeCloseTo(1.2 * Math.SQRT2);
  });
});

it.each([0.6, 1, 1.8, 3])("leaves the same room left and right, above and below (aspect %d)", (aspect) => {
  const { position, target } = fitCamera(corners, new Vector3(2.2, 0.88, 2.75), 32, aspect);
  const camera = new PerspectiveCamera(32, aspect);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const seen = corners.map((corner) => corner.clone().project(camera));
  for (const axis of ["x", "y"] as const) {
    const values = seen.map((point) => point[axis]);
    expect(Math.max(...values) + Math.min(...values)).toBeCloseTo(0, 3);
  }
});
