import { preload } from "react-dom";
import { RiderScreen } from "@/components/RiderScreen";

export default function Home() {
  // Fetch the bike alongside the 3D code instead of after it.
  preload("/models/bike.glb", { as: "fetch", crossOrigin: "anonymous" });
  return <RiderScreen />;
}
