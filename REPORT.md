# Report, 27 December 2026

SAFAR 2 is a rebuild on the branch `safar-2`. `main` and `feat/ui-redesign` are unchanged.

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

- `npm run check` passed twice in a row: lint, types, 90 unit and API tests, build, 47 browser tests on desktop and phone sizes. One keyboard test is skipped on phones by design.
- Every animation was sampled while running and does move: rain over photos, the weather landscape, the hourly weather, the marker on the route. All page changes tried finished their transition.
- Accessibility scan (axe, WCAG 2.2 A and AA) of 11 screens in both themes. Overlapping map pins are excluded; the list under the map offers the same choice.
- `vercel build` succeeds and the packaged function starts and answers.
- Live answers from Open-Meteo (search and forecast), Overpass and OSRM were read by hand on 26 December 2026 and match what the code expects. This caught Goa being filed under Genoa, hotels listed as sights, and two opening-hours bugs. All fixed and covered by tests.
- The map was drawn live with OpenFreeMap tiles, SAFAR's colours and a real OSRM route, in light 3D and dark. All 16 hand-picked photos load at every size used.
- The photo rules were run live on about 30 Indian towns and the sights of 5. In the last run, 11 of 12 towns got a picture from their own article. Of the 55 sights checked, 34 had a photo (24 chosen by Wikidata, 10 by search); the other 21 show the view from above.

## Not verified

- **The whole app running against live services.** The browser tests use a local stand-in, and the live services were checked separately.
- **Gemini, TomTom and Geoapify with real keys.** Tested only against stand-in answers. The Gemini model names come from Google's documentation.
- **The finished screens with the real map inside them.** The map and its route were seen live on their own, and the screens were seen with a plain stand-in map.
- **Every photo.** Most were judged by title or thumbnail. A dull match is possible, and so is a wrong one for sights found by search.
- **Speed on older phones.** The scenes limit their detail, but were only run on a desktop machine.
- **Voice** on a real microphone, and which Indian languages each device can read aloud.
- **A real Vercel deployment**, including how the public Overpass server treats Vercel's addresses. A Geoapify key avoids that risk.
- Safari and Firefox. Only Chromium was tested.

## Decisions to review

- **MongoDB and accounts are gone.** Trips live in the browser and travel in links. This removes a point of failure, but there is no sync between devices. `feat/ui-redesign` has accounts and MongoDB if you want them back.
- **OpenWeatherMap was replaced by Open-Meteo**, which needs no key and gives hourly rain for about 16 days instead of 5.
- The rain rule (55% chance with at least 0.3 mm in the hour, or thunder) is a judgement, set in `shared/rain.ts`.
- Rate limits count per server instance on Vercel, so they are a guard and not a hard cap on Gemini cost.
