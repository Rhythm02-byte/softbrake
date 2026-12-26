"use client";

import { useEffect, useState } from "react";
import { describeParts } from "@/lib/parts";
import { MOVES, type Status, type Ticket } from "@/lib/ticket";
import { useTickets } from "./useTickets";

const CATEGORY = {
  connectivity: "Connection",
  app_bug: "App problem",
  navigation: "Navigation",
  account: "Account",
  safety: "Safety",
  feedback: "Feedback",
} as const;
const STATUS: Record<Status, string> = {
  open: "Waiting",
  picked_up: "Picked up",
  resolved: "Resolved",
};
const ROUTE = {
  escalate: "Needs a person",
  support_queue: "Support queue",
  product_backlog: "Feedback for the product team",
} as const;

const NOT_SORTED = "Not sorted: the triage service did not answer";

function waited(since: string, now: string): string {
  const minutes = Math.floor((Date.parse(now) - Date.parse(since)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return `${Math.floor(minutes / (24 * 60))} d ago`;
}

const clock = (time: string) =>
  new Date(time).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium" });

export function Dashboard() {
  const { list, offline, move } = useTickets();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const tickets = list?.tickets ?? [];
  const waiting = tickets.filter((ticket) => ticket.status !== "resolved");
  const groups = [
    { title: ROUTE.escalate, tickets: waiting.filter((t) => t.route === "escalate") },
    { title: ROUTE.support_queue, tickets: waiting.filter((t) => t.route === "support_queue") },
    { title: ROUTE.product_backlog, tickets: waiting.filter((t) => t.route === "product_backlog") },
    { title: "Resolved", tickets: tickets.filter((t) => t.status === "resolved") },
  ];
  const needPerson = groups[0].tickets.filter((ticket) => ticket.status === "open").length;
  const selected = tickets.find((ticket) => ticket.id === selectedId);

  // Visible even when the dashboard is in a background tab.
  useEffect(() => {
    document.title = needPerson > 0 ? `(${needPerson}) Support dashboard` : "Support dashboard";
  }, [needPerson]);

  return (
    <div className="flex-1 bg-[#f3f5f2] wrap-anywhere text-[#16211f]">
      <main className="mx-auto max-w-[1360px] px-5 py-8 lg:px-12">
        <header className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-b border-[#c9d0cc] pb-5">
          <h1 className="text-3xl font-semibold">Support dashboard</h1>
          <p
            aria-live="polite"
            className={`text-lg font-semibold ${needPerson > 0 ? "text-[#c4281b]" : "text-[#0e625a]"}`}
          >
            {list &&
              (needPerson === 0
                ? "Nobody is waiting for a person"
                : needPerson === 1
                  ? "1 rider is waiting for a person"
                  : `${needPerson} riders are waiting for a person`)}
          </p>
        </header>

        {offline && (
          <p role="alert" className="mt-5 rounded-[2px] bg-[#c4281b] p-4 text-lg text-[#f3f5f2]">
            {list
              ? `Not updating since ${clock(list.now)}. New reports may be missing. Trying again.`
              : "The reports can't be loaded. Trying again."}
          </p>
        )}

        <div className="grid gap-8 pt-8 lg:grid-cols-[5fr_7fr]">
          <div className={selected ? "hidden lg:block" : undefined}>
            {!list && !offline && <p>Loading reports…</p>}
            {list && tickets.length === 0 && <p className="text-lg">No reports yet.</p>}
            {groups.map(
              (group) =>
                group.tickets.length > 0 && (
                  <section key={group.title} className="mb-8">
                    <h2 className="mb-2 text-xl font-semibold">
                      {group.title} ({group.tickets.length})
                    </h2>
                    <ul className="border-t border-[#c9d0cc]">
                      {group.tickets.map((ticket) => (
                        <li key={ticket.id} className="border-b border-[#c9d0cc]">
                          <Row
                            ticket={ticket}
                            now={list!.now}
                            selected={ticket.id === selectedId}
                            onSelect={() => setSelectedId(ticket.id)}
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                ),
            )}
          </div>

          <div className="lg:sticky lg:top-8 lg:max-h-[calc(100vh-4rem)] lg:self-start lg:overflow-y-auto lg:border-l lg:border-[#c9d0cc] lg:pl-8">
            {selected ? (
              <Detail
                key={selected.id}
                ticket={selected}
                onMove={(to) => move(selected, to)}
                onBack={() => setSelectedId(null)}
              />
            ) : (
              tickets.length > 0 && (
                <p className="hidden text-lg text-[#4a5753] lg:block">Choose a report to read it.</p>
              )
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function Row({
  ticket,
  now,
  selected,
  onSelect,
}: {
  ticket: Ticket;
  now: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const facts = [
    ticket.triage && CATEGORY[ticket.triage.category],
    ticket.triage && `${ticket.triage.urgency} urgency`,
    ticket.status === "picked_up" && STATUS.picked_up,
    waited(ticket.created_at, now),
  ].filter(Boolean);
  return (
    <button
      type="button"
      aria-current={selected || undefined}
      onClick={onSelect}
      className="block w-full px-3 py-3 text-left hover:bg-[#e6eae6] focus-visible:outline-3 focus-visible:outline-[#0e625a] aria-current:bg-[#dfe6e2]"
    >
      <span className="block text-lg">{ticket.triage?.summary ?? ticket.text}</span>
      <span className="block text-base text-[#4a5753]">{facts.join(" · ")}</span>
    </button>
  );
}

function Detail({
  ticket,
  onMove,
  onBack,
}: {
  ticket: Ticket;
  onMove: (to: Status) => Promise<string | null>;
  onBack: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { triage } = ticket;

  async function change(to: Status) {
    setBusy(true);
    setProblem(await onMove(to));
    setBusy(false);
  }

  const facts: [string, string | null][] = [
    ["Status", STATUS[ticket.status]],
    ["Sorted as", ROUTE[ticket.route]],
    ["Category", triage ? CATEGORY[triage.category] : NOT_SORTED],
    ["Urgency", triage && triage.urgency],
    ["Safety words found", triage && (triage.safety_terms.join(", ") || "none")],
    ["Vehicle", ticket.vehicle],
    ["Affected part", describeParts(ticket.parts, "en") || "not known"],
    ["Language", triage && (triage.language === "de" ? "German" : "English")],
    ["Reported", clock(ticket.created_at)],
    ["Picked up", ticket.picked_up_at && clock(ticket.picked_up_at)],
    ["Resolved", ticket.resolved_at && clock(ticket.resolved_at)],
  ];

  return (
    <article className="flex flex-col gap-5">
      <button type="button" onClick={onBack} className="min-h-11 self-start underline lg:hidden">
        Back to all reports
      </button>
      <div>
        <p
          className={`text-lg font-semibold ${
            ticket.route === "escalate" && ticket.status === "open"
              ? "text-[#c4281b]"
              : "text-[#0e625a]"
          }`}
        >
          {ticket.status === "open" ? ROUTE[ticket.route] : STATUS[ticket.status]}
        </p>
        <h2 className="text-2xl font-semibold">{triage?.summary ?? "Report without a summary"}</h2>
      </div>

      <div className="flex flex-wrap gap-3">
        {MOVES[ticket.status].map(({ to, label }, index) => (
          <button
            key={to}
            type="button"
            disabled={busy}
            onClick={() => change(to)}
            className={`min-h-12 rounded-[2px] px-5 text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#0e625a] disabled:opacity-50 ${
              index === 0 ? "bg-[#0e625a] text-[#f3f5f2]" : "border border-[#6f7c78]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {problem && (
        <p role="alert" className="font-semibold text-[#c4281b]">
          {problem}
        </p>
      )}

      <section>
        <h3 className="font-semibold">The report</h3>
        <p lang={triage?.language} className="text-lg whitespace-pre-wrap">
          {ticket.text}
        </p>
      </section>

      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1">
        {facts.map(
          ([name, value]) =>
            value && (
              <div key={name} className="contents">
                <dt className="text-[#4a5753]">{name}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>

      <section>
        <h3 className="font-semibold">Call transcript</h3>
        {ticket.transcript.length === 0 ? (
          <p className="text-[#4a5753]">None. The rider typed this report, or the call was not saved.</p>
        ) : (
          <ol lang={triage?.language} className="flex flex-col gap-2">
            {ticket.transcript.map((line, index) => (
              <li key={index}>
                <span className="text-[#4a5753]">
                  {line.role === "user" ? "Rider: " : "Assistant: "}
                </span>
                {line.text}
              </li>
            ))}
          </ol>
        )}
      </section>
    </article>
  );
}
