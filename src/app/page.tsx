import { preload } from "react-dom";
import { RiderScreen } from "@/components/RiderScreen";
import { DEFAULT_VEHICLE } from "@/lib/vehicles";

export default function Home() {
  // Fetch the model alongside the 3D code instead of after it.
  preload(DEFAULT_VEHICLE.model, { as: "fetch", crossOrigin: "anonymous" });
  return <RiderScreen />;
}
