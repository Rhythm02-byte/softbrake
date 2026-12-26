// Records docs/demo.mp4, a short tour of the features in the real app.
//   npm run demo:video  (needs the triage service, Google Chrome and ffmpeg)
// The app runs at real speed and the real model sorts the report. Only the captions above the
// picture and the pointer (a headless browser shows none) are added here.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { ROOT, TRIAGE_URL, cleanups, run, startApp, triageModel } from "./test-app.mjs";

const SIZE = { width: 1440, height: 900 };
const CAPTION_HEIGHT = 72;
const EARLIER = "The map keeps sending me down a road that is closed.";
const PROBLEM = "The brake pedal feels soft and goes down too far.";
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const now = () => Date.now() / 1000;

/** Runs in the page: a dot that follows the mouse and grows while a button is pressed. */
function showPointer() {
  const dot = document.createElement("div");
  dot.style.cssText =
    "position:fixed;left:-40px;top:-40px;width:22px;height:22px;margin:-11px;border-radius:50%;" +
    "background:#1a1f1d66;border:2px solid #fff;box-shadow:0 0 0 1px #1a1f1d;z-index:9999;" +
    "pointer-events:none;transition:scale .12s";
  addEventListener("DOMContentLoaded", () => document.documentElement.append(dot));
  addEventListener("mousemove", (e) => Object.assign(dot.style, { left: `${e.clientX}px`, top: `${e.clientY}px` }), true);
  addEventListener("mousedown", () => (dot.style.scale = "1.5"), true);
  addEventListener("mouseup", () => (dot.style.scale = "1"), true);
}

/** An ffmpeg list that shows each picture until the next one starts. */
const listOf = (pictures, end) =>
  pictures
    .map(({ file, at }, i) => {
      const seconds = Math.max(0.001, (pictures[i + 1]?.at ?? end) - at);
      return `file '${file}'\nduration ${seconds.toFixed(4)}`;
    })
    .concat(`file '${pictures.at(-1).file}'`)
    .join("\n");

async function main() {
  await triageModel();
  execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
  const app = await startApp(TRIAGE_URL);
  // Fills the dashboard, and loads the model before the recording.
  const earlier = await fetch(`${app}/api/triage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: EARLIER }),
  });
  if (!earlier.ok) throw new Error(`Could not send a report: ${earlier.status}`);

  const args = process.platform === "darwin" ? ["--use-angle=metal"] : [];
  const browser = await chromium.launch({ channel: "chrome", args });
  cleanups.unshift(() => browser.close());
  const folder = mkdtempSync(join(tmpdir(), "softbrake-video-"));
  cleanups.push(() => rmSync(folder, { recursive: true, force: true }));

  const context = await browser.newContext({ locale: "en-GB", viewport: SIZE });
  await context.addInitScript(showPointer);
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  await page.goto(app);
  await page.locator("canvas").waitFor();
  // Load every model that is shown, so that the recording doesn't wait for one.
  for (const id of ["z900", "vespa"]) {
    await page.getByLabel("Model", { exact: true }).selectOption(id);
    await pause(1200);
  }
  await page.getByRole("button", { name: "Car", exact: true }).click();
  await page.getByLabel("Model", { exact: true }).selectOption("model_y");
  await pause(1200);
  await page.getByLabel("Model", { exact: true }).selectOption("golf");
  await pause(1200);
  await page.getByRole("button", { name: "Motorcycle", exact: true }).click();
  await pause(1500); // the first picture appears

  const frames = [];
  const screen = await context.newCDPSession(page);
  screen.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = `f${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(join(folder, file), Buffer.from(data, "base64"));
    frames.push({ file, at: metadata.timestamp });
    screen.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });

  const captions = [];
  const say = (text) => captions.push({ text, at: now(), file: `c${captions.length}.png` });
  async function click(target) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    await page.mouse.move(box.x + Math.min(box.width / 2, 60), box.y + box.height / 2, { steps: 18 });
    await pause(150);
    await page.mouse.down();
    await pause(90);
    await page.mouse.up();
  }
  const button = (name) => page.getByRole("button", { name, exact: true });
  const model = page.getByLabel("Model", { exact: true });
  async function turn(times) {
    for (let i = 0; i < times; i++) {
      await click(button("Turn left"));
      await pause(330);
    }
  }

  say("Twenty real motorcycles and cars, each as its own 3D model");
  await screen.send("Page.startScreencast", { format: "jpeg", quality: 92 });
  await pause(1200);
  for (const id of ["z900", "vespa"]) {
    await model.selectOption(id);
    await pause(1500);
  }
  await click(button("Car"));
  for (const id of ["model_y", "golf"]) {
    await model.selectOption(id);
    await pause(1500);
  }

  say("Turn the vehicle all the way round");
  await turn(8);
  await pause(500);

  say("Pick a part: the picture moves up to it and shows its main spec");
  await click(button("Front brake"));
  await pause(2600);
  await click(button("Headlight"));
  await pause(2600);
  say("The oil filter sits under the bonnet, so the body turns see-through");
  await click(button("Oil filter"));
  await pause(3200);

  say("Part numbers are looked up, never guessed: each one links to its source");
  await click(button("Front brake"));
  await pause(900);
  await page.evaluate(() => document.getElementById("parts").scrollIntoView({ behavior: "smooth", block: "center" }));
  await pause(3800);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "smooth" }));
  await pause(700);

  say("The driver reports a problem by voice or, as here, by typing");
  await click(button("All parts"));
  await click(page.locator("textarea"));
  await page.locator("textarea").pressSequentially(PROBLEM, { delay: 40 });
  await click(page.locator("button[type=submit]"));
  await page.getByRole("heading", { name: "A person is taking over" }).waitFor({ timeout: 20_000 });
  say("A safety problem always goes to a person, and the affected part turns red");
  await pause(4200);

  say("Support sees the report on a live dashboard");
  await page.goto(`${app}/dashboard`);
  await page.getByText("1 rider is waiting for a person").waitFor({ timeout: 5000 });
  await pause(1500);
  await click(page.locator("main li button").first());
  await button("Pick up").waitFor();
  await pause(3500);
  const end = now();
  await screen.send("Page.stopScreencast");

  const strip = await browser.newPage({ viewport: { width: SIZE.width, height: CAPTION_HEIGHT } });
  for (const { text, file } of captions) {
    await strip.setContent(
      `<body style="margin:0;height:100vh;display:flex;align-items:center;padding:0 48px;box-sizing:border-box;` +
        `background:#17211e;color:#fff;font:600 25px Barlow,'Helvetica Neue',Arial,sans-serif">${text}</body>`,
    );
    await strip.screenshot({ path: join(folder, file) });
  }

  const start = frames[0].at;
  captions[0].at = start;
  writeFileSync(join(folder, "frames.txt"), listOf(frames, end));
  writeFileSync(join(folder, "captions.txt"), listOf(captions, end));
  const inputs = ["captions", "frames"].flatMap((name) => ["-f", "concat", "-i", join(folder, `${name}.txt`)]);
  const { width, height } = SIZE;
  const filter =
    `[0]fps=30,format=yuv420p[c];[1]fps=30,scale=${width}:${height},format=yuv420p[p];[c][p]vstack=shortest=1`;
  mkdirSync(join(ROOT, "docs"), { recursive: true });
  execFileSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", ...inputs, "-filter_complex", filter, "-t", (end - start).toFixed(2),
      "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
      join(ROOT, "docs", "demo.mp4")],
    { stdio: "inherit" },
  );
  console.log(`Saved docs/demo.mp4 (${(end - start).toFixed(0)} s, ${frames.length} pictures).`);
}

await run(main);
