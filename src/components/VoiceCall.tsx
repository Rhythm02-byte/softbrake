"use client";

import {
  ConversationProvider,
  useConversationControls,
  useConversationMode,
} from "@elevenlabs/react";
import { useEffect, useRef, useState } from "react";
import { LevelLine } from "./LevelLine";
import { escalateTicket, saveVehicle, saveTranscript, sendLastReport, sendReport, voiceToken } from "@/lib/client-api";
import { MESSAGES, type Lang } from "@/lib/messages";
import { createCall, type CallHandlers } from "@/lib/voice-call";

// "closing": the call is over, but a report may still be on its way.
type Status = "idle" | "connecting" | "talking" | "closing";
type Problem = "micBlocked" | "voiceOff" | null;

const CONNECT_TIMEOUT_MS = 15_000;

type Props = Pick<CallHandlers, "onReply" | "onHighlight" | "onFailed"> & {
  lang: Lang;
  /** The rider named their vehicle during the call. */
  onVehicle?: CallHandlers["onVehicle"];
  /** The rider asked which part fits. */
  onParts?: CallHandlers["onParts"];
  /** Hide the start button, for example while a result is on screen. */
  hidden: boolean;
  onActiveChange: (active: boolean) => void;
};

export function VoiceCall(props: Props) {
  return (
    <ConversationProvider>
      <CallControls {...props} />
    </ConversationProvider>
  );
}

async function microphoneAllowed(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch {
    return false; // refused, no microphone, or the page is not on https or localhost
  }
}

function CallControls({ lang, hidden, onActiveChange, onReply, onHighlight, onVehicle, onParts, onFailed }: Props) {
  const t = MESSAGES[lang];
  const { startSession, endSession, getInputVolume, getOutputVolume } = useConversationControls();
  const { isSpeaking } = useConversationMode();
  const [status, setStatus] = useState<Status>("idle");
  const [problem, setProblem] = useState<Problem>(null);
  // Ends the current call. Set while a call is starting or running.
  const finish = useRef<((problem?: Problem) => void) | null>(null);

  useEffect(() => () => finish.current?.(), []);

  async function start() {
    if (finish.current) return;
    const call = createCall({
      send: sendReport,
      sendLast: sendLastReport,
      escalate: escalateTicket,
      saveTranscript,
      saveVehicle,
      onReply,
      onHighlight,
      onVehicle: (vehicle) => onVehicle?.(vehicle),
      onParts: (asked) => onParts?.(asked),
      onFailed,
    });
    let over = false;
    let timer = 0;

    async function end(why: Problem = null) {
      if (over) return;
      over = true;
      clearTimeout(timer);
      endSession();
      setStatus("closing");
      await call.end();
      window.removeEventListener("pagehide", call.leave);
      finish.current = null;
      setStatus("idle");
      setProblem(why);
      onActiveChange(false);
    }

    finish.current = end;
    window.addEventListener("pagehide", call.leave);
    setProblem(null);
    setStatus("connecting");
    onActiveChange(true);

    // The permission question can stay open for a while, so it does not count as connecting.
    if (!(await microphoneAllowed())) return end("micBlocked");
    if (over) return;
    timer = window.setTimeout(() => end("voiceOff"), CONNECT_TIMEOUT_MS);

    try {
      const { token } = await voiceToken();
      if (over) return;
      startSession({
        conversationToken: token,
        connectionType: "webrtc",
        overrides: { agent: { language: lang } },
        clientTools: call.tools,
        onConnect: () => {
          clearTimeout(timer);
          if (over) endSession();
          else setStatus("talking");
        },
        onMessage: ({ role, message }) => call.hear(message, role),
        onDisconnect: ({ reason }) => end(reason === "error" ? "voiceOff" : null),
        onError: (message) => console.error("Voice call:", message),
      });
    } catch (error) {
      console.error(error);
      end("voiceOff");
    }
  }

  if (status === "closing") {
    return <p className="font-display text-headline font-semibold text-balance">{t.sending}</p>;
  }
  if (status !== "idle") {
    return (
      <section className="flex flex-col gap-8">
        <p aria-live="polite" className="font-display text-status font-semibold text-balance lg:text-status-wide">
          {status === "connecting" ? t.connecting : isSpeaking ? t.speaking : t.listening}
        </p>
        {status === "talking" && <LevelLine getLevel={isSpeaking ? getOutputVolume : getInputVolume} />}
        <button
          type="button"
          onClick={() => finish.current?.()}
          className="button-outline"
        >
          {t.endCall}
        </button>
      </section>
    );
  }
  if (hidden) return null;
  return (
    <section className="flex flex-col gap-3">
      {problem && (
        <p role="alert" className="text-body font-semibold">
          {t[problem]}
        </p>
      )}
      <button
        type="button"
        onClick={start}
        className="min-h-16 rounded-[2px] bg-accent px-5 font-display text-action font-semibold text-background transition-colors duration-150 ease-manual hover:bg-accent-deep active:bg-foreground"
      >
        {t.talk}
      </button>
      <p className="text-note text-quiet">{t.voiceNotice}</p>
    </section>
  );
}
