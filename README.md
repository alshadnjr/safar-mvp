<h1 align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="public/brand/safar-logo-dark.svg" /><img src="public/brand/safar-logo.svg" width="260" alt="SAFAR" /></picture></h1>
<p align="center">A trip planner that moves your day when it rains.</p>
<p align="center"><a href="https://github.com/alshadnjr/safar-mvp/actions/workflows/ci.yml"><img src="https://github.com/alshadnjr/safar-mvp/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a></p>
<p align="center"><img src="docs/logos/sih.png" alt="Smart India Hackathon" height="44" />&nbsp;&nbsp;&nbsp;<img src="docs/logos/jain.png" alt="Jain University" height="44" /></p>
<p align="center">Built by a team from Jain University for Smart India Hackathon 2026.</p>

![The home page: tea hills in Munnar, with the plan form set into the photo.](docs/home.jpg)

SAFAR plans a trip hour by hour, puts the rain forecast on the same line as your stops, and offers a dry way through the day. It trades times first, so nothing is lost. If that cannot work, it suggests a real indoor place nearby. You accept every change, and you can undo it.

## What it does

| | |
|---|---|
| **Plan** | Five questions, then a day-by-day plan made only from places that exist on the map. Respects listed opening hours. |
| **Rain check** | Compares each outdoor stop with the hourly forecast and proposes a trade or a swap. |
| **Rain rehearsal** | Puts made-up rain on a day so you can see the replan work in dry weather. Always labelled. |
| **Living weather** | The day drawn as a landscape: left is morning, right is evening, and rain falls only over the hours it is forecast for. Step through any hour to see its light, cloud and rain. |
| **Photos** | Real photos for any town or sight in India, matched to the exact place and credited. Where nobody has published one, you see the spot from above, labelled. |
| **One workspace** | On a wide screen the assistant, the plan and the live map sit side by side, so a change in one shows in the others. Each pin carries a photo, a time and a rain warning. |
| **Map** | Interactive route with 3D and satellite views, EV chargers, live traffic with a TomTom key, and a hand-off to Google Maps. Press play to watch the day drive itself. |
| **Budget** | Estimates become real numbers as you log what you pay. Shows where to cut if you are heading over. |
| **Ask** | A chat beside the plan. Say "Plan 3 days in Hampi from 18 July for 4 people" and it builds the trip, with or without an AI key. Type or speak in English, Hindi, Kannada, Malayalam, Tamil or Telugu. Suggested changes wait for your approval. |
| **Explore** | See where it is dry today, then browse any town's mapped places with filters and live counts. |
| **Share and export** | A link that carries the whole trip, a calendar file, and print. |

Works on phones, in light and dark, with a keyboard (`Ctrl` or `Cmd` + `K`, `j`, `k`) and with a screen reader.

![A day's driving route through Mysuru on SAFAR's map style, with numbered stops.](docs/map.jpg)

## Run it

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
| `GEMINI_API_KEY` | AI planning and the assistant | Plans from map data. Simple questions are answered from the trip. |
| `TOMTOM_API_KEY` | Live traffic in travel times | OSRM driving times, no traffic |
| `GEOAPIFY_API_KEY` | A second source of places | OpenStreetMap |
| `VITE_TOMTOM_MAP_KEY` | Traffic layer on the map | The map without a traffic layer |

`VITE_` keys are visible in the browser. Use a separate TomTom key limited to Map Display and restrict it to your domain.

## How it works

```mermaid
flowchart LR
  subgraph Browser
    UI[React app] --> Engine[Rain and budget engine]
    UI --> Store[(Trips in localStorage)]
  end
  UI --> API[Express API on Vercel]
  API --> Places[OpenStreetMap or Geoapify]
  API --> Photos[Wikidata, Wikipedia, Commons]
  API --> Weather[Open-Meteo]
  API --> Routes[TomTom, then OSRM]
  API --> AI[Gemini]
```

Choices worth knowing:

- **The replan is code, not AI.** It runs in the browser, gives the same answer every time, and is covered by tests. See [`shared/rain.ts`](shared/rain.ts).
- **The AI can only pick from real places.** It gets a list of mapped places with ids. An id it makes up is dropped before anyone sees it. See [`server/services/ai.ts`](server/services/ai.ts).
- **Nothing is invented when a service fails.** Every fallback is another real source or a labelled estimate.
- **No database.** Trips stay in the browser, and a shared trip travels inside its link after the `#`, which is never sent to a server.

```
api/       Vercel entry point
server/    Express API, one file per outside service
shared/    Types, rain engine, budget, planner. Used by both sides
src/       React interface. The weather landscape is in src/scene
tests/     Unit, API and browser tests, plus a stand-in for outside services
```

### API

| Endpoint | Returns |
|---|---|
| `GET /api/health` | Which optional services are set up |
| `GET /api/destinations?q=` | Towns matching a name |
| `GET /api/places?lat=&lon=` | Mapped places nearby |
| `GET /api/photo?name=&lat=&lon=&wikidata=&wide=` | A credited photo of a sight, or of a town with `wide=1`, or none |
| `GET /api/chargers?lat=&lon=` | Mapped EV charging points |
| `GET /api/forecast?lat=&lon=&from=&days=` | Hourly rain, and which dates have no forecast yet |
| `POST /api/route` | Driving legs for a day |
| `POST /api/plan` | A trip |
| `POST /api/assistant` | A reply and suggested edits |

## Tests

```bash
npx playwright install chromium   # once
npm run check                     # lint, types, unit, API, build, browser tests
```

The browser tests run the production server on desktop and phone sizes, in both themes, and include an accessibility scan of every screen.

## Deploy

Import the repository in Vercel. `vercel.json` has the settings. Add any keys under Environment Variables, then redeploy.

## Limits

- Places are as good as OpenStreetMap in that area. Small towns can be thin.
- The forecast reaches about two weeks. Later trips are planned without a rain check until then.
- Costs are estimates. SAFAR does not book anything.
- Trips live in one browser until you share them.
- The public OpenStreetMap, Overpass and OSRM servers are for light use. For real traffic, use the keyed services or host your own.

## Credits

Map data by [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Map tiles by [OpenFreeMap](https://openfreemap.org/). Photos from [Wikimedia Commons](https://commons.wikimedia.org/), credited where shown. Views from above by [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9). The home page picture is by Joydeep Chakraborty, CC BY-SA 4.0. Weather by [Open-Meteo](https://open-meteo.com/). Motion by [GSAP](https://gsap.com/) and [Lenis](https://lenis.dev/). Icons by [Phosphor](https://phosphoricons.com/). Type is IBM Plex. Design notes are in [DESIGN.md](DESIGN.md), logo files in [`public/brand`](public/brand).

MIT licence, see [LICENSE](LICENSE). The Smart India Hackathon and Jain University names and logos belong to their owners, are not covered by this licence, and do not imply endorsement.
