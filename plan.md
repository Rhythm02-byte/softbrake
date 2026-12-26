# Plan: hands-free voice support for motorcycle riders

Started 2026-11-11. Estimated effort: 3 to 4 working days across the phases below.

## 1. Problem brief

**Who:** riders of a (fictional) connected motorcycle, with the brand's app on their phone.

**Today's problem:** when something goes wrong on the road, the rider has to type a support ticket or wait in a phone queue. They often can't name the faulty part. Safety issues sit in the same queue as billing questions, and an AI sorter alone missed one safety ticket per model in our earlier tests.

**Goal:** the rider describes the problem by voice, hands-free. Within seconds they hear what happens next, see the affected part, and safety issues reach a person straight away.

**Success measures**

| Measure | Target | How it is measured |
|---|---|---|
| Safety tickets escalated | 10 of 10 on the labelled set | Evaluation script over `llm-ticket-triage/eval/tickets.jsonl` through `/api/triage` |
| Time to escalation (typed input) | under 10 s from submit to "connecting you to a person" | Logged timestamps in the evaluation script |
| Time to escalation (voice) | measured and reported, no target yet | Manual test log, 10 spoken scenarios |
| Correct part highlighted | at least 9 of 10 safety tickets | Evaluation script, using the part map below |
| Screen touches after "Talk to support" | 0 | Manual test log |
| Triage service down | ticket still escalated to a person | Unit test plus manual test |

## 2. User flow

1. Rider opens the app and taps **Talk to support**. A short notice explains that voice goes through ElevenLabs and asks for the microphone.
2. The agent greets the rider in German or English and asks what happened.
3. The agent calls `triage_issue` with the rider's description. The app sends it to `/api/triage` and returns category, urgency, safety terms, route and summary to the agent.
4. The app calls `show_part` and the 3D bike highlights the affected part. A status card shows the route.
5. If the route is `escalate`, the agent says a person is being connected and calls `escalate_to_human`. The ticket appears at the top of the support dashboard with the transcript.
6. Otherwise the agent confirms the ticket and tells the rider what happens next.

## 3. Agent tools (client tools)

They are defined in `agent/config.mjs` and must match `src/lib/voice-call.ts`. All three are **blocking**.

| Tool | Parameters | What the app does | Returns to the agent |
|---|---|---|---|
| `triage_issue` | `description` (string) | `POST /api/triage`, creates a ticket | `category`, `urgency`, `safety_terms`, `route`, `summary`, `ticket_id` |
| `show_part` | `part` (one of the part names below) | Highlights the part on the 3D bike | `ok` |
| `escalate_to_human` | `ticket_id`, `reason` | Marks the ticket escalated, shows "connecting you to a person" | `ok` |

The agent's system prompt lives in the repo as `agent/prompt.md`, versioned with the code, and is sent to ElevenLabs by `npm run agent:setup`.

## 4. Part map (3D highlights)

| Triage result | Part object in `bike.glb` |
|---|---|
| safety term `tyres` | `tyre_front`, `tyre_rear` |
| safety term `brakes` | `brake_front`, `brake_rear` |
| safety term `crash or fall detection` | `sensor_unit` |
| safety term `emergency call` or `accident` | `dashboard` |
| category `connectivity` | `telematics_unit` |
| category `navigation` | `dashboard` |
| category `app_bug` | `phone_mount` |
| `account`, `feedback` | no highlight |

## 5. Tech stack

- **App:** Next.js (App Router) with TypeScript and Tailwind CSS. Pin versions at setup and record them in the README.
- **3D:** React Three Fiber and drei, loading `public/models/bike.glb`.
- **Voice:** `@elevenlabs/react`. Public agent for local development; signed URL or conversation token from a server route before anything is shared.
- **Tickets:** SQLite (Node's built-in `node:sqlite` if stable on Node 26, otherwise `better-sqlite3`). Dashboard updates by polling every 2 s first; Server-Sent Events later if needed.
- **Tests:** Vitest for units and API routes; the typed flow in a real browser is covered by `npm run demo`, which stops if a step fails (not in CI, it needs the local model).
- **CI:** GitHub Actions: lint, type check, tests, build.
- **Sorting:** `llm-ticket-triage` running locally on port 8000.

## 6. Phases

### Phase 0: context and plan (2026-11-11)
- [x] Problem brief, success measures, user flow
- [x] `CLAUDE.md` and `plan.md`
- [x] Choose the fictional brand name for the app: Softbrake (2026-12-26)
- [x] `git init`, `.gitignore`, first commit, GitHub repository

### Phase 1: scaffold (half a day)
- [x] Update `llm-ticket-triage`: switch to `main` and pull
- [x] Create the Next.js app with TypeScript, Tailwind, ESLint
- [x] Add Vitest, a first passing test, and GitHub Actions CI
- [x] `.env.example` with `TRIAGE_URL`, `ELEVENLABS_AGENT_ID`, `ELEVENLABS_API_KEY`
- [x] Fill in the Commands section of `CLAUDE.md`

### Phase 2: the 3D bike (half a day, Blender via MCP)
- [x] Model a stylised motorcycle in `blender/bike.blend` with every part from the part map as a named object
- [x] Simple materials; check the polygon count stays web-friendly
- [x] Export `public/models/bike.glb`
- [x] `BikeViewer` component: orbit view, `highlight(parts)` with a glow or colour pulse, accessible fallback text
- [x] Test: every name in the part map exists in the `.glb`
- [x] Camera turns to the affected part by itself, so the rider never has to touch the screen
- Result (2026-12-25): 22 objects, about 32,000 triangles, 891 KB. Rebuild with `blender/build_bike.py`; preview every highlight at `/bike`.

### Phase 3: rider screen with typed input (half a day)
- [x] `/api/triage` route: forwards to the triage service, 15 s timeout, fail-safe escalation on error
- [x] Routing rule in TypeScript plus a test that matches `routing.py` cases (done in Phase 1 as the first test)
- [x] Part map in code plus tests (done in Phase 2: `src/lib/parts.json`)
- [x] Rider screen (mobile-first): text box, status card, 3D bike, route shown in plain words
- [x] Tickets saved to SQLite
- [x] Rider screen in German and English, following the browser's language
- [x] If a ticket can't be saved or sent, the rider is told so and keeps their text
- Result (2026-12-25, Llama 3.1 8B): all 10 safety and high-urgency tickets from the labelled set escalated, 9 of them in 2.4 to 3.4 s. The first took 11.1 s because the model was still loading, which misses the 10 s target: warm the model up before a demo. Full evaluation is Phase 6.

### Phase 4: voice agent (one day)
- [x] Agent setup as code: `agent/prompt.md` and `agent/config.mjs`, sent to ElevenLabs by `npm run agent:setup`. Checked against ElevenLabs' published API schema on 2026-12-25.
- [x] The three client tools, blocking, with a test that the agent's tools match the app's (`src/lib/voice-call.ts`)
- [x] Voice call in the rider screen, with the notice above the button, so one tap starts the call
- [x] Conversation token from a server route from the start (`/api/voice/session`), so the agent is never public
- [x] If a call ends before the agent filed a report, the app files the rider's words itself
- [x] Typed fallback: the text box from Phase 3. It skips the agent, so it works without ElevenLabs and uses no minutes.
- [x] EU data residency: Enterprise plans only, so not available here
- [x] Create the ElevenLabs account and API key, add the key to `.env.local`, run `npm run agent:setup`
- [x] First real call, in English (2026-12-25): "My front brakes feel soft" reached a person 4.1 s after the sentence was finished. The call took 53 s and 799 credits.
- [x] Fixed after that call: the agent refused a complaint about a hard seat instead of filing it, and the part the rider named was replaced by both brakes when triage answered
- [x] A line that moves with the rider's and the assistant's voice, so the rider sees the call is alive
- [x] Real call in German (2026-12-25): a soft front brake reached a person 3.0 s after the sentence, and a hard seat was filed as feedback in the same call. 67 s, 1,062 credits.
- [x] Fixed after that call: the agent said "Fahr vorsichtig" after a brake report, and called seat feedback something for the app team
- [x] The assistant is called Nico and still says it is an AI. It asks for the vehicle and its year; both are saved with the report. A problem is filed first, even without the vehicle.
- [x] Third real call, in English (2026-12-25): "My wheels feel weak", on a BMW R 1300 GS, reached a person 3.1 s after the sentence. No part was highlighted, because "wheels" is not a safety word. The rider then asked which part to buy, and the agent could not say.
- [x] Real vehicle names allowed as plain text. `src/lib/real-bikes.ts` recognises the five most registered motorcycles in Germany and gives the type of our own model
- [x] Models for the types adventure and naked
- [ ] A general model for the type sport. Only the CBR 650 R and the 675 SR-R have one
- [x] When the rider names a bike, the name appears over the picture. The picture switches to the closest of our models, for motorcycles and cars (`src/lib/vehicle-match.ts`); an unknown name changes nothing
- [x] Parts database for the five bikes (`src/lib/bike-parts.json`), shown under the 3D bike, and the voice tool `find_parts`. Every number has its catalogue page. Not covered: BMW rear wheel bolts and tyres, Honda tyres and chain
- [x] A 3D model for each of the five bikes (`blender/build_top_bikes.py`). Clicking a part on it shows its number and an eBay search
- [ ] Try a parts question in a real call
- [x] A full 360° view: the rider turns the vehicle freely, as in Blender, but not from below
- [ ] One more real call that asks for a person. Listen for the goodbye too.

### Phase 5: support dashboard (half a day)
- [x] `/dashboard`: live ticket list, escalated tickets first, then by urgency
- [x] Ticket detail: transcript, summary, category, urgency, safety terms, part, timestamps
- [x] Status changes: escalated → picked up → resolved
- [x] Two people can't pick up the same ticket, and mistakes can be undone (put back, reopen)
- [x] The transcript is saved during the call, after every sentence
- [x] A clear warning when the dashboard stops updating
- Result (2026-12-25): a new report appeared 0.8 s after it was saved. Transcripts were tested with invented lines, not with a real call.

### Phase 6: evaluation (half a day)
- [x] Script: send the 30 labelled tickets through `/api/triage`; record route, part and time per ticket; write `eval/results.md` (`npm run eval`)
- [x] Voice log prepared: scenarios and steps in `eval/voice-log.md`, call times measured by the app (`npm run voice:times`)
- [ ] Manual voice log: 10 spoken scenarios (5 German, 5 English), including 4 safety cases; record time to escalation and screen touches
- [x] Test with the triage service stopped, and with it hanging: tickets still escalate and are saved
- Result (2026-12-25, Llama 3.1 8B): all 10 urgent tickets reached a person (slowest 5.2 s), and all 10 had the right parts, 3 of them correctly none. Route correct for 27 of 30; the 3 others went to a person without need. Same routes and parts in two runs. Details: `eval/results.md`. The spoken calls are still open.

### Phase 6b: motorcycles and cars (2026-12-25)
- [x] Seven more vehicles with the same part names (`blender/build_vehicles.py`, sources in `blender/vehicles.md`)
- [x] Twenty more types that are common in Germany (`blender/build_fleet.py`, list in `blender/vehicles.md`)
- [x] Switch between motorcycle and car, with car texts, labels and camera angles
- [x] Save the chosen vehicle on the ticket and tell the voice agent
- [x] The five exact bikes and the 20 types together. Exact names come first, from `src/lib/real-bikes.ts`, for the picture and the parts list
- [ ] Safety words for cars in `llm-ticket-triage`: the list was written for motorcycles, so words such as airbag, seat belt or steering are not in it

### Phase 7: demo and README (half a day)
- [x] README: problem, flow, GIF, results table, privacy note, rider-safety note, limits
- [x] Recording of the typed flow, made by a script so it can be redone after a design change (`npm run demo`)
- [x] Feature tour as a video, made by a script (`npm run demo:video`): vehicles, turning, parts, a typed report, dashboard
- [ ] Short demo video of the voice agent: one safety call, one normal call
- [ ] Optional: Higgsfield clips for the demo video and landing visuals (see section 7)
- [x] Add the project to `Scheduled_Projects.md`
- [ ] After the first real calls: fill in `eval/voice-log.md`, then update the status, results and limits in the README

## 7. Decisions still open

- **Higgsfield (images and video):** possible for concept art of the bike before Phase 2 and for a short intro clip in the demo video. It does not replace ElevenLabs (live voice) or Blender (named, highlightable parts). Needs an account and credits: Free includes no monthly credits, Starter is $19/month for 270 (checked 2026-12-25). Label its output as AI-generated and never present it as footage of the app.
- **Real phone calls** (for example via Twilio) are out of scope for now; possible later extension.

## 8. Risks and limits

- **Front or rear comes from a word list:** the triage service only reports "brakes" or "tyres". The app marks one end if the rider's words clearly name it (`src/lib/which-end.ts`). Misspelled or unusual wording marks both.
- **Wrong part for unusual wording:** "nothing happens when I pull the front lever" reaches a person, but the app highlights the connection unit, because the sentence never says "brake". On a call the agent can correct it with `show_part`; typed reports can't.
- **No login on the dashboard:** anyone who can open the app can read and change tickets, including others on the same Wi-Fi. Fine for invented test data on your own machine. Add a login before putting the app online.
- **Cloud voice:** voice and transcripts leave the machine. Stated in the UI and README; invented test data only.
- **ElevenLabs costs:** the free plan has 15 call minutes a month; the language model is billed separately from the same credits (checked 2026-12-25). Calls are capped at 3 minutes, 20 a day, one at a time. Use typed mode for most development.
- **Closing the page during a call:** the app sends the rider's words if nothing is filed yet, but without the vehicle or the transcript. Tested without a real call. If the browser crashes or the phone is offline, an unfiled report is lost. Hanging up or losing the connection is covered.
- **Local model speed:** median 2.5 s per ticket on the triage service. The agent should say a short holding line ("one moment, I'm checking that") while waiting.
- **Keyword safety net:** misses misspellings and unknown phrasings (documented in `llm-ticket-triage`). The manual voice log should include at least one unusual phrasing.
- **Not for use while riding:** the app is for use when stopped or through a helmet intercom.

## Sources

- Higgsfield pricing: https://higgsfield.ai/blog/higgsfield-pricing-explained and CLI: https://higgsfield.ai/cli (checked 2026-12-25)
- ElevenLabs React SDK: https://elevenlabs.io/docs/eleven-agents/libraries/react (checked 2026-11-11)
- ElevenLabs client tools: https://elevenlabs.io/docs/eleven-agents/customization/tools/client-tools
- Triage service and labelled tickets: `../llm-ticket-triage`

## Real vehicles only (26 December 2026)

- [x] The 28 general types are removed. Ten vehicles were left: the five motorcycles, and the five most registered cars in Germany in 2026 (VW Golf 8, T-Roc, Tiguan, Mercedes GLC, BMW X1)
- [x] Cars have parts to click too: headlight, brakes, tyres and oil filter
- [x] A chosen part is shown close up with its main spec. The parts list is on the right, above the question
- [x] Model years 2021 to 2026: a list per version, chosen by the year. In 2022 (GLC, X1), 2024 (Tiguan) and 2025 (T-Roc) two versions were sold, so the app asks which
- [x] Five more motorcycles, each with its own 3D model and parts: Vespa GTS 310, Yamaha MT-07, Honda CB 750 Hornet, Yamaha Ténéré 700, CFMoto 450 MT. In total 25 lists, 250 numbers
- [x] Five more cars, each with its own 3D model and parts: Opel Corsa, BMW X3, Audi A6, Tesla Model Y, Skoda Elroq. The two electric cars have no oil filter. In total 33 lists, 320 numbers. In 2024 (X3) and 2025 (A6, Model Y) two versions were sold, so the app asks which
- [ ] Not covered on the new cars: Corsa Electric, BMW iX3 and X3 M, Audi A6 e-tron, allroad, S6 and RS 6
- [ ] Missing numbers on the new cars: all tyres. New BMW X3 (G45): everything but the rear pads without the M package. Previous X3: oil filter of the six-cylinders, left headlight. Audi A6: headlights, oil filter of the 2.0 TFSI, front brakes of the new one. Corsa: left headlight, LED headlight, rear drums. Elroq: headlight, rear drums
- [ ] Not covered on the new motorcycles: Vespa, MT-07 and Ténéré 2026, Hornet 2025 and 2026, 450 MT 2024 and 2025, the MT-07 Y-AMT and the special Ténérés (Rally, World Raid, Extreme, Explore)
- [ ] Missing years: Honda CBR 650 R and Kawasaki Z 650 for 2026. The catalogues for the BMW R 1300 GS and the CFMoto 675 SR-R name no year
- [ ] Missing numbers: all car tyres, headlights of the Tiguan, GLC, X1 and new T-Roc, brakes of the new T-Roc, BMW X1 discs and the oil filter of the new X1, Honda headlight for 2023, rear axles of the Yamahas, tyres of the MT-07 before 2025 and the Ténéré (only the rear one for 2021 and 2022 is there)
