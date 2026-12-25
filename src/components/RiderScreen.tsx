"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { BikeViewer } from "./BikeViewer";
import { MESSAGES, type Lang } from "@/lib/messages";
import type { Part } from "@/lib/parts";
import type { TriageReply } from "@/lib/triage-reply";

type State =
  | { step: "typing" | "sending" | "failed" }
  | { step: "done"; reply: TriageReply };

const NO_PARTS: Part[] = [];
// A little longer than the server waits for triage, so its fail-safe answer gets through.
const REQUEST_TIMEOUT_MS = 20_000;

const neverChanges = () => () => {};

function useBrowserLang(): Lang {
  return useSyncExternalStore(
    neverChanges,
    () => (navigator.language.toLowerCase().startsWith("de") ? "de" : "en"),
    () => "en",
  );
}

export function RiderScreen() {
  const browserLang = useBrowserLang();
  const [chosenLang, setChosenLang] = useState<Lang | null>(null);
  const lang = chosenLang ?? browserLang;
  const t = MESSAGES[lang];

  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ step: "typing" });
  const sending = state.step === "sending";

  async function send(event: FormEvent) {
    event.preventDefault();
    if (sending || !text.trim()) return;
    setState({ step: "sending" });
    try {
      const response = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`/api/triage answered ${response.status}`);
      setState({ step: "done", reply: (await response.json()) as TriageReply });
    } catch (error) {
      console.error(error);
      setState({ step: "failed" }); // the text stays in the box for another try
    }
  }

  function startAgain() {
    setText("");
    setState({ step: "typing" });
  }

  const card =
    state.step === "done" ? t[state.reply.route] : state.step === "failed" ? t.failed : null;
  const urgent =
    state.step === "failed" || (state.step === "done" && state.reply.route === "escalate");

  return (
    <main lang={lang} className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-4">
      <div className="flex justify-end gap-1">
        {(["de", "en"] as const).map((code) => (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={lang === code}
            onClick={() => setChosenLang(code)}
            className="min-h-11 rounded-full px-4 aria-pressed:bg-foreground aria-pressed:text-background"
          >
            {code === "de" ? "Deutsch" : "English"}
          </button>
        ))}
      </div>

      <BikeViewer highlight={state.step === "done" ? state.reply.parts : NO_PARTS} lang={lang} />

      <div aria-live="assertive">
        {sending && <p className="rounded-2xl border border-current/20 p-4 text-lg">{t.sending}</p>}
        {card && (
          <div
            className={`rounded-2xl p-4 ${urgent ? "bg-red-700 text-white" : "bg-teal-800 text-white"}`}
          >
            <h2 className="text-2xl font-semibold">{card.title}</h2>
            <p className="mt-1 text-lg">{card.body}</p>
          </div>
        )}
      </div>

      {state.step === "done" ? (
        <button
          type="button"
          onClick={startAgain}
          className="min-h-14 rounded-2xl border border-current text-lg font-medium"
        >
          {t.another}
        </button>
      ) : (
        <form onSubmit={send} className="flex flex-col gap-3">
          <div>
            <h1 className="text-2xl font-semibold">{t.title}</h1>
            <p>{t.intro}</p>
          </div>
          <textarea
            aria-label={t.inputLabel}
            value={text}
            onChange={(event) => setText(event.target.value)}
            readOnly={sending}
            maxLength={4000}
            rows={3}
            placeholder={t.placeholder}
            className="rounded-2xl border border-current/40 p-4 text-lg"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="min-h-14 rounded-2xl bg-foreground text-lg font-medium text-background disabled:opacity-40"
          >
            {t.send}
          </button>
        </form>
      )}

      <footer className="mt-auto flex flex-col gap-1 pt-2 text-sm">
        <p className="font-semibold">{t.emergency}</p>
        <p className="opacity-75">{t.demo}</p>
      </footer>
    </main>
  );
}
