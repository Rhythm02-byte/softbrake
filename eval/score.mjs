// Turns the app's answers into numbers. No network in here, so it can be tested.

const same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * rows: { id, expected: { route, parts }, actual: { route, parts, sorted } | null, seconds }
 * actual is null if the app gave no usable answer, which counts as wrong everywhere.
 */
export function score(rows) {
  const urgent = rows.filter((row) => row.expected.route === "escalate");
  const ids = (list) => list.map((row) => row.id);
  const wrongParts = (list) =>
    ids(list.filter((row) => !row.actual || !same(row.actual.parts, row.expected.parts)));
  return {
    total: rows.length,
    urgent: urgent.length,
    missed: ids(urgent.filter((row) => row.actual?.route !== "escalate")),
    falseAlarms: ids(
      rows.filter((r) => r.expected.route !== "escalate" && r.actual?.route === "escalate"),
    ),
    wrongRoute: ids(rows.filter((row) => row.actual?.route !== row.expected.route)),
    // Escalated only because sorting failed: safe, but the sorting itself did not work.
    unsorted: ids(rows.filter((row) => !row.actual?.sorted)),
    wrongParts: wrongParts(rows),
    wrongPartsUrgent: wrongParts(urgent),
    medianSeconds: median(rows.map((row) => row.seconds)),
    slowestUrgentSeconds: Math.max(...urgent.map((row) => row.seconds)),
  };
}

/**
 * Seconds from the rider's last finished sentence before the report to the saved report.
 * null for typed reports, or if the call has no usable times.
 */
export function voiceSeconds(ticket) {
  const filed = Date.parse(ticket.created_at);
  const spoken = ticket.transcript
    .filter((line) => line.role === "user" && line.at)
    .map((line) => Date.parse(line.at))
    .filter((time) => time <= filed);
  return spoken.length ? (filed - Math.max(...spoken)) / 1000 : null;
}
