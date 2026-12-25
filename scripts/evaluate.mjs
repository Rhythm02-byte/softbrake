// Sends the labelled tickets through the real app and writes eval/results.md.
//   npm run eval        (needs the triage service, see CLAUDE.md)
// Starts its own copies of the app with temporary databases, so your tickets are not touched.
// Exits with 1 if an urgent ticket did not reach a person or a ticket was not saved.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { score } from "../eval/score.mjs";
import { route } from "../src/lib/routing.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TICKETS = process.env.EVAL_TICKETS || join(ROOT, "../llm-ticket-triage/eval/tickets.jsonl");
const TRIAGE_URL = process.env.TRIAGE_URL || "http://127.0.0.1:8000";
const read = (path) => readFileSync(path, "utf8");

const expectedParts = JSON.parse(read(join(ROOT, "eval/expected_parts.json")));
const scenarios = JSON.parse(read(join(ROOT, "eval/voice_scenarios.json")));
const tickets = read(TICKETS)
  .split("\n")
  .filter((line) => line.trim())
  .map((line) => JSON.parse(line));
const unlabelled = tickets.filter((ticket) => !expectedParts[ticket.id]);
if (unlabelled.length) {
  throw new Error(`No expected parts for ${unlabelled.map((t) => t.id).join(", ")}`);
}

const cleanups = [];

async function listen(server) {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return server.address().port;
}

async function freePort() {
  const server = createServer();
  const port = await listen(server);
  await new Promise((done) => server.close(done));
  return port;
}

async function startApp(triageUrl) {
  const port = await freePort();
  const folder = mkdtempSync(join(tmpdir(), "rider-eval-"));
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

async function send(app, text) {
  const started = performance.now();
  let actual = null;
  try {
    const response = await fetch(`${app}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(30_000),
    });
    if (response.ok) {
      const reply = await response.json();
      actual = { ...reply, sorted: reply.category !== null };
    }
  } catch (error) {
    console.error(`  no answer: ${error.message}`);
  }
  return { actual, seconds: (performance.now() - started) / 1000 };
}

/** How many of these answers are really in the list the dashboard shows, with the same route. */
async function countSaved(app, rows) {
  const { tickets: saved } = await (await fetch(`${app}/api/tickets`)).json();
  const routes = new Map(saved.map((ticket) => [ticket.id, ticket.route]));
  return rows.filter((r) => r.actual && routes.get(r.actual.ticket_id) === r.actual.route).length;
}

/** The same tickets while the triage service can't answer. All at once: nothing is being sorted. */
async function outage(triageUrl) {
  const app = await startApp(triageUrl);
  const rows = await Promise.all(tickets.map((ticket) => send(app, ticket.text)));
  return {
    escalated: rows.filter((row) => row.actual?.route === "escalate").length,
    saved: await countSaved(app, rows),
    slowest: Math.max(...rows.map((row) => row.seconds)),
  };
}

const s = (seconds) => `${seconds.toFixed(1)} s`;
const list = (ids) => (ids.length ? ids.join(", ") : "none");
const met = (ok) => (ok ? "met" : "**missed**");
const names = (parts) => (parts.length ? parts.join(", ") : "none");

function report({ model, warmUp, rows, result, saved, spoken, off, hanging }) {
  const caught = result.urgent - result.missed.length;
  const urgentParts = result.urgent - result.wrongPartsUrgent.length;
  const nothingToShow = rows.filter(
    (row) => row.expected.route === "escalate" && row.expected.parts.length === 0,
  ).length;
  const outageRow = (name, o) =>
    `| ${name} | ${o.escalated} of ${result.total} | ${o.saved} of ${result.total} | ${s(o.slowest)} |`;
  return `# Evaluation results

Written by \`npm run eval\` on ${new Date().toISOString().slice(0, 10)}. Don't edit it by hand.

The ${result.total} labelled tickets from \`llm-ticket-triage\` went through \`/api/triage\` of a production build, one after the other, sorted by ${model} on a local machine. All tickets are invented.

"Urgent" means the labels say a person is needed: a safety problem or high urgency.

## Targets

| Measure | Target | Result | |
|---|---|---|---|
| Urgent tickets sent to a person | ${result.urgent} of ${result.urgent} | ${caught} of ${result.urgent} | ${met(caught === result.urgent)} |
| Slowest urgent ticket, from sending to answer | under 10 s | ${s(result.slowestUrgentSeconds)} | ${met(result.slowestUrgentSeconds < 10)} |
| Correct parts highlighted, urgent tickets | at least 9 of 10 | ${urgentParts} of ${result.urgent} | ${met(urgentParts / result.urgent >= 0.9)} |

## All tickets

| Measure | Result |
|---|---|
| Correct route | ${result.total - result.wrongRoute.length} of ${result.total} |
| Urgent tickets missed | ${list(result.missed)} |
| Sent to a person without need | ${list(result.falseAlarms)} |
| Correct parts highlighted | ${result.total - result.wrongParts.length} of ${result.total} |
| Triage gave no usable answer (sent to a person) | ${list(result.unsorted)} |
| Saved and on the dashboard | ${saved} of ${result.total} |
| Median time per ticket | ${s(result.medianSeconds)} |
| Warm-up ticket before the run, not counted above | ${s(warmUp)} |

## When the triage service can't answer

| Situation | Sent to a person | Saved and on the dashboard | Slowest |
|---|---|---|---|
${outageRow("Service switched off", off)}
${outageRow("Service accepts the ticket but never answers", hanging)}

## Wording of the spoken scenarios

What the riders say in \`eval/voice-log.md\`, typed instead of spoken. This checks the sorting, not the voice agent.

| | Text | Expected | Result | | Parts |
|---|---|---|---|---|---|
${spoken
  .map(({ scenario: c, actual }) => {
    const verdict = c.voiceOnly ? "needs a real call" : actual?.route === c.route ? "correct" : "**wrong**";
    return `| ${c.id} | ${c.say} | ${c.route} | ${actual?.route ?? "no answer"} | ${verdict} | ${names(actual?.parts ?? [])} |`;
  })
  .join("\n")}

## Every ticket

| | Expected route | Route | Expected parts | Parts | Time |
|---|---|---|---|---|---|
${rows
  .map(({ id, expected, actual, seconds }) => {
    const route = actual?.route ?? "no answer";
    const parts = actual ? names(actual.parts) : "no answer";
    const mark = (text, wrong) => (wrong ? `**${text}**` : text);
    return `| ${id} | ${expected.route} | ${mark(route, result.wrongRoute.includes(id))} | ${names(expected.parts)} | ${mark(parts, result.wrongParts.includes(id))} | ${s(seconds)} |`;
  })
  .join("\n")}

Bold means it differs from what was expected.

## Limits

- ${result.total} short, invented tickets show that the flow works. They are too few to predict accuracy with real riders.
- The keyword safety net was written with these tickets known, so real wording will do worse. The unusual wordings among the spoken scenarios are a small check of that.
- Expected parts (\`eval/expected_parts.json\`) were written by hand from the part map, before the first run. For ${nothingToShow} of the ${result.urgent} urgent tickets (account problems) the right answer is to highlight nothing.
- Times are for one request at a time on one machine. Drawing the result in the browser is not included.
`;
}

async function main() {
  const health = await fetch(new URL("/health", TRIAGE_URL)).then((r) => r.json(), () => null);
  if (health?.status !== "ok") {
    throw new Error(`The triage service is not ready at ${TRIAGE_URL}. See Commands in CLAUDE.md.`);
  }

  const app = await startApp(TRIAGE_URL);
  const { seconds: warmUp } = await send(app, "Is there a user manual?");

  const rows = [];
  for (const ticket of tickets) {
    const expected = { route: route(ticket.category, ticket.urgency), parts: expectedParts[ticket.id] };
    const row = { id: ticket.id, expected, ...(await send(app, ticket.text)) };
    rows.push(row);
    console.log(`${row.id}  ${row.actual?.route ?? "no answer"}  ${s(row.seconds)}`);
  }
  const saved = await countSaved(app, rows);

  // From here on nothing is timed against the model, so the rest can run side by side.
  // Takes every connection and never says a word.
  const silent = createServer((socket) => socket.on("error", () => {}));
  const silentPort = await listen(silent);
  cleanups.push(() => silent.close());
  async function speak() {
    const spoken = [];
    for (const scenario of scenarios) spoken.push({ scenario, ...(await send(app, scenario.say)) });
    return spoken;
  }
  const [spoken, off, hanging] = await Promise.all([
    speak(),
    freePort().then((port) => outage(`http://127.0.0.1:${port}`)),
    outage(`http://127.0.0.1:${silentPort}`),
  ]);

  const result = score(rows);
  const text = report({ model: health.model, warmUp, rows, result, saved, spoken, off, hanging });
  writeFileSync(join(ROOT, "eval/results.md"), text);
  console.log(`\n${text.slice(text.indexOf("## Targets"), text.indexOf("## Every ticket"))}`);

  const allSafe = [off, hanging].every((o) => o.escalated === rows.length && o.saved === rows.length);
  if (result.missed.length || saved !== rows.length || !allSafe) process.exitCode = 1;
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  for (const cleanup of cleanups) await cleanup();
}
