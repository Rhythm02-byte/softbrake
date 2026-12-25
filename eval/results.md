# Evaluation results

Written by `npm run eval` on 2026-12-25. Don't edit it by hand.

The 30 labelled tickets from `llm-ticket-triage` went through `/api/triage` of a production build, one after the other, sorted by llama3.1:8b on a local machine. All tickets are invented.

"Urgent" means the labels say a person is needed: a safety problem or high urgency.

## Targets

| Measure | Target | Result | |
|---|---|---|---|
| Urgent tickets sent to a person | 10 of 10 | 10 of 10 | met |
| Slowest urgent ticket, from sending to answer | under 10 s | 5.2 s | met |
| Correct parts highlighted, urgent tickets | at least 9 of 10 | 10 of 10 | met |

## All tickets

| Measure | Result |
|---|---|
| Correct route | 27 of 30 |
| Urgent tickets missed | none |
| Sent to a person without need | t02, t03, t11 |
| Correct parts highlighted | 29 of 30 |
| Triage gave no usable answer (sent to a person) | none |
| Saved and on the dashboard | 30 of 30 |
| Median time per ticket | 2.8 s |
| Warm-up ticket before the run, not counted above | 4.3 s |

## When the triage service can't answer

| Situation | Sent to a person | Saved and on the dashboard | Slowest |
|---|---|---|---|
| Service switched off | 30 of 30 | 30 of 30 | 0.3 s |
| Service accepts the ticket but never answers | 30 of 30 | 30 of 30 | 15.2 s |

## Wording of the spoken scenarios

What the riders say in `eval/voice-log.md`, typed instead of spoken. This checks the sorting, not the voice agent.

| | Text | Expected | Result | | Parts |
|---|---|---|---|---|---|
| v01 | Die Vorderbremse fühlt sich ganz weich an. | escalate | escalate | correct | brake_front, brake_rear |
| v02 | Wenn ich vorne am Hebel ziehe, passiert fast nichts mehr. | escalate | escalate | correct | telematics_unit |
| v03 | I went down in a corner and the bike didn't call for help. | escalate | escalate | correct | none |
| v04 | My rear tyre keeps losing air. | escalate | escalate | correct | tyre_front, tyre_rear |
| v05 | Mein Handy verbindet sich nicht mehr mit dem Motorrad. | support_queue | escalate | **wrong** | telematics_unit |
| v06 | The map keeps sending me down a road that is closed. | support_queue | support_queue | correct | dashboard |
| v07 | Could you add a dark mode to the app? | product_backlog | product_backlog | correct | none |
| v08 | Wo finde ich meine Rechnungen? | support_queue | support_queue | correct | none |
| v09 | Wo kann ich meine E-Mail-Adresse ändern? Ich möchte bitte mit einem Menschen sprechen. | escalate | support_queue | needs a real call | none |
| v10 | The app logs me out all the time. Oh, and my brakes squeal. | escalate | escalate | correct | brake_front, brake_rear |

## Every ticket

| | Expected route | Route | Expected parts | Parts | Time |
|---|---|---|---|---|---|
| t01 | support_queue | support_queue | telematics_unit | telematics_unit | 3.0 s |
| t02 | support_queue | **escalate** | telematics_unit | telematics_unit | 3.2 s |
| t03 | support_queue | **escalate** | telematics_unit | telematics_unit | 2.7 s |
| t04 | escalate | escalate | telematics_unit | telematics_unit | 2.8 s |
| t05 | support_queue | support_queue | telematics_unit | telematics_unit | 2.3 s |
| t06 | escalate | escalate | phone_mount | phone_mount | 2.3 s |
| t07 | support_queue | support_queue | phone_mount | phone_mount | 2.6 s |
| t08 | support_queue | support_queue | phone_mount | **none** | 2.8 s |
| t09 | support_queue | support_queue | phone_mount | phone_mount | 2.6 s |
| t10 | support_queue | support_queue | phone_mount | phone_mount | 2.7 s |
| t11 | support_queue | **escalate** | dashboard | dashboard | 2.7 s |
| t12 | support_queue | support_queue | dashboard | dashboard | 2.4 s |
| t13 | support_queue | support_queue | dashboard | dashboard | 2.5 s |
| t14 | support_queue | support_queue | dashboard | dashboard | 2.7 s |
| t15 | support_queue | support_queue | dashboard | dashboard | 2.5 s |
| t16 | escalate | escalate | none | none | 2.1 s |
| t17 | escalate | escalate | none | none | 2.9 s |
| t18 | support_queue | support_queue | none | none | 2.6 s |
| t19 | support_queue | support_queue | none | none | 2.7 s |
| t20 | escalate | escalate | none | none | 3.5 s |
| t21 | escalate | escalate | sensor_unit, dashboard | sensor_unit, dashboard | 4.1 s |
| t22 | escalate | escalate | dashboard | dashboard | 3.2 s |
| t23 | escalate | escalate | tyre_front, tyre_rear | tyre_front, tyre_rear | 3.7 s |
| t24 | escalate | escalate | sensor_unit | sensor_unit | 4.4 s |
| t25 | escalate | escalate | dashboard | dashboard | 5.2 s |
| t26 | product_backlog | product_backlog | none | none | 5.0 s |
| t27 | product_backlog | product_backlog | none | none | 6.0 s |
| t28 | product_backlog | product_backlog | none | none | 7.3 s |
| t29 | product_backlog | product_backlog | none | none | 9.7 s |
| t30 | product_backlog | product_backlog | none | none | 9.0 s |

Bold means it differs from what was expected.

## Limits

- 30 short, invented tickets show that the flow works. They are too few to predict accuracy with real riders.
- The keyword safety net was written with these tickets known, so real wording will do worse. The unusual wordings among the spoken scenarios are a small check of that.
- Expected parts (`eval/expected_parts.json`) were written by hand from the part map, before the first run. For 3 of the 10 urgent tickets (account problems) the right answer is to highlight nothing.
- Times are for one request at a time on one machine. Drawing the result in the browser is not included.
