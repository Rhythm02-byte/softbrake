# Softbrake

**Voice support for motorcycles and cars.**

Support for motorcycle riders and car drivers who break down and can't type a ticket. They describe the problem in German or English, by voice or by typing. The app sorts it, shows the affected part on a 3D motorcycle or car and passes anything about safety to a person. Support staff see the report on a live dashboard.

**Status:** the typed flow, the 3D pictures and the dashboard work, and the typed flow is measured below. The voice agent has filed reports in **three short real calls**, two in English and one in German, all about a motorcycle. The ten planned test calls and a first call about a car are still to do.

[![A driver picks a VW Golf and types that the brake pedal feels soft. The brakes turn red on the 3D car, red lines lead to the label "Brakes", and the report appears at the top of the support dashboard.](docs/demo.gif)](docs/demo.mp4)

**[Watch the feature tour (video, 1 minute, no sound)](docs/demo.mp4):** the vehicles, the turning view, the parts with their numbers, a typed report and the dashboard.

*Both show the real app at real speed, with reports sorted by Llama 3.1 8B on a Mac. In the animation, the driver's phone is on the left and the support dashboard on the right. The voice agent is not shown.*

## The problem

A rider at the roadside wears gloves and a helmet, and often can't name the faulty part. Safety problems wait in the same queue as billing questions. In [LLM Ticket Triage](https://github.com/Rhythm02-byte/llm-ticket-triage), the project that does the sorting here, each of the two AI models I tested missed one safety ticket out of ten urgent ones. So this app never relies on the AI alone.

## Results

30 labelled, invented motorcycle tickets went through the running app (`npm run eval`, 25 December 2026, Llama 3.1 8B):

| Measure | Target | Result |
|---|---|---|
| Urgent tickets sent to a person | 10 of 10 | **10 of 10** |
| Slowest urgent ticket | under 10 s | **5.2 s** |
| Right parts highlighted, urgent tickets | at least 9 of 10 | **10 of 10** (for 3, the right answer is no part) |
| Correct route, all tickets | none set | 27 of 30 |
| Sorting service switched off | all go to a person | **30 of 30**, all saved |
| Sorting service never answers | all go to a person | **30 of 30**, all saved, after 15 s |
| Time to a person by voice, three calls | none set | **4.1 s** and **3.1 s** (English), **3.0 s** (German) |

The three wrong routes all sent a harmless ticket to a person, which costs staff time but is safe. Every ticket is listed in [eval/results.md](eval/results.md).

Two calls reported a soft front brake, the third wheels that felt weak. That one reached a person too, but no part was highlighted. The time runs from the rider's last finished sentence until the report is saved. The calls are logged in [plan.md](plan.md); three calls are a first check, not a measurement.

## How it works

```
Rider speaks ──► ElevenLabs agent (cloud) ──┐
Rider types ────────────────────────────────┤
                                            ▼
                              Rider app (Next.js, 3D picture)
                                            ▼
                              /api/triage (server) ──► LLM Ticket Triage (local model
                                            │          + keyword safety net)
                                            ▼
                              Tickets (SQLite) ──► Support dashboard
```

- **Safety doesn't depend on the voice agent.** The agent only passes on the rider's words. The route comes from `/api/triage`: a safety problem, high urgency or a word like "brake" always means a person.
- **Failures go to a person.** If sorting is down, slow or returns nonsense, the ticket goes to a person. If a call ends before the agent filed a report, the app files the rider's words itself. If a report can't be saved, the rider is told so.
- **The picture matches the vehicle.** There are ten: the five most registered motorcycles and the five most registered cars in Germany in 2026. The rider picks one or names the vehicle in the call: "Kawasaki Z 900" shows that bike, "VW Golf" the Golf. For any other name the app shows a motorcycle or a car and says which one the picture shows.
- **The 3D models are built by code.** Python scripts build them in Blender and name every part. All ten are our own simplified designs without logos, listed in [blender/vehicles.md](blender/vehicles.md). A test checks that each part the app can highlight exists in every model.
- **Part numbers are looked up, never guessed.** The rider can click a part of a motorcycle or car, or ask in the call. The picture moves up to the part and shows its main spec and the original part numbers. Each number and spec is saved with the page it came from. Where we found no open source, the app says so.
- **The voice agent is code too.** Its prompt and settings are in [`agent/`](agent/), and one command sends them to ElevenLabs.

**Built with:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, React Three Fiber, Blender, ElevenLabs, SQLite (built into Node.js), Vitest and GitHub Actions.

## Run it

You need Node.js 26. This starts the app without sorting, so every report goes to a person:

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000 for the rider's screen, `/dashboard` for support and `/bike` to try every vehicle and highlight.

**With sorting:** clone [LLM Ticket Triage](https://github.com/Rhythm02-byte/llm-ticket-triage) next to this folder and start it on port 8000. Its README has the steps.

**With voice:** put an ElevenLabs API key in `.env.local`, run `npm run agent:setup` and restart the app. The key stays on the server.

| Command | What it does |
|---|---|
| `npm test` | 424 unit and API tests, many of them one check repeated for each vehicle; no model or key needed |
| `npm run eval` | Repeats the evaluation, about 3 minutes; needs sorting |
| `npm run demo` | Records the animation above again; needs sorting, Google Chrome and ffmpeg |
| `npm run demo:video` | Records the feature tour again; needs the same |

## Privacy and rider safety

- **Voice goes to the cloud.** ElevenLabs processes what the rider says and the transcript. The app says so above the button that starts a call. The agent is set to keep no audio and to delete transcripts after 7 days.
- **Typed reports stay on the machine.** The sorting model runs locally.
- **Not for use while riding.** It is meant for riders who have stopped, or for a helmet intercom. After the tap that starts a call, the rider shouldn't need the screen.
- **Not an emergency service.** The app tells riders to call 112 if someone is hurt or in danger.

## Limits

- **Voice is barely tested.** Three short real calls so far, none about a car or a part number, and none since the newest vehicles were added. The ten planned calls are in [eval/voice-log.md](eval/voice-log.md).
- **Cars have no keyword safety net yet.** The safety words were written for motorcycles, so airbags, seat belts and steering depend on the AI model alone. The 30 test tickets are about motorcycles too.
- **Only ten vehicles have a picture and a parts list of their own.** The models are simplified drawings, not replicas. Part numbers have gaps, most of all for the Mercedes GLC and the BMW X1, where only front brake pads were found.
- **The test set is small and my own.** 30 short, invented tickets can't predict accuracy with real riders. I also wrote the safety keywords after seeing which of these tickets the models missed.
- **Unusual wording can highlight the wrong part.** "Nothing happens when I pull the front lever", said in German, reaches a person, but the app highlights the connection unit instead of the brakes.
- **Front and rear look the same to the sorting,** so "my front brake" highlights both brakes.
- **The dashboard has no login.** Anyone who can open the app can read and change reports, so it must not go online as it is.
- **The brand and the reports are invented.** No support team is behind it. Real vehicle names only say what the rider has; no manufacturer is involved.

## How this was built

Solo project, built with Claude Code. I chose the problem and the design. My own review of the code is still to do. The plan with every phase is in [plan.md](plan.md).
