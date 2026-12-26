// Records docs/demo.gif from the real app. Run it again after a change to the look.
//   npm run demo        (needs the triage service, Google Chrome and ffmpeg)
// Nothing is staged: the reports are typed and sorted by the real model, at real speed.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { ROOT, TRIAGE_URL, cleanups, run, startApp, triageModel } from "./test-app.mjs";

const DOCS = join(ROOT, "docs");
const EARLIER = [
  "The map keeps sending me down a road that is closed.",
  "Could you add a dark mode to the app?",
];
const PROBLEM = "The brake pedal feels soft and goes down too far.";
const FRAME_MS = 125;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function main() {
  await triageModel();
  execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
  const app = await startApp(TRIAGE_URL);
  for (const text of EARLIER) {
    const response = await fetch(`${app}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) throw new Error(`Could not send a report: ${response.status}`);
  }

  const browser = await chromium.launch({ channel: "chrome" });
  cleanups.unshift(() => browser.close());
  const frames = mkdtempSync(join(tmpdir(), "softbrake-frames-"));
  cleanups.push(() => rmSync(frames, { recursive: true, force: true }));

  async function open(path, width) {
    const context = await browser.newContext({ locale: "en-GB", viewport: { width, height: 844 } });
    const page = await context.newPage();
    page.on("pageerror", (error) => {
      console.error(`${path}: ${error.message}`);
      process.exitCode = 1;
    });
    await page.goto(app + path);
    return page;
  }
  const rider = await open("/", 390);
  const support = await open("/dashboard", 1030);
  await rider.locator("canvas").waitFor();
  await support.getByText("Choose a report").waitFor();
  await pause(2500); // the picture appears

  // Both windows side by side, picture by picture, with the real time between them.
  let recording = true;
  const times = [];
  const recorder = (async () => {
    while (recording) {
      const started = performance.now();
      const name = String(times.length).padStart(4, "0");
      await Promise.all([
        rider.screenshot({ path: join(frames, `r${name}.png`) }),
        support.screenshot({ path: join(frames, `s${name}.png`) }),
      ]);
      times.push(started);
      await pause(Math.max(0, FRAME_MS - (performance.now() - started)));
    }
  })();

  await pause(1000);
  await rider.getByRole("button", { name: "Car", exact: true }).click();
  await rider.getByLabel("Model", { exact: true }).selectOption("golf");
  await pause(1500);
  await rider.locator("textarea").pressSequentially(PROBLEM, { delay: 35 });
  await rider.locator("button[type=submit]").click();
  await rider.evaluate(() => scrollTo({ top: 0, behavior: "smooth" })); // back to the picture
  await rider.getByRole("heading", { name: "A person is taking over" }).waitFor({ timeout: 20_000 });
  await support.getByText("1 rider is waiting for a person").waitFor({ timeout: 5000 });
  await pause(2500); // the camera turns to the part
  await support.locator("main li button").first().click();
  await support.getByRole("button", { name: "Pick up" }).waitFor();
  await pause(3000);
  recording = false;
  await recorder;

  mkdirSync(DOCS, { recursive: true });

  const listOf = (letter) =>
    times
      .map((time, i) => {
        const seconds = ((times[i + 1] ?? time + 1500) - time) / 1000;
        return `file '${letter}${String(i).padStart(4, "0")}.png'\nduration ${seconds.toFixed(3)}`;
      })
      .join("\n");
  for (const letter of ["r", "s"]) writeFileSync(join(frames, `${letter}.txt`), listOf(letter));
  const inputs = ["r", "s"].flatMap((l) => ["-f", "concat", "-i", join(frames, `${l}.txt`)]);
  const filter =
    "[0]pad=iw+2:ih:0:0:0xC9D0CC[r];[r][1]hstack,fps=8,scale=1200:-1:flags=lanczos,split[a][b];" +
    "[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle";
  execFileSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", ...inputs, "-filter_complex", filter, join(DOCS, "demo.gif")],
    { stdio: "inherit" },
  );
  const length = (times.at(-1) - times[0]) / 1000;
  console.log(`Saved docs/demo.gif (${length.toFixed(0)} s, ${times.length} pictures).`);
}

await run(main);
