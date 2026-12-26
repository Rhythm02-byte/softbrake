import Image from "next/image";
import type { Vehicle } from "@/lib/vehicles";

/**
 * The vehicle as the 3D picture first shows it, until the model is loaded. The image is cut so that
 * "contain" gives the vehicle the same size and place as the 3D camera, on every screen shape.
 * Made by scripts/render_stills.mjs.
 */
export function StillImage({ vehicle }: { vehicle: Vehicle }) {
  return (
    <Image
      src={`/stills/${vehicle.id}.webp`}
      alt="" // the picture around it already has a name
      fill
      unoptimized // already small, and in the right format
      loading="eager"
      draggable={false}
      className="still pointer-events-none object-contain"
    />
  );
}
