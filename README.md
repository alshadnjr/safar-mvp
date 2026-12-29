<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="public/brand/safar-logo-dark.svg" /><img src="public/brand/safar-logo.svg" width="280" alt="SAFAR" /></picture>
</p>

<h3 align="center">A trip planner for India that moves your day when it rains</h3>

<p align="center"><a href="https://safar-mvp-ivory.vercel.app"><img src="https://img.shields.io/badge/Open_the_live_site-2e6d65?style=for-the-badge" alt="Open the live site" height="36" /></a></p>

<p align="center">
  <a href="https://github.com/alshadnjr/safar-mvp/actions/workflows/ci.yml"><img src="https://github.com/alshadnjr/safar-mvp/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-2e6d65" alt="MIT licence" /></a>
  <img src="https://img.shields.io/badge/node-22%2B-2e6d65" alt="Node 22 or newer" />
  <img src="https://img.shields.io/badge/TypeScript-strict-2e6d65" alt="Strict TypeScript" />
  <img src="https://img.shields.io/badge/accessibility-WCAG_2.2_AA_scanned-2e6d65" alt="Scanned against WCAG 2.2 AA" />
</p>

<table align="center">
  <tr>
    <td align="center" width="260"><img src="docs/logos/sih.png" alt="Smart India Hackathon" height="110" /></td>
    <td align="center" width="260"><img src="docs/logos/jain.png" alt="Jain (Deemed-to-be University)" height="90" /></td>
  </tr>
  <tr><td colspan="2" align="center">Built by a team from Jain University for Smart India Hackathon 2026</td></tr>
</table>

![One minute with SAFAR: plan a trip, ask about it, see it in 3D and satellite, find a charger, and move the day around the rain.](docs/demo.gif)

<p align="center"><a href="#the-problem">Problem</a> | <a href="#try-it-in-two-minutes">Try it</a> | <a href="#features">Features</a> | <a href="#how-it-works">How it works</a> | <a href="#run-it-yourself">Run it</a> | <a href="#testing">Testing</a> | <a href="#limits">Limits</a></p>

## The problem

A planned day in India can be undone by one shower. Trip planners hand you a list of places. Weather apps say it will rain at three. The traveller is left to work out which stop gets wet, and what to do instead.

## What SAFAR does

SAFAR plans a trip hour by hour and puts the rain forecast on the same line as your stops. When a stop is going to get wet, it offers a dry way through the day:

1. **It trades times first**, so you still see everything.
2. **If no trade works**, it suggests a real indoor place nearby.
3. **You decide.** Every change waits for your yes, and can be undone.

It works for towns across India, on a laptop or a phone, without an account.

## Try it in two minutes

1. Open the [live site](https://safar-mvp-ivory.vercel.app) and press **Make it rain**.
2. Scroll to **Take hold of the rain**. Drag the shower onto Karanji Lake, then press **Fix this day**.
3. Press **Plan a trip** and type `2 days in Varanasi for a family of 4, 20k`.
4. On the map, try **3D**, **Satellite** and **EV**, then press play to watch the day drive itself.
5. Open **Weather**, start a rain rehearsal on day 1, then open **Plan** and accept the change SAFAR offers.
6. Ask the assistant a question in English, Hindi, Kannada, Malayalam, Tamil or Telugu.

## Features

| Feature | What you get |
|---|---|
| **Plan** | Answer a few questions or type one sentence: "2 days in Varanasi for a family of 4, 20k". Every stop is a place that exists on the map, open at that hour where hours are listed. |
| **Rain check** | Compares each outdoor stop with the hourly forecast and proposes a trade or a swap. |
| **Rain rehearsal** | Puts made-up rain on a day so you can see the replan work in dry weather. Always labelled. |
| **One workspace** | The assistant, the plan and the live map sit side by side, so a change in one shows in the others. |
| **Map** | Driving route, street-level 3D, satellite with street names, EV chargers with directions, live traffic with a TomTom key. Press play to watch the day drive itself. |
| **Photos** | Real, credited photos of the exact place, from Wikimedia. Where nobody has published one, you see the spot from above, labelled. |
| **Budget** | Estimates become real numbers as you log what you pay. Shows where to cut if you are heading over. |
| **Ask** | Works from the trip without an AI key, or with Gemini in English, Hindi, Kannada, Malayalam, Tamil and Telugu. Suggested changes wait for your approval. |
| **Explore** | Browse any town's mapped places with filters and live counts. |
| **Share and export** | A link that carries the whole trip, a calendar file, and print. |

<table>
  <tr>
    <td width="50%"><img src="docs/workspace.jpg" alt="A Varanasi trip: assistant, plan and live map side by side." /><br />Assistant, plan and map on one screen</td>
    <td width="50%"><img src="docs/rain.jpg" alt="A rehearsed shower. Dashashwamedh Ghat has moved to the morning." /><br />The ghat moves to the morning, ahead of the rain</td>
  </tr>
  <tr>
    <td><img src="docs/street-3d.jpg" alt="The route at street level in 3D." /><br />Street-level 3D</td>
    <td><img src="docs/satellite.jpg" alt="The same route over satellite imagery with street names." /><br />Satellite with street names</td>
  </tr>
  <tr>
    <td><img src="docs/make-it-rain.jpg" alt="Rain falling over the tea hills of Munnar on the home page." /><br />Home, after pressing Make it rain</td>
    <td><img src="docs/dark.jpg" alt="The same workspace in the dark theme." /><br />Dark theme, map included</td>
  </tr>
</table>

![Home, plan and map on a phone.](docs/phone.jpg)

Works on phones, in light and dark, with a keyboard (`Ctrl` or `Cmd` + `K`, `j`, `k`) and with a screen reader.

## Built with

| Part | Tools |
|---|---|
| Interface | React 19, TypeScript, Vite, MapLibre GL, GSAP |
| Server | Express on a Vercel function, Zod for checking every outside answer |
| Places and maps | OpenStreetMap, Wikipedia, Geoapify, OpenFreeMap, Esri imagery |
| Weather, roads, AI | Open-Meteo, TomTom, OSRM, Gemini |
| Quality | ESLint, Vitest, Playwright, axe, GitHub Actions |

## How it works

```mermaid
flowchart LR
  subgraph Browser
    UI[React app] --> Engine[Rain and budget engine]
    UI --> Store[(Trips in localStorage)]
  end
  UI --> API[Express API on Vercel]
  API --> Places[OpenStreetMap, Wikipedia, Geoapify]
  UI --> Photos[Wikidata, Wikipedia, Commons]
  API --> Weather[Open-Meteo]
  API --> Routes[TomTom, then OSRM]
  API --> AI[Gemini]
```

Choices worth knowing:

- **The replan is code, not AI.** It runs in the browser, gives the same answer every time, and is covered by tests. See [`shared/rain.ts`](shared/rain.ts).
- **The AI can only pick from real places.** It gets a list of mapped places with ids. An id it makes up is dropped before anyone sees it. See [`server/services/ai.ts`](server/services/ai.ts).
- **Nothing is invented when a service fails.** Places come from several sources at once, so one can be down and the plan still works. If something may be missing, the plan says so.
- **No database.** Trips stay in the browser, and a shared trip travels inside its link after the `#`, which is never sent to a server.

```
api/       Vercel entry point
server/    Express API, one file per outside service
shared/    Types, rain engine, budget, planner. Used by both sides
src/       React interface. The weather landscape is in src/scene
tests/     Unit, API and browser tests, plus a stand-in for outside services
```

<details>
<summary><b>API reference</b></summary>

| Endpoint | Returns |
|---|---|
| `GET /api/health` | Which optional services are set up |
| `GET /api/destinations?q=` | Towns matching a name |
| `GET /api/places?lat=&lon=` | Mapped places nearby |
| `GET /api/chargers?lat=&lon=` | Mapped EV charging points |
| `GET /api/forecast?lat=&lon=&from=&days=` | Hourly rain, and which dates have no forecast yet |
| `POST /api/route` | Driving legs for a day |
| `POST /api/plan` | A trip |
| `POST /api/assistant` | A reply and suggested edits |

</details>

## Run it yourself

Needs Node 22 or newer. No keys needed.

```bash
git clone https://github.com/alshadnjr/safar-mvp.git
cd safar-mvp
npm install
npm run dev
```

Open http://localhost:5173.

### Optional keys

Copy `.env.example` to `.env`.

| Key | Adds | Without it |
|---|---|---|
| `GEMINI_API_KEY` (or `gemini_key`) | AI planning and the assistant | Plans from map data. Simple questions are answered from the trip. |
| `TOMTOM_API_KEY` | Live traffic in travel times, and many more chargers | OSRM driving times, chargers from OpenStreetMap |
| `GEOAPIFY_API_KEY` | More places, faster | OpenStreetMap and Wikipedia |
| `VITE_TOMTOM_MAP_KEY` | Traffic layer on the map | The map without a traffic layer |

`VITE_` keys are visible in the browser. Use a separate TomTom key limited to Map Display and restrict it to your domain.

## Testing

```bash
npx playwright install chromium   # once
npm run check                     # lint, types, unit, API, build, browser tests
npm run test:buttons              # presses every visible control on every screen, about 20 minutes
```

| Check | Covers |
|---|---|
| 129 unit and API tests | Rain engine, events with a fixed hour, planner, budget, every endpoint, and what happens when a service is down |
| 51 browser tests | The real screens on desktop and phone sizes, in both themes, with an accessibility scan |
| Every-control run | Presses each visible button and link on 10 screens and checks that nothing breaks |

GitHub runs the first two on every change. The browser tests run the production build against stand-in services, so they give the same result every time. What was checked by hand on the live site, and what was not, is in [REPORT.md](REPORT.md).

## Deploy

Import the repository in Vercel. `vercel.json` has the settings. Add any keys under Environment Variables, then redeploy.

The same interface is also published on GitHub Pages at https://alshadnjr.github.io/safar-mvp/ by [`pages.yml`](.github/workflows/pages.yml). Pages cannot run a server, so that copy asks the API on Vercel and holds no keys. In a fork, change the addresses in the `build:pages` script and `PAGES_ORIGIN` in `server/app.ts`, then choose **GitHub Actions** under Settings, Pages, Source.

## Limits

- Events such as an evening aarti are recognised by name and kept in their part of the day. The exact time changes with the season, so check it locally.
- Places are as good as the open maps of that area. Small towns can be thin, and SAFAR says when they are.
- Charging points are listed, not checked. SAFAR cannot tell whether a plug is free or working.
- The forecast reaches about two weeks. Later trips are planned without a rain check until then.
- Costs are estimates. SAFAR does not book anything.
- Trips live in one browser until you share them.
- The public OpenStreetMap, Overpass and OSRM servers are for light use. For real traffic, use the keyed services or host your own.

## Team

Built by a team from Jain (Deemed-to-be University) for Smart India Hackathon 2026. Maintained by [Alshadh](https://github.com/alshadnjr).

## Credits

Map data by [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Map tiles by [OpenFreeMap](https://openfreemap.org/). Backup place lookup by [Photon](https://photon.komoot.io/). Notable sights from [Wikipedia](https://en.wikipedia.org/). Photos from [Wikimedia Commons](https://commons.wikimedia.org/), credited where shown. Views from above by [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9). The home page picture is by Joydeep Chakraborty, CC BY-SA 4.0. Weather by [Open-Meteo](https://open-meteo.com/). Motion by [GSAP](https://gsap.com/) and [Lenis](https://lenis.dev/). Icons by [Phosphor](https://phosphoricons.com/). Type is IBM Plex. Design notes are in [DESIGN.md](DESIGN.md), logo files in [`public/brand`](public/brand).

MIT licence, see [LICENSE](LICENSE). The Smart India Hackathon and Jain University names and logos belong to their owners, are not covered by this licence, and do not imply endorsement.
