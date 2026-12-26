type Wheel = Pick<WheelEvent, "deltaX" | "deltaY" | "deltaMode" | "ctrlKey"> & { wheelDeltaY?: number };

/**
 * What a scroll over the 3D picture means, as in Blender: two fingers on a trackpad turn the
 * vehicle, a pinch or a mouse wheel zooms. Browsers send all three as the same event:
 * a pinch comes with ctrlKey, and a trackpad's old `wheelDeltaY` is exactly -3 times `deltaY`.
 */
export function wheelMeans({ deltaX, deltaY, deltaMode, ctrlKey, wheelDeltaY }: Wheel): "turn" | "pinch" | "wheel" {
  if (ctrlKey) return "pinch";
  if (deltaMode !== 0) return "wheel";
  if (deltaX !== 0) return "turn";
  return wheelDeltaY === undefined || wheelDeltaY === -3 * deltaY ? "turn" : "wheel";
}

/** The same direction as `angle`, but at most half a turn from `target`: the short way round. */
export function nearestTurn(angle: number, target: number): number {
  const round = 2 * Math.PI;
  return angle - round * Math.round((angle - target) / round);
}
