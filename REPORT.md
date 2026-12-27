# Report, 27 December 2026

SAFAR 2 is a rebuild. It replaced the first version on `main` on 27 December 2026. The old code is in the git history, and `feat/ui-redesign` is unchanged.

## Why a rebuild

Found in the working copy of the app (the AI Studio and Antigravity version):

| Problem | Effect | Now |
|---|---|---|
| Heavy rain on day 1 was hardcoded when the weather service failed | False warnings | Says there is no forecast. A labelled rehearsal replaces the demo trick. |
| Made-up shops when no places were found, described as verified | Travellers sent to places that do not exist | Real mapped places or a clear message |
| Traffic was simulated and could still be labelled TomTom | False "smooth flow" | Traffic appears only when it is live |
| Unknown towns were drawn in Coorg | Wrong map | No position means no pin |
| Rain swaps used Madikeri venues for every city | Wrong city | Swaps come from places near the stop |
| A missing trip id returned somebody else's latest trip | Privacy leak | Trips are not stored on the server |
| "Ask SAFAR" buttons showed fixed text and changed nothing | Fake feature | Works from the trip, or with Gemini, and edits wait for approval |
| Gemini model was fixed to `gemini-2.5-flash`, which Google is retiring | AI plans fail | A list of current models, tried in order |
| One TomTom call per leg with one second waits | Slow, rate limited | One call per day of the trip |

## Checked

**By machine**

- `npm run check` passes: lint, types, 103 unit and API tests, build, and browser tests on desktop and phone sizes with an accessibility scan (axe, WCAG 2.2 A and AA) of 11 screens in both themes. One keyboard test is skipped on phones by design. Overlapping map pins are left out of the scan; the list under the map offers the same choice.
- `npm run test:buttons` presses every visible control on 10 screens and in their dialogs, at desktop and phone sizes: 730 presses. None threw, blanked the page or led nowhere.
- The same checks pass on GitHub's machines.

**By hand, in the running app with live services, on 27 December 2026**

- 35 towns searched and planned, from Varanasi to Ziro. Each opened the right town with a plan inside its area. Photo checks on 28 of them raised no errors, but not every sight has a published photo.
- The site on Vercel, without any keys: every service answered, 10 more towns were planned correctly, and a Kochi trip was taken through chat, map, 3D, satellite, chargers, budget, dark theme and explore with no page errors.
- Map, route, street-level 3D, satellite with names, live traffic, chargers with directions, rain rehearsal, trade, undo, budget, share, dark theme and phone layout, on a Varanasi trip.

**Faults this found, all fixed**

| Fault | Fix |
|---|---|
| Two quick edits could erase the first, such as two payments logged in a row | Each change now reads the trip at the moment it is saved. Covered by a test. |
| Puri was planned without the Jagannath Temple when the public OpenStreetMap server was busy | Wikipedia is asked as well, and Photon stands in when that server is down |
| The last day of a small town could be left empty | Sights are shared across the days, and the plan says when the map is thin |
| A plain "25k" was not read as a budget | It is now |
| The same temple under two spellings took two slots | Spelling variants are merged |
| A charger's name opened behind the photo pins | It opens in front |
| Make it rain was easy to miss: faint streaks, and on narrow screens the button was far below the photo | The button sits on the photo, the rain is stronger with splashes, and a test checks that it moves on screen |
| An old Gemini key saved on the computer was used instead of the one in `.env`, so a good key looked refused | The project's `.env` wins while developing |
| A busy AI model could use up the whole wait | The fast model is asked first, and no model gets all the time |
| On phones, a hidden photo credit could still be reached by keyboard | It is hidden fully |

## Not verified

- **Gemini on the live site.** AI planning and chat were tested with a real key on a laptop: plans in 4 to 6 seconds for Kochi, Varanasi and Ziro, and chat in English, Hindi, Malayalam and Tamil. The live site has no key yet. Kannada and Telugu were not tried, and nobody has reviewed the translations.
- **Every photo.** A dull match is possible, and so is a wrong one for sights found by search.
- **Whether a charger works or is free.** The maps do not say, and neither does SAFAR.
- **Speed on older phones.** The scenes limit their detail, but were only run on a laptop.
- **Voice** on a real microphone, and which Indian languages each device can read aloud.
- Safari and Firefox. Only Chromium was tested.
- **"Never breaks."** Nobody can promise that for services run by others. If one is down, SAFAR uses another or says what is missing.

## Decisions to review

- **MongoDB and accounts are gone.** Trips live in the browser and travel in links. This removes a point of failure, but there is no sync between devices. `feat/ui-redesign` has accounts and MongoDB if you want them back.
- **OpenWeatherMap was replaced by Open-Meteo**, which needs no key and gives hourly rain for about 16 days instead of 5.
- The rain rule (55% chance with at least 0.3 mm in the hour, or thunder) is a judgement, set in `shared/rain.ts`.
- Rate limits count per server instance on Vercel, so they are a guard and not a hard cap on Gemini cost.
