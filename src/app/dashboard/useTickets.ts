"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Status, Ticket, TicketList } from "@/lib/ticket";

const POLL_MS = 2000;

/** The ticket list, refreshed every 2 seconds. */
export function useTickets() {
  const [list, setList] = useState<TicketList | null>(null);
  const [offline, setOffline] = useState(false);
  const latestRequest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const response = await fetch("/api/tickets", { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error(`/api/tickets answered ${response.status}`);
      const next = (await response.json()) as TicketList;
      if (request !== latestRequest.current) return; // a newer answer is on its way
      setList(next);
      setOffline(false);
    } catch (error) {
      console.error(error);
      if (request === latestRequest.current) setOffline(true);
    }
  }, []);

  useEffect(() => {
    let timer = 0;
    let stopped = false;
    async function loop() {
      await refresh();
      if (!stopped) timer = window.setTimeout(loop, POLL_MS);
    }
    void loop();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [refresh]);

  /** Returns a message to show if the change did not work. */
  const move = useCallback(
    async (ticket: Ticket, to: Status): Promise<string | null> => {
      let problem: string | null = null;
      try {
        const response = await fetch(`/api/tickets/${ticket.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ from: ticket.status, to }),
          signal: AbortSignal.timeout(10_000),
        });
        if (response.status === 409) problem = "Someone else just changed this report.";
        else if (!response.ok) throw new Error(`status change answered ${response.status}`);
      } catch (error) {
        console.error(error);
        problem = "That didn't work. The report has not been changed.";
      }
      await refresh();
      return problem;
    },
    [refresh],
  );

  return { list, offline, move };
}
