# DESIGN.md

Direction: **Workshop Manual**, chosen 2026-12-25. This file wins over the default design rules in the main `Projects/CLAUDE.md`. The product rules in this project's `CLAUDE.md` (fail safe, invented brand, no touching the screen after the call starts) win over this file.

## Idea

One sentence: Your bike is a page in its own repair manual, and the manual points at the problem.

Three feeling words: calm, mechanical, trustworthy.

The one memorable moment: the rider says "my front brake feels soft", the camera turns to the brakes, and a thin red line draws from the part to its printed label.

Who it is for: riders who have stopped with a problem, and recruiters watching the demo.

The one action: **Talk to support**. Typing is the fallback and looks quieter.

Name: **Softbrake**, chosen 2026-12-26, after the first problem a caller reported: a soft front brake. Always one word with a capital S. There is no logo.

## References

No websites chosen yet. Add up to three here when you find them.

| Source | What we take from it | What we leave |
|------|----------------------|---------------|
| Printed motorcycle repair manuals | Part drawings, thin leader lines, labels next to the part | Dense tables, tiny print, aged-paper effects |

## Type

Display typeface: Barlow Condensed, 600. Narrow, so long German headlines fit on a phone. Plain and technical, like lettering on machine parts.

Body typeface: Barlow, 400 and 600.

Load both with `next/font/google`, which hosts the files with the app, so riders' browsers do not contact Google.

| Style | Mobile / desktop (px) | Line height | Letter spacing | Used for |
|---|---|---|---|---|
| Status | 44 / 72 | 1.0 | -0.01em | What happens next: "A person is taking over" |
| Headline | 36 / 56 | 1.05 | -0.01em | "What's wrong with your bike?" |
| Part label | 24 / 28 | 1.15 | 0 | The label at the end of the red line |
| Action | 22 / 22 | 1.2 | 0 | Talk to support |
| Body | 18 / 18 | 1.5 | 0 | Everything the rider reads |
| Note | 16 / 16 | 1.45 | 0 | Privacy and demo notices. Nothing is smaller than this |

Status, Headline, Part label and Action use Barlow Condensed. Body and Note use Barlow. Sentence case everywhere, no all-caps labels.

## Color

| Role | Hex | Used for |
|------|-----|----------|
| Background | `#F3F5F2` | The page, and the area behind the bike |
| Text | `#16211F` | Text and part drawing lines |
| Quiet text | `#4A5753` | Notes |
| Accent | `#0E625A` | The talk button, focus ring, normal "with support" status. Also the part a rider looks up, with its line and name; red stays for the part a report is about |
| Alert | `#C4281B` | Only the affected part, its line and label, escalation, and a failed send |
| Border | `#C9D0CC` | Decorative dividing lines |
| Control border | `#6F7C78` | Text field outline |

- Text on Accent or Alert is `#F3F5F2`.
- Red always comes with words, never as the only signal.
- Light theme only: paper is the idea, and it reads better in daylight. Remove the current dark-mode colors.
- The bike's highlight color changes from `#ff3b1f` to Alert.

## Layout

Grid and max width: 12 columns, 1360px maximum, 24px gaps. Side margins are 20px on mobile and 48px on desktop.

- **Mobile (from 360px):** bike on top at about 40% of the screen height, then headline, talk button, privacy note, typed fallback. The talk button is visible without scrolling at 390 x 844.
- **Desktop (from 1024px):** bike across 8 columns, conversation in a 4-column margin beside it, separated by one thin line.
- The bike sits directly on the page: no box, no rounded frame.
- During a call the typed form is hidden. Only the bike, the status and "End call" remain.
- The 112 notice stays visible in every state.

Spacing scale (px): 4, 8, 12, 20, 32, 48, 80. Small gaps inside a group, 32 or more between groups.

Corner radius: 2px on buttons and fields, 0 elsewhere.

Where we deliberately break the grid: the red line and its label cross from the bike into the conversation margin on desktop. On mobile, the label sits under the bike and the line runs down to it.

## Motion

Easing and durations: `cubic-bezier(0.2, 0, 0, 1)`. 150ms for button states, 700ms for the camera, 400ms for the line.

What moves, and why:

1. The camera turns to the affected part, so the rider sees where to look.
2. Then the red line draws from the part to its label. The label itself is there from the start, so the information never waits for the line.
3. While the call is listening or speaking, one small level indicator moves, so the rider knows it is working.

The status text appears immediately. It never waits for the camera or the line.

What never moves: text, the page background, and the bike when nothing is happening (no idle spinning).

With `prefers-reduced-motion`: the camera jumps, the line appears at once, and the highlight does not pulse.

## Images and 3D

Style: our own Blender models (`public/models/`). No stock photos. Each vehicle has its own calm paint colour with a light varnish (`paint` in `src/lib/vehicles.ts`), so they are easy to tell apart. Never red, which marks the affected part, and never a maker's signature colour, such as a bright green Kawasaki.

Clicking a part looks it up: the picture moves up to it, with its name and main spec below and the part numbers under the picture. The parts list on the right does the same as a click. On desktop it sits above the question, "What's wrong with your bike?"; on phones it follows the conversation, so that the talk button stays in reach. What hides a part (fairing, exhaust pipes) comes off while it is looked up.

Choosing a vehicle: "Motorcycle" and "Car" as plain underlined words, like the language switch, with the model in a list beside them. They lie over the top of the picture and disappear during a call and once a report is sent.

Cars: the rims come off to show the brakes, the windows to show the dashboard, and the body fades to show the oil filter, as in a manual's cutaway drawing.

Lighting and camera angle: soft, even studio light with one quiet contact shadow. Starting view is front three-quarter, showing the exhaust side.

The whole vehicle stays in the picture in every view, on every screen shape (`src/lib/framing.ts` works out the distance). The exception is a part the rider looks up, which is shown close up. Zooming out stops when the vehicle is a little under half its normal size.

Turning: the vehicle turns all the way round, and can be seen from above, down to ground level but not from below. Drag it, or swipe with two fingers on a trackpad, as in Blender; a pinch or a mouse wheel zooms. The arrows under the picture turn it an eighth of a round, for keyboards and for hands that cannot drag. On phones they move to the top of the picture while a report marks a part, so that they never cover the red line. "Drag to turn it" stands between them until a part is marked. While it turns, the camera keeps the whole vehicle in the picture and the rider's own zoom. A new part always turns it the short way round. Close to a part, the camera stays outside the vehicle; of a car's left and right brake, tyre or headlight, it follows the one on the side the rider looks at.

Highlight: the affected part turns red and the rest of the bike stays as it is. If the rider's words clearly name one end, only that part is marked: "Front brake". Otherwise brakes and tyres get one line each to front and rear, and the label says "Brakes", because sorting cannot tell them apart.

Fallback: a still render of the same view while the model loads (`public/stills/`, made by `npm run stills`), plus the existing text if 3D is unavailable.

Sources: `blender/build_top_bikes.py` and `blender/build_fleet.py`. Change the scripts, not only the models.

## States to design

| State | What the rider sees |
|---|---|
| Ready | Whole bike, headline, talk button |
| Connecting | Button becomes a plain status line |
| Listening / speaking | Level indicator and a word for the state |
| Checking | "One moment, I'm checking that…" |
| Escalated | Red status, red line to the part, what to do now |
| With support / feedback | Teal status. Red only on the affected part and its label |
| Failed | Red status, the rider's text is kept, how to try again |
| Microphone blocked | What happened, and the typed form |

Escalated without a known part: show the red status and the whole bike. Never guess a part.

## Never on this site

- Real manufacturers' logos or signature looks. Their vehicle names appear only as plain text, in our own typeface
- Aged paper, coffee stains, blueprint grids, fake part numbers or invented measurements
- Carbon fibre, chrome, flames, speed lines or neon
- Red used as decoration
- Cards, pill buttons, shadows on interface elements
- Anything that asks the rider to touch the screen after the call starts
- Invented response times, testimonials or customer numbers
