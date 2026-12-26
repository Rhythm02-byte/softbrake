// Renders public/stills/, the images shown while a 3D model loads. Run it after a change to a model,
// a paint colour, the light or the first view:
//   npm run stills          (all vehicles; add ids for only some: npm run stills -- gs golf)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { Box3, PerspectiveCamera, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FILL, FOV, WHOLE, fitCamera } from "../src/lib/framing.ts";
import { VEHICLES } from "../src/lib/vehicles.ts";
import { ROOT, TRIAGE_URL, cleanups, run, startApp } from "./test-app.mjs";

// CSS pixels, drawn at twice that. The shape is between a phone's picture and a wide screen's: the
// camera stands a little further away in narrow pictures, which changes the perspective slightly.
const WIDTH = 672;
const HEIGHT = 560;
const FOLDER = join(ROOT, "public/stills");

/**
 * How much of the picture to keep, so that the vehicle fills the same share of its width and height.
 * An image cut like this and scaled to "contain" has the vehicle in the same size as the 3D picture.
 */
async function cut(model) {
  const file = readFileSync(join(ROOT, "public", model));
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, "");
  scene.updateMatrixWorld(true);
  const points = [];
  scene.traverse((object) => {
    if (!object.isMesh) return;
    const { min, max } = new Box3().setFromObject(object);
    for (const x of [min.x, max.x])
      for (const y of [min.y, max.y])
        for (const z of [min.z, max.z]) points.push(new Vector3(x, y, z));
  });
  const { position, target } = fitCamera(points, WHOLE, FOV, WIDTH / HEIGHT);
  const camera = new PerspectiveCamera(FOV, WIDTH / HEIGHT);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const seen = points.map((point) => point.project(camera));
  const width = Math.round((WIDTH * Math.max(...seen.map(({ x }) => Math.abs(x)))) / FILL);
  const height = Math.round((HEIGHT * Math.max(...seen.map(({ y }) => Math.abs(y)))) / FILL);
  return { x: (WIDTH - width) / 2, y: (HEIGHT - height) / 2, width, height };
}

async function main() {
  const only = process.argv.slice(2);
  const vehicles = VEHICLES.filter(({ id }) => only.length === 0 || only.includes(id));
  const app = await startApp(TRIAGE_URL);
  const args = process.platform === "darwin" ? ["--use-angle=metal"] : [];
  const browser = await chromium.launch({ channel: "chrome", args });
  cleanups.unshift(() => browser.close());
  mkdirSync(FOLDER, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });

  for (const { id, kind, model, name } of vehicles) {
    const clip = await cut(model);
    await page.goto(`${app}/bike`);
    await page.locator("canvas").waitFor();
    await page.getByRole("button", { name: kind === "car" ? "Car" : "Motorcycle", exact: true }).click();
    await page.getByRole("combobox").selectOption(name);
    // Only the 3D picture, in the right shape, on nothing.
    await page.addStyleTag({
      content: `*, body { visibility: hidden; background: none !important; }
        [role=img] { position: fixed !important; inset: 0 auto auto 0 !important; width: ${WIDTH}px; height: ${HEIGHT}px; }
        canvas { visibility: visible; } .still { display: none; }`,
    });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500); // the shadow and the light are drawn after the model
    const png = await page.screenshot({ omitBackground: true, clip });
    const webp = await page.evaluate(async (data) => {
      const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [picture.width, picture.height];
      canvas.getContext("2d").drawImage(picture, 0, 0);
      return canvas.toDataURL("image/webp", 0.8).split(",")[1];
    }, png.toString("base64"));
    const file = Buffer.from(webp, "base64");
    writeFileSync(join(FOLDER, `${id}.webp`), file);
    console.log(`${id}: ${clip.width * 2} x ${clip.height * 2}, ${Math.round(file.length / 1024)} KB`);
  }
}

await run(main);
