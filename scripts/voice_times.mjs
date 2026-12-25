// Prints the latest voice calls as rows for eval/voice-log.md, oldest first.
//   npm run voice:times          the last 10 calls
//   npm run voice:times -- 3     the last 3 calls
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { voiceSeconds } from "../eval/score.mjs";

const path = process.env.TICKETS_DB || "data/tickets.db";
const count = Number(process.argv[2] ?? 10);
if (!existsSync(path)) {
  console.error(`No tickets yet: ${path} does not exist. Make a call first.`);
  process.exit(1);
}
if (!Number.isInteger(count) || count < 1) {
  console.error("Usage: npm run voice:times -- <number of calls>");
  process.exit(1);
}

const rows = new DatabaseSync(path, { readOnly: true })
  .prepare("SELECT * FROM tickets WHERE transcript != '[]' ORDER BY created_at DESC LIMIT ?")
  .all(count)
  .reverse();

console.log("| Time | Report | Route | Parts | Seconds to report |\n|---|---|---|---|---|");
for (const row of rows) {
  const seconds = voiceSeconds({ ...row, transcript: JSON.parse(row.transcript) });
  const cells = [
    new Date(row.created_at).toLocaleTimeString("de-DE"),
    row.text.replaceAll("|", "/").replaceAll("\n", " "),
    row.route,
    JSON.parse(row.parts).join(", ") || "none",
    seconds === null ? "unknown" : seconds.toFixed(1),
  ];
  console.log(`| ${cells.join(" | ")} |`);
}
