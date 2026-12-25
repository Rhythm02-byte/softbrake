"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { BikeViewer } from "./BikeViewer";
import { VoiceCall } from "./VoiceCall";
import { sendReport } from "@/lib/client-api";
import { MESSAGES, type Lang } from "@/lib/messages";
import type { Part } from "@/lib/parts";
import type { TriageReply } from "@/lib/triage-reply";

type State =
  | { step: "typing" | "sending" | "failed" }
  | { step: "done"; reply: TriageReply };

const NO_PARTS: Part[] = [];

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
  const [highlight, setHighlight] = useState<Part[]>(NO_PARTS);
  const [inCall, setInCall] = useState(false);
  const sending = state.step === "sending";

  function show(reply: TriageReply) {
    setState({ step: "done", reply });
    setHighlight(reply.parts);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (sending || !text.trim()) return;
    setState({ step: "sending" });
    try {
      show(await sendReport(text));
    } catch (error) {
      console.error(error);
      setState({ step: "failed" }); // the text stays in the box for another try
    }
  }

  function startAgain() {
    setText("");
    setState({ step: "typing" });
    setHighlight(NO_PARTS);
  }

  function onCallChange(active: boolean) {
    if (active) startAgain();
    setInCall(active);
  }

  // The rider's words from the call go into the text box, ready to send again.
  function onCallFailed(words: string) {
    setText(words);
    setState({ step: "failed" });
  }

  const card =
    state.step === "done" ? t[state.reply.route] : state.step === "failed" ? t.failed : null;
  const urgent =
    state.step === "failed" || (state.step === "done" && state.reply.route === "escalate");

  return (
    <main lang={lang} className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-4">
      <div className="flex items-center gap-1">
        <p className="mr-auto text-sm font-semibold">{t.emergency}</p>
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

      <BikeViewer highlight={highlight} lang={lang} />

      {state.step === "typing" && !inCall && (
        <div>
          <h1 className="text-2xl font-semibold">{t.title}</h1>
          <p>{t.intro}</p>
        </div>
      )}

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

      <VoiceCall
        lang={lang}
        hidden={state.step === "done" || sending}
        onActiveChange={onCallChange}
        onReply={show}
        onHighlight={setHighlight}
        onFailed={onCallFailed}
      />

      {inCall ? null : state.step === "done" ? (
        <button
          type="button"
          onClick={startAgain}
          className="min-h-14 rounded-2xl border border-current text-lg font-medium"
        >
          {t.another}
        </button>
      ) : (
        <form onSubmit={send} className="flex flex-col gap-3">
          <p className="text-lg font-medium">{t.orType}</p>
          <textarea
            aria-label={t.inputLabel}
            value={text}
            onChange={(event) => setText(event.target.value)}
            readOnly={sending}
            maxLength={4000}
            rows={2}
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

      <footer className="mt-auto pt-2 text-sm opacity-75">{t.demo}</footer>
    </main>
  );
}
