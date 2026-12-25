// Starts throwaway copies of the built app for scripts, each with its own empty database.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const TRIAGE_URL = process.env.TRIAGE_URL || "http://127.0.0.1:8000";

/** Run in order when the script ends, also after an error. */
export const cleanups = [];

export async function listen(server) {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return server.address().port;
}

export async function freePort() {
  const server = createServer();
  const port = await listen(server);
  await new Promise((done) => server.close(done));
  return port;
}

export async function startApp(triageUrl) {
  const port = await freePort();
  const folder = mkdtempSync(join(tmpdir(), "rider-app-"));
  const app = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)],
    {
      cwd: ROOT,
      env: { ...process.env, TRIAGE_URL: triageUrl, TICKETS_DB: join(folder, "tickets.db") },
      stdio: "ignore",
    },
  );
  const exited = new Promise((done) => app.once("exit", done));
  cleanups.push(async () => {
    app.kill();
    await exited;
    rmSync(folder, { recursive: true, force: true });
  });
  const url = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (app.exitCode !== null) break;
    if (await fetch(url).then((r) => r.ok, () => false)) return url;
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error("The app did not start. Run `npm run build` first.");
}

/** The model the triage service uses. Stops the script if the service is not ready. */
export async function triageModel() {
  const health = await fetch(new URL("/health", TRIAGE_URL)).then((r) => r.json(), () => null);
  if (health?.status !== "ok") {
    throw new Error(`The triage service is not ready at ${TRIAGE_URL}. See Commands in CLAUDE.md.`);
  }
  return health.model;
}

export async function run(main) {
  try {
    await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    for (const cleanup of cleanups) await cleanup();
  }
}
