# Softbrake

Voice support for motorcycles and cars. Called Rider Voice Support until 2026-12-26.

A hands-free voice support agent for motorcycle riders. The rider speaks a problem (German or English); a voice agent sorts it and escalates safety issues to a person within seconds. The app highlights the affected part on a 3D motorcycle while the rider talks. Support staff see a live ticket dashboard.

The plan, phases and progress are in [plan.md](plan.md). Read it before starting work and tick off tasks as they are done.

## The customer problem

- A rider at the roadside can't type a support ticket, and often can't name the faulty part.
- Safety problems (brakes, tyres, crash detection, emergency call) must reach a person fast. In `llm-ticket-triage`, both local models on their own missed one safety ticket each. The keyword safety net fixed that, and this project must keep it.
- Success is measured, not claimed: time to escalation, safety tickets caught, whether the rider ever had to touch the screen.

## Architecture

```
Rider (voice) ──► ElevenLabs agent (cloud) ──client tools──► Rider app (Next.js, browser)
                                                               │  3D bike (React Three Fiber, models from Blender)
                                                               ▼
                                                 /api/triage (Next.js route, server side)
                                                               ▼
                                     llm-ticket-triage FastAPI (local, Ollama) ── category, urgency, safety_terms
                                                               ▼
                                                 Ticket store ──► Support dashboard (Next.js)
```

- **Voice:** ElevenLabs agent via `@elevenlabs/react` (`ConversationProvider`, `useConversation`, client tools). Client tools must be *blocking* (`expects_response`), otherwise the agent does not wait for their result. Tool names and parameters in `agent/config.mjs` must match `src/lib/voice-call.ts`; a test checks the names.
- **Sorting:** the existing service in `../llm-ticket-triage` (`POST /triage {text}` returns `category`, `urgency`, `language`, `summary`, `safety_terms`, `model`, `latency_ms`; `GET /health`). It has no CORS, so the browser never calls it directly: always go through the Next.js route `/api/triage`.
- **Routing rule:** same as `llm-ticket-triage/src/triage/routing.py`. `escalate` if category is `safety`, urgency is `high`, or `safety_terms` is non-empty; `product_backlog` for `feedback`; otherwise `support_queue`. Keep the TypeScript copy in sync, and keep a test that checks both agree.
- **3D:** twenty stylised motorcycles, scooters and cars, built in Blender by the scripts in `blender/` and exported to `public/models/`. Every part the app can highlight is a separate, named object (see the part map in plan.md).

## Rules

- **Fail safe.** If the triage service is down, slow (over 15 s) or returns an error, escalate to a person. Never drop a ticket and never route it to a queue by default.
- **Brands.** The support brand and its app are invented, as in `llm-ticket-triage`. Real motorcycle and car names are allowed only as plain text that says which vehicle the rider has, for example "BMW R 1300 GS" (decided 2026-12-25). Never use real logos, real app names or copies of a real design, and never suggest that a manufacturer is involved: the 3D models are our own designs, by type.
- **Secrets stay on the server.** `ELEVENLABS_API_KEY` lives only in `.env.local` (git-ignored) and is used only in server routes, for example to create a signed URL or conversation token. Never import it in client code. Commit `.env.example` with empty values.
- **Privacy is stated.** Voice and transcripts go through ElevenLabs' cloud; sorting stays local. Say so in the UI before the microphone starts, and in the README. Use invented test data only.
- **Rider safety.** The app must never require screen interaction after the conversation starts. The README says it is meant for use when stopped or through a helmet intercom, not for looking at while riding.
- **Measure, then claim.** Numbers in the README come from a script or a written test log in the repo.

## Where things are

- `src/lib/triage.ts`: calls the triage service and holds the fail-safe. `src/app/api/triage/route.ts` saves the ticket and replies.
- `src/lib/tickets.ts`: SQLite store (`data/tickets.db`, git-ignored; override with `TICKETS_DB`).
- `agent/`: the voice agent's prompt and settings. After any change run `npm run agent:setup`; don't edit the agent in the ElevenLabs dashboard, the next run overwrites it.
- `src/lib/voice-call.ts`: what a call can do in the app, and the fail-safe that files a report if the agent didn't. `src/components/VoiceCall.tsx` connects it to ElevenLabs.
- The assistant is called Nico. Its greeting must keep saying it is an AI (a test checks this).
- `src/app/dashboard/`: the support dashboard, in English only, refreshed every 2 s. `src/lib/ticket.ts` holds the ticket type and the allowed status changes.
- `eval/`: hand-written expectations, scoring, `results.md` (written by `npm run eval`, never by hand) and `voice-log.md` (filled in by hand after real calls).
- `README.md`: for visitors. Its numbers come from `eval/results.md`; update both together. After a change to the look, run `npm run demo` and `npm run demo:video`.
- `src/lib/messages.ts`: every text the rider reads, in German and English. Add both languages together.
- `src/components/RiderScreen.tsx`, `BikeViewer.tsx`: the rider's screen.
- `src/lib/vehicles.ts`: the motorcycles and cars the picture can show, chosen in `VehiclePicker.tsx`. Sources, licences and how to add one: `blender/vehicles.md`.
- `src/lib/vehicle-match.ts`: which of them to show for a real name the rider says, such as "VW Golf". After adding a model, add its name to `src/lib/real-vehicles.ts` and run `npm run stills`.

- `src/lib/vehicle-parts.json`: original part numbers and main specs for the twenty vehicles, one list per version since 2021 (the one in the picture first), shown by `PartsList.tsx`, by clicking the model, and by the voice tool `find_parts`. Read every number and spec from an open catalogue page and save that page as its `source`. Never guess one, and don't read shops that block automated access.
- `scripts/patch_elevenlabs.mjs`: fixes an error in the ElevenLabs library after every `npm install`.

## Working with Blender

- Blender must be running with the MCP add-on server started (`localhost:9876`). Check with `lsof -nP -iTCP:9876 -sTCP:LISTEN`.
- Build in a dedicated file, `blender/bike.blend`, not the user's other scenes. Name objects exactly as in the part map. Save after each step.
- `blender/build_bike.py` made the first bike, which the app no longer shows. The other scripts still use its helpers. Change the script, not only the `.blend`, because a rebuild replaces everything in the `Bike` collection.
- The ten bikes come from `blender/build_top_bikes.py`, the ten cars from `blender/build_fleet.py`, run in the background (command at its top). Each needs the objects in `SPOTS` (`src/lib/vehicle-parts.ts`), so that riders can click them.
- Export with the glTF exporter to `public/models/`. Apply modifiers on export, keep object names.
- The user is a Blender beginner and prefers to watch while Claude builds: explain each step in plain words and show a screenshot.

## Commands

```bash
# Triage service (in ../llm-ticket-triage)
ollama serve                                               # if not already running
PYTHONPATH=src uvicorn triage.app:app --port 8000          # conda env: triage

# This app
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
npm test                     # unit tests (Vitest)
npm run lint
npm run typecheck
npm run build
npm run test:browsers        # five browsers and phones, about 2 minutes. GitHub runs only Chromium, without a graphics card
npm run eval                 # 30 labelled tickets through the app, about 2 minutes; needs the triage service
npm run demo                 # record docs/demo.gif again; needs the triage service, Chrome and ffmpeg
npm run demo:video           # record docs/demo.mp4, the feature tour, again; needs the same
npm run stills               # render public/stills/ again, after a change to a model, paint, light or first view; needs Chrome
npm run voice:times          # latest voice calls with their times, for eval/voice-log.md
npm run agent:setup          # create or update the ElevenLabs agent (needs the API key)

# After any change to routing.py: refresh the cases the routing test checks against
PYTHONPATH=../llm-ticket-triage/src python3 scripts/export_routing_cases.py
```

## Related work

- `../llm-ticket-triage`: the sorting service, safety net and 30 labelled tickets (`eval/tickets.jsonl`) reused for evaluation.
- `../in-car-assistant-eval`: rule-based scoring approach for the evaluation.
- `~/Documents/Blender/`: earlier Blender practice files (bridge, cathedral).
