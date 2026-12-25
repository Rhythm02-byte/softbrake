// Everything the rider reads, in both languages.

export type Lang = "en" | "de";

const en = {
  title: "What's wrong with your bike?",
  intro: "Describe it in your own words, in German or English.",
  placeholder: "For example: the front brake feels soft",
  inputLabel: "Your problem",
  send: "Send",
  sending: "One moment, I'm checking that…",
  another: "Report another problem",
  affected: "Affected",
  bikePicture: "3D model of the motorcycle",
  noPicture: "The 3D picture can't be shown on this device.",
  emergency: "Someone hurt or in danger? Call 112.",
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
    body: "It goes to the team that develops the app.",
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
    send: "Senden",
    sending: "Einen Moment, ich prüfe das…",
    another: "Weiteres Problem melden",
    affected: "Betroffen",
    bikePicture: "3D-Modell des Motorrads",
    noPicture: "Das 3D-Bild kann auf diesem Gerät nicht angezeigt werden.",
    emergency: "Jemand ist verletzt oder in Gefahr? Ruf die 112 an.",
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
      body: "Es geht an das Team, das die App entwickelt.",
    },
    failed: {
      title: "Deine Meldung wurde nicht gesendet",
      body: "Bitte versuch es noch einmal. Wenn es weiter nicht klappt, ruf den Support an.",
    },
  },
};
