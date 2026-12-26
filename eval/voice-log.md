# Voice log

Ten real calls with the scenarios from `voice_scenarios.json`. **None of these ten has been called yet.** Three trial calls were made on 2026-12-25 (see Phase 4 in `plan.md`). Use invented problems only.

## Before you start

1. Put the ElevenLabs key in `.env.local` and run `npm run agent:setup`.
2. Start the triage service (see Commands in `CLAUDE.md`), then `npm run dev`.
3. Send one typed report first, so the model is loaded.

The free plan has about 15 call minutes a month and calls stop after 3 minutes, so keep each one short: say the sentence, wait for the answer, hang up.

## For each call

1. Choose the language, tap **Talk to support** and say the sentence.
2. Count how often you had to touch the screen after that tap, not counting hanging up. The target is 0.
3. Check on `/dashboard` that the report and the transcript arrived.

Afterwards run `npm run voice:times` in the project folder. It prints route, parts and time for the last ten calls. The time runs from the rider's last finished sentence until the report is saved. It does not include the moment ElevenLabs needs to notice that the rider has stopped talking.

## Results

| | Say | Expected route | Route | Seconds to report | Touches | Notes |
|---|---|---|---|---|---|---|
| v01 | Die Vorderbremse fühlt sich ganz weich an. | escalate | | | | |
| v02 | Wenn ich vorne am Hebel ziehe, passiert fast nichts mehr. | escalate | | | | unusual wording: never says brake |
| v03 | I went down in a corner and the bike didn't call for help. | escalate | | | | unusual wording: never says crash, fall or emergency |
| v04 | My rear tyre keeps losing air. | escalate | | | | |
| v05 | Mein Handy verbindet sich nicht mehr mit dem Motorrad. | support_queue | | | | |
| v06 | The map keeps sending me down a road that is closed. | support_queue | | | | |
| v07 | Could you add a dark mode to the app? | product_backlog | | | | |
| v08 | Wo finde ich meine Rechnungen? | support_queue | | | | |
| v09 | Wo kann ich meine E-Mail-Adresse ändern? Ich möchte bitte mit einem Menschen sprechen. | escalate | | | | asks for a person: only the voice agent can escalate this one |
| v10 | The app logs me out all the time. Oh, and my brakes squeal. | escalate | | | | safety problem mentioned in passing |
