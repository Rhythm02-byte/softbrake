// Everything the rider reads, in both languages.

import type { Kind } from "./vehicles";

export type Lang = "en" | "de";

const en = {
  title: "What's wrong with your bike?",
  intro: "Describe it in your own words, in German or English.",
  placeholder: "For example: the front brake feels soft",
  inputLabel: "Your problem",
  talk: "Talk to Nico",
  voiceNotice:
    "Voice calls go through ElevenLabs, a cloud service: it processes what you say and the transcript. Tap only if that's fine with you. You talk to Nico, an AI assistant.",
  orType: "Or type it",
  connecting: "Connecting…",
  listening: "I'm listening",
  speaking: "Nico is speaking",
  endCall: "End call",
  micBlocked: "The app can't use your microphone. Allow it in your browser, or type your problem below.",
  voiceOff: "Voice isn't available right now. Please type your problem below.",
  send: "Send",
  sending: "One moment, I'm checking that…",
  another: "Report another problem",
  affected: "Affected",
  picture: "3D model of the motorcycle",
  dragToTurn: "Drag to turn it",
  turnLeft: "Turn left",
  turnRight: "Turn right",
  vehicle: "Your vehicle",
  vehicleType: "Model",
  kinds: { bike: "Motorcycle", car: "Car" },
  noPicture: "The 3D picture can't be shown on this device.",
  // "\u00a0" keeps the number and its verb on one line.
  emergency: "Someone hurt or in danger? Call\u00a0112.",
  example: (name: string) => `The picture shows a ${name}.`,
  parts: {
    title: "Pick a part",
    noList: (name: string) => `We have no parts list for ${name}. A dealer can look parts up with your VIN.`,
    all: "All parts",
    numbers: "Part numbers",
    spec: "Source of this spec",
    ebay: "Search on eBay",
    source: "Catalogue page",
    axle: "A motorcycle wheel usually sits on an axle, not on studs and lug nuts like a car wheel.",
    otherYear: "These numbers may be from another model year than yours.",
    version: "Model year",
    whichVersion: (year: string) => `Two versions were sold in ${year}. Which one is yours?`,
    noYear: (name: string, year: string) =>
      `We have no part numbers for a ${name} from ${year}. A dealer can look them up with your VIN.`,
    otherPicture: "The picture shows another version of this model.",
    catalogue: (market: string, years: string) =>
      `Numbers from parts catalogues (market: ${market}${years && `, model year ${years}`}).`,
    check:
      "Vehicles sold in Germany can differ. Before you buy, ask a dealer to check the number with your VIN, and have a workshop fit brake and wheel parts.",
    missing: "We have no number for this part yet. A dealer can look it up with your VIN.",
    gaps: (names: string) => `No number yet for: ${names}. A dealer can look them up with your VIN.`,
    independent: (date: string) =>
      `Looked up on ${date}. This demo is independent of the manufacturers, the shops and eBay.`,
  },
  demo: "Demo with an invented brand. No real support team reads these reports. Stop before you type.",
  escalate: {
    title: "A person is taking over",
    body: "Your report goes to the front of the line. If you're not sure the bike is safe, don't ride on.",
  },
  support_queue: {
    title: "Your report is with support",
    body: "The support team will work through it in order.",
  },
  product_backlog: {
    title: "Thanks for your feedback",
    body: "It goes to the product team.",
  },
  failed: {
    title: "Your report was not sent",
    body: "Please try again. If it still doesn't work, phone support instead.",
  },
};

export const MESSAGES: Record<Lang, typeof en> = {
  en,
  de: {
    title: "Was stimmt mit deinem Motorrad nicht?",
    intro: "Beschreib es mit deinen Worten, auf Deutsch oder Englisch.",
    placeholder: "Zum Beispiel: Die Vorderbremse fühlt sich weich an",
    inputLabel: "Dein Problem",
    talk: "Mit Nico sprechen",
    voiceNotice:
      "Anrufe laufen über ElevenLabs, einen Cloud-Dienst: Er verarbeitet, was du sagst, und das Transkript. Tippe nur, wenn das für dich in Ordnung ist. Du sprichst mit Nico, einer KI-Assistenz.",
    orType: "Oder schreib es",
    connecting: "Verbinde…",
    listening: "Ich höre zu",
    speaking: "Nico spricht",
    endCall: "Anruf beenden",
    micBlocked:
      "Die App kann dein Mikrofon nicht nutzen. Erlaube es im Browser oder schreib dein Problem unten.",
    voiceOff: "Sprache ist gerade nicht verfügbar. Bitte schreib dein Problem unten.",
    send: "Senden",
    sending: "Einen Moment, ich prüfe das…",
    another: "Weiteres Problem melden",
    affected: "Betroffen",
    picture: "3D-Modell des Motorrads",
    dragToTurn: "Zum Drehen ziehen",
    turnLeft: "Nach links drehen",
    turnRight: "Nach rechts drehen",
    vehicle: "Dein Fahrzeug",
    vehicleType: "Modell",
    kinds: { bike: "Motorrad", car: "Auto" },
    noPicture: "Das 3D-Bild kann auf diesem Gerät nicht angezeigt werden.",
    example: (name: string) => `Das Bild zeigt: ${name}.`,
    emergency: "Jemand ist verletzt oder in Gefahr? Ruf die\u00a0112\u00a0an.",
    parts: {
      title: "Wähle ein Teil",
      noList: (name: string) => `Für ${name} haben wir keine Teileliste. Ein Händler findet Teile mit deiner Fahrgestellnummer.`,
      all: "Alle Teile",
      numbers: "Teilenummern",
      spec: "Quelle dieser Angabe",
      ebay: "Bei eBay suchen",
      source: "Katalogseite",
      axle: "Ein Motorradrad sitzt meist auf einer Achse, nicht auf Radbolzen und Muttern wie beim Auto.",
      otherYear: "Diese Nummern sind vielleicht von einem anderen Modelljahr als deinem.",
      version: "Modelljahr",
      whichVersion: (year: string) => `${year} gab es zwei Versionen. Welche hast du?`,
      noYear: (name: string, year: string) =>
        `Für ${name} von ${year} haben wir keine Teilenummern. Ein Händler findet sie mit deiner Fahrgestellnummer.`,
      otherPicture: "Das Bild zeigt eine andere Version dieses Modells.",
      catalogue: (market: string, years: string) =>
        `Nummern aus Teilekatalogen (Markt: ${{ US: "USA", UK: "Großbritannien", Germany: "Deutschland", Sweden: "Schweden" }[market] ?? market}${years && `, Modelljahr ${years}`}).`,
      check:
        "In Deutschland verkaufte Fahrzeuge können abweichen. Lass die Nummer vor dem Kauf beim Händler mit deiner Fahrgestellnummer prüfen und Brems- und Radteile in der Werkstatt einbauen.",
      missing: "Für dieses Teil haben wir noch keine Nummer. Ein Händler findet sie mit deiner Fahrgestellnummer.",
      gaps: (names: string) => `Noch keine Nummer für: ${names}. Ein Händler findet sie mit deiner Fahrgestellnummer.`,
      independent: (date: string) =>
        `Nachgeschlagen am ${date}. Diese Demo ist unabhängig von den Herstellern, den Shops und eBay.`,
    },
    demo: "Demo mit erfundener Marke. Kein echtes Support-Team liest diese Meldungen. Halte an, bevor du tippst.",
    escalate: {
      title: "Ein Mensch übernimmt",
      body: "Deine Meldung kommt ganz nach vorn. Wenn du nicht sicher bist, ob das Motorrad sicher ist, fahr nicht weiter.",
    },
    support_queue: {
      title: "Deine Meldung ist beim Support",
      body: "Das Support-Team bearbeitet sie der Reihe nach.",
    },
    product_backlog: {
      title: "Danke für dein Feedback",
      body: "Es geht an das Produktteam.",
    },
    failed: {
      title: "Deine Meldung wurde nicht gesendet",
      body: "Bitte versuch es noch einmal. Wenn es weiter nicht klappt, ruf den Support an.",
    },
  },
};

/** What reads differently for a car. Everything else is the same for both. */
const CAR: Record<Lang, Pick<typeof en, "title" | "placeholder" | "picture" | "escalate">> = {
  en: {
    title: "What's wrong with your car?",
    placeholder: "For example: the brakes feel soft",
    picture: "3D model of the car",
    escalate: {
      title: en.escalate.title,
      body: "Your report goes to the front of the line. If you're not sure the car is safe, don't drive on.",
    },
  },
  de: {
    title: "Was stimmt mit deinem Auto nicht?",
    placeholder: "Zum Beispiel: Die Bremsen fühlen sich weich an",
    picture: "3D-Modell des Autos",
    escalate: {
      title: MESSAGES.de.escalate.title,
      body: "Deine Meldung kommt ganz nach vorn. Wenn du nicht sicher bist, ob das Auto sicher ist, fahr nicht weiter.",
    },
  },
};

export const messagesFor = (lang: Lang, kind: Kind): typeof en =>
  kind === "car" ? { ...MESSAGES[lang], ...CAR[lang] } : MESSAGES[lang];
