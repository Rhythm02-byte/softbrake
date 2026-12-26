// Starts the dev server for the browser tests: with its own empty ticket database, a stand-in for
// the triage service and no ElevenLabs key. So the tests never touch real reports or paid calls.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const port = process.argv[2];

/** Sorts by a few words, and answers in the same shape as llm-ticket-triage. */
function sort(text) {
  const base = { language: "en", summary: text, safety_terms: [], urgency: "low" };
  if (/brake/i.test(text)) return { ...base, category: "safety", urgency: "high", safety_terms: ["brakes"] };
  if (/love|great/i.test(text)) return { ...base, category: "feedback" };
  return { ...base, category: "account", urgency: "medium" };
}

const triage = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const { text } = JSON.parse(body);
  if (text.includes("SORTING DOWN")) return response.writeHead(503).end();
  response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(sort(text)));
});
await new Promise((done) => triage.listen(0, "127.0.0.1", done));

const folder = mkdtempSync(join(tmpdir(), "softbrake-browser-tests-"));
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", port], {
  cwd: fileURLToPath(new URL("..", import.meta.url)),
  stdio: "inherit",
  env: {
    ...process.env,
    // Its own build folder, so that `npm run dev` can stay open meanwhile.
    NEXT_DIST_DIR: ".next-browser-tests",
    TRIAGE_URL: `http://127.0.0.1:${triage.address().port}`,
    TICKETS_DB: join(folder, "tickets.db"),
    // Empty, not missing: otherwise Next.js would read them from .env.local.
    ELEVENLABS_API_KEY: "",
    ELEVENLABS_AGENT_ID: "",
  },
});
app.once("exit", (code) => {
  rmSync(folder, { recursive: true, force: true });
  process.exit(code ?? 0);
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => app.kill("SIGTERM"));
