# Backlog

Draft from 26 December 2026, from reading the code on `main` (`e4ad314`). Nothing here is started. Delete what you don't want, then work from top to bottom.

**Rules for every task:** one commit per task on `auto/backlog`. Write a test that fails first. Before each commit, `npm test`, `npm run lint`, `npm run typecheck` and `npm run build` must pass, plus `npm run test:browsers` after a change to a screen. No push, no merge, no deploy. New rider texts in German and English.

## Reports must not get lost

- [x] **1. Save the model year with a typed report.** The app saves only the vehicle name (`send` in `RiderScreen.tsx`), even if the rider picked a version. Support then can't tell which parts list applies. *Done when:* the dashboard shows the chosen version too.
- [x] **2. No double reports after a slow send.** If the browser gives up after 20 s but the server still saves the report, the rider sees "failed" and sends it again. *Done when:* the browser sends an id with each report, and sending the same one twice gives one ticket.
- [x] **3. Keep the report when the page is closed during a call.** Listed as a known gap in `plan.md`. *Done when:* closing the page sends the rider's words if nothing has been filed yet, without a double report.
- [x] **4. Clear answers when the database fails.** The routes for the ticket list, status, transcript and vehicle don't catch database errors; the triage and escalation routes do. *Done when:* all of them log the error and send a JSON error, each with a test.

## Better for riders

- [x] **5. Tell front from rear in typed reports.** "My front brake is soft" marks both brakes. On a call the agent can correct this, a typed report can't. *Done when:* clear German and English wording marks one end, and anything unclear still marks both. The route to a person must not change.
- [x] **6. Show something while the 3D model loads.** The picture area is empty until the model is there. *Done when:* a still image of the vehicle, in a fixed-size space, is replaced by the model.

## Quality

- [x] **7. Automatic accessibility check.** Add axe to the browser tests for the rider page, `/bike` and the dashboard, and fix what it finds.
- [x] **8. Browser tests in GitHub Actions (not yet run there).** CI runs lint, types, unit tests and build, but not the browser tests. *Done when:* a Chromium job is set up. It can only be proven after a push, so it stays marked "not yet run".
- [ ] **9. Correct the test count in the README.** It says 424 unit and API tests; on 26 December 2026, 697 passed on `main` and 10 were skipped. Do this last, because the tasks above add tests. If the run stops early, still do this one. *Done when:* the number matches a fresh `npm test`. No new test needed.

## Not for an unattended run

- **Rhythm decides:** safety words for cars (airbag, seat belt, steering), because they belong in `llm-ticket-triage`.
- **Rhythm does:** the ten spoken test calls, and a call that asks for a person.
- **After the OS exam (15 January 2027):** the Vercel version, with a login for the dashboard first.
- **Needs catalogue research:** the missing part numbers and years listed at the end of `plan.md`.
