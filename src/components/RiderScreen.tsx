"use client";

import dynamic from "next/dynamic";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { PartNumbers, PartsList } from "./PartsList";
import { StillImage } from "./StillImage";
import { VehiclePicker } from "./VehiclePicker";
import { VoiceCall } from "./VoiceCall";
import { saveVehicle, sendReport } from "@/lib/client-api";
import { fittingVersions, partsVehicle, partsVersions, specAt, vehicleText, type PartsVehicle, type Spot } from "@/lib/vehicle-parts";
import { messagesFor, type Lang } from "@/lib/messages";
import { fetchModelEarly } from "@/lib/model-file";
import { describeParts, type Part } from "@/lib/parts";
import type { TriageReply } from "@/lib/triage-reply";
import { matchVehicle } from "@/lib/vehicle-match";
import { DEFAULT_VEHICLE, type Vehicle } from "@/lib/vehicles";
import type { AskedParts, SpokenVehicle } from "@/lib/voice-call";

// The 3D code is large, so it loads after the page itself. The empty box keeps its space.
const BikeViewer = dynamic(() => import("./BikeViewer").then((module) => module.BikeViewer), {
  ssr: false,
  loading: () => (
    <div className="relative mb-10 h-[40svh] min-h-60 lg:mb-0 lg:h-full lg:min-h-120">
      <StillImage vehicle={DEFAULT_VEHICLE} />
    </div>
  ),
});

if (typeof window !== "undefined") fetchModelEarly(DEFAULT_VEHICLE.model);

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
  const [vehicle, setVehicle] = useState<Vehicle>(DEFAULT_VEHICLE);
  const [picked, setPicked] = useState(false);
  const [spoken, setSpoken] = useState<SpokenVehicle | null>(null);
  // The part the rider looks up, by clicking or by asking Nico.
  const [spot, setSpot] = useState<Spot | null>(null);
  // Every picture is a real vehicle, so its parts are there from the start. A name we have no list
  // for gets none, never the list of the vehicle in the picture.
  const vehicleName = spoken?.name ?? vehicle.name;
  const versions = partsVersions(vehicleName);
  // Undefined until the rider says a year or picks a version: then the version in the picture.
  // Null if their year fits none of the versions, or two of them: then no numbers are shown.
  const [version, setVersion] = useState<PartsVehicle | null>();
  const list = version === undefined ? (versions[0] ?? null) : version;
  const t = messagesFor(lang, vehicle.kind);

  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ step: "typing" });
  const [highlight, setHighlight] = useState<Part[]>(NO_PARTS);
  const [inCall, setInCall] = useState(false);
  const sideLabel = useRef<HTMLParagraphElement>(null);
  const sending = state.step === "sending";

  function show(reply: TriageReply) {
    setState({ step: "done", reply });
    setHighlight(reply.parts);
    setSpot(null); // what is wrong matters more than what to buy
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (sending || !text.trim()) return;
    setState({ step: "sending" });
    try {
      const reply = await sendReport(text);
      show(reply);
      // Only a real choice is saved: the picture the page starts with says nothing about the rider.
      if (picked || spoken || version) {
        saveVehicle(reply.ticket_id, vehicleText(vehicleName, spoken?.year, version)).catch((error) =>
          console.error("Vehicle not saved:", error),
        );
      }
    } catch (error) {
      console.error(error);
      setState({ step: "failed" }); // the text stays in the box for another try
    }
  }

  function startAgain() {
    setText("");
    setState({ step: "typing" });
    setHighlight(NO_PARTS);
    setSpot(null);
  }

  function onPick(choice: Vehicle) {
    setVehicle(choice);
    setPicked(true);
    setSpoken({ name: choice.name, year: "" });
    setVersion(undefined);
    setSpot(null);
  }

  function onAskedParts(asked: AskedParts) {
    setSpot(asked.spot);
  }

  // The picture changes only for a name we know. Any other name is shown and saved as it is.
  function onVehicleNamed(named: SpokenVehicle) {
    const known = partsVehicle(named.name);
    setSpoken(known ? { ...named, name: known.name } : named);
    const fitting = fittingVersions(named.name, named.year);
    setVersion(fitting.length === 1 ? fitting[0] : named.year && known ? null : undefined);
    setVehicle((current) => matchVehicle(named.name, current));
  }

  function onCallChange(active: boolean) {
    if (active) {
      startAgain();
      setSpoken(null);
      setVersion(undefined);
    }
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
    <main
      lang={lang}
      className="mx-auto grid w-full max-w-[1360px] flex-1 content-start gap-x-6 px-5 pb-5 lg:grid-cols-[minmax(0,2fr)_minmax(22rem,1fr)] lg:grid-rows-[auto_auto_1fr] lg:px-12 lg:pb-8"
    >
      <div className="flex items-center gap-1 py-2 lg:col-span-2 lg:py-5">
        <p className="mr-auto text-note font-semibold">{t.emergency}</p>
        {(["de", "en"] as const).map((code) => (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={lang === code}
            onClick={() => setChosenLang(code)}
            className="min-h-11 min-w-11 px-2 text-note text-quiet underline-offset-8 hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:underline aria-pressed:decoration-2"
          >
            {/* Voice control needs a name that starts with the text on the button. */}
            <span className="sm:hidden">
              {code.toUpperCase()}
              <span className="sr-only">, {code === "de" ? "Deutsch" : "English"}</span>
            </span>
            <span className="hidden sm:inline">{code === "de" ? "Deutsch" : "English"}</span>
          </button>
        ))}
      </div>

      <div className="relative lg:h-[68svh] lg:min-h-120">
        {/* Only before a report: during a call the rider must not need the screen. */}
        {!inCall && (state.step === "typing" || state.step === "failed") && (
          // A close-up fills the picture up to its top edge, so there it fades out behind the menu.
          <div
            className={`absolute inset-x-0 top-0 z-20 ${spot ? "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:-z-10 before:h-20 before:bg-linear-to-b before:from-background before:from-55% before:to-transparent" : ""}`}
          >
            <VehiclePicker vehicle={vehicle} lang={lang} onChange={onPick} />
          </div>
        )}
        {spoken && (inCall || state.step === "done") && (
          <p aria-live="polite" className="absolute inset-x-0 top-0 z-20 pr-24 text-body font-semibold break-words lg:pr-0">
            {[spoken.name, spoken.year].filter(Boolean).join(", ")}
            {spoken.name !== vehicle.name && (
              <span className="block text-note font-normal text-quiet">{t.example(vehicle.name)}</span>
            )}
          </p>
        )}
        <BikeViewer
          vehicle={vehicle}
          highlight={highlight}
          chosen={spot}
          spec={spot && list ? specAt(list, spot)?.text[lang] : undefined}
          onSpot={versions.length > 0 ? setSpot : undefined}
          lang={lang}
          sideLabel={sideLabel}
        />
      </div>

      <div className="flex flex-col gap-5 lg:row-span-2 lg:border-l lg:border-line lg:pl-8">
        {state.step === "typing" && !inCall && (
          <div className="flex flex-col gap-3 pb-5">
            <h1 className="font-display text-headline font-semibold text-balance lg:text-headline-wide">
              {t.title}
            </h1>
            <p className="text-body">{t.intro}</p>
          </div>
        )}

        <div aria-live="assertive" className="empty:-mb-5">
          {sending && (
            <p className="font-display text-headline font-semibold text-balance">{t.sending}</p>
          )}
          {card && (
            <div className="flex flex-col gap-4">
              <h1
                className={`font-display text-status font-semibold text-balance lg:text-status-wide ${urgent ? "text-alert" : "text-accent"}`}
              >
                {card.title}
              </h1>
              <p className="text-body">{card.body}</p>
            </div>
          )}
        </div>

        <VoiceCall
          lang={lang}
          hidden={state.step === "done" || sending}
          onActiveChange={onCallChange}
          onReply={show}
          onHighlight={setHighlight}
          onVehicle={onVehicleNamed}
          onParts={onAskedParts}
          onFailed={onCallFailed}
        />

        {inCall ? null : state.step === "done" ? (
          <button
            type="button"
            onClick={startAgain}
            className="button-outline"
          >
            {t.another}
          </button>
        ) : (
          <form onSubmit={send} className="flex flex-col gap-3 pt-3">
            {!sending && <p className="text-body font-semibold">{t.orType}</p>}
            <textarea
              aria-label={t.inputLabel}
              value={text}
              onChange={(event) => setText(event.target.value)}
              readOnly={sending}
              maxLength={4000}
              rows={2}
              placeholder={t.placeholder}
              className="rounded-[2px] border border-control p-4 text-body"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="button-outline"
            >
              {t.send}
            </button>
          </form>
        )}

        {/* On wide screens the red line from the bike ends here. */}
        <div aria-live="polite" className="mt-auto hidden pt-3 lg:block">
          {!spot && highlight.length > 0 && (
            <p
              ref={sideLabel}
              className="w-fit font-display text-[1.75rem] leading-tight font-semibold text-alert"
            >
              {`${t.affected}: ${describeParts(highlight, lang, vehicle.kind)}`}
            </p>
          )}
        </div>

        {/* On wide screens the parts come first and the question sits below them. On phones the call
            button must be in reach without scrolling, so there the parts follow it. */}
        {!inCall && (
          <div
            className={`border-t border-line pt-5 ${state.step === "typing" ? "lg:order-first lg:border-t-0 lg:border-b lg:pt-0 lg:pb-3" : ""}`}
          >
            <PartsList
              list={versions[0] ?? null}
              name={vehicleName}
              kind={vehicle.kind}
              spot={spot}
              lang={lang}
              onSpot={setSpot}
            />
          </div>
        )}

        <footer className="mt-auto pt-3 lg:mt-0 text-note text-quiet">
          {t.demo}
        </footer>
      </div>

      {/* During a call only what the rider asked Nico for: they must not need the screen. After a report
          too: the full list would push the label of the affected part off a wide screen. */}
      {versions.length > 0 && (spot || (!inCall && state.step !== "done")) && (
        <div className="pt-8 lg:pt-0 lg:pr-8">
          <PartNumbers
            versions={versions}
            list={list}
            kind={vehicle.kind}
            year={spoken?.year ?? ""}
            spot={spot}
            lang={lang}
            onVersion={setVersion}
          />
        </div>
      )}
    </main>
  );
}
