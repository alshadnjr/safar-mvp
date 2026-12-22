<p align="center">
  <img src="docs/logos/safar.svg" alt="Safar MVP logo" width="112" height="112" />
</p>

<h1 align="center">Safar MVP</h1>

<p align="center">
  <strong>AI-assisted, budget-aware trip planning for short getaways.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="docs/logos/mit-license.svg" alt="MIT License" height="28" /></a>
  &nbsp;
  <a href="https://github.com/alshadnjr/safar-mvp/actions/workflows/ci.yml"><img src="https://github.com/alshadnjr/safar-mvp/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI workflow status on main (GitHub Actions)" height="28" /></a>
</p>

<p align="center">
  <img src="docs/logos/sih.png" alt="Smart India Hackathon (SIH) logo" height="52" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="docs/logos/jain.png" alt="Jain University logo" height="52" />
</p>

<p align="center">
  Built by a team from Jain University for Smart India Hackathon 2026.
</p>

> **Logo notice:** The Smart India Hackathon (SIH) and Jain University names and
> logos belong to their respective owners. They are not covered by this project's
> MIT License, and their use here does not imply endorsement, partnership, or
> affiliation.

> **No login / no authentication:** Safar MVP has no signup, login, accounts, or
> authentication tokens. All API endpoints are public, and anyone who knows an
> itinerary ID can retrieve it. Do not store private or sensitive information in
> saved itineraries, and restrict `CORS_ORIGINS` or add network access controls
> before exposing the API publicly.

## Contents

- [Demo](#demo)
- [Problem and solution](#problem-and-solution)
- [Features](#features)
  - [Screenshots (sample data)](#screenshots-sample-data)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
  - [Request flow: generate or save](#request-flow-generate-or-save)
  - [Request flow: load and local experiences](#request-flow-load-and-local-experiences)
- [Folder structure](#folder-structure)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [Usage](#usage)
- [API](#api)
- [Tests and CI](#tests-and-ci)
- [Security measures](#security-measures)
- [Limitations](#limitations)
- [Roadmap (planned)](#roadmap-planned)
- [Contributing](#contributing)
- [License](#license)

## Demo

![Safar MVP 20-second demo showing generate, save, load, and local experiences with sample data](docs/demo.gif)

[Watch the 20-second demo video (MP4)](docs/demo.mp4)

The recording shows generating an itinerary, saving it, reloading the page,
loading the saved itinerary by ID, and searching local experiences. It was
captured with Playwright and ffmpeg against the real app using a disposable
MongoDB database, fake API keys, and seeded sample places. The deterministic
fallback itinerary and seeded places are sample data; the **SAMPLE DATA** badge
is shown in the recording.

## Problem and solution

### Problem

Planning a short trip often means juggling disconnected tools: researching
attractions, estimating costs, fitting activities into days, and tracking a
budget across categories. Generic AI chat answers can be hard to scan, easy to
lose, and disconnected from nearby places.

### Solution

Safar MVP turns a small trip brief into a scannable, day-by-day plan with cost
estimates and a category budget bar. It enriches itinerary prompts with nearby
places when available, supports saving and reloading a plan by ID, and stays
usable in a sample-data fallback mode when Gemini is unavailable.

The MVP currently:

- accepts a destination, days, budget per person, group size, and optional
  interests;
- returns a day-by-day itinerary with times, descriptions, estimated costs, and
  a budget breakdown;
- finds nearby restaurants, attractions, arts/crafts, and cultural places with
  OpenStreetMap Nominatim and Geoapify, caching results for 24 hours;
- saves generated itineraries to MongoDB and loads them back by ID;
- exposes a JSON API with input validation, rate limiting, CORS allow-listing,
  request-size limits, and a `/health` probe.

It does not yet provide accounts, bookings, payments, or weather-aware
replanning. See [Limitations](#limitations) and
[Roadmap (planned)](#roadmap-planned).

## Features

- **AI itinerary generation:** `POST /api/itinerary` validates the trip brief,
  adds up to eight nearby places as prompt context when available, and asks
  Google Gemini (`gemini-3.5-flash-lite` via `@google/genai`) for a JSON
  itinerary with activities, times, descriptions, estimated costs, and a budget
  breakdown.
- **Deterministic sample fallback:** if `GEMINI_API_KEY` is missing or invalid,
  or the Gemini call fails, both generate and save routes fall back to a
  deterministic sample itinerary so the app remains demonstrable and testable.
  The fallback is illustrative sample data, not AI output.
- **Budget breakdown:** the UI renders total budget and category segments
  (`food`, `activities`, `transport`, `misc`) as percentage-width bars with
  distinct colours, plus empty states when no budget or category data is
  available.
- **Save and reload by ID:** `POST /api/itinerary/save` generates and persists an
  itinerary, returning an ID and creation time. `GET /api/itinerary/:id`
  retrieves it later. The UI's **Load saved itinerary** panel loads a plan from
  an ID; plans are not persisted in browser storage.
- **Local experiences search:** `GET /api/local-experiences` checks a 24-hour
  MongoDB cache, then geocodes the destination with OpenStreetMap Nominatim and
  searches Geoapify Places for four categories within 10 km. Results are
  de-duplicated by name and capped at 15. The UI shows names, categories, and
  addresses with loading, error, and empty states.
- **Input validation and inline feedback:** destination, days, people, budget,
  and interests are validated on the server (see [API](#api)); the client uses
  matching HTML input constraints, disables busy buttons, and shows inline
  `role="status"` / `role="alert"` notices with no `alert()` calls.
- **Prompt-injection separation:** user input is serialized as escaped JSON
  inside a `<user_input>` data block, external place data is sanitized inside a
  `<local_places>` block, and the prompt states that both are untrusted data,
  never instructions.
- **API hardening:** environment-driven CORS allow-list, configurable JSON body
  limit (default 10 KB), per-IP rate limiting on `/api`, JSON error responses
  for malformed or oversized bodies, and a non-rate-limited `/health` endpoint.
- **Responsive dark UI:** dark theme, mobile-friendly layout, inline notices,
  loading labels, and a favicon. It has no map view and no automated client test
  suite (see [Tests and CI](#tests-and-ci)).

### Screenshots (sample data)

All screenshots below use **sample data**: a fake `GEMINI_API_KEY` (so the
deterministic fallback itinerary is shown) and seeded sample local-experience
places in a temporary MongoDB database. Each image is marked with the
**SAMPLE DATA** badge.

| Generate and budget breakdown | Save confirmation with ID |
| --- | --- |
| ![Generated sample itinerary for Lisbon with a $200 budget bar and two day cards](docs/screenshots/sample-generate.png) | ![Saved sample itinerary notice showing an itinerary ID](docs/screenshots/sample-save.png) |
| **Load saved itinerary** | **Local experiences (sample places)** |
| ![Saved sample itinerary loaded by ID after a page reload](docs/screenshots/sample-load.png) | ![Local experiences panel listing three sample places with addresses](docs/screenshots/sample-local-experiences.png) |

## Tech stack

Installed versions from the lockfiles at the time of writing:

| Layer | Technology | Version | Used for |
| --- | --- | --- | --- |
| Runtime | Node.js | server `>=22.0.0`; client `^20.19.0` or `>=22.12.0`; CI Node 22 | Runs the API, client tooling, and tests |
| Frontend | React | 18.3.1 | Component-based form, itinerary cards, budget bar, local experiences panel, and saved-itinerary loader |
| Frontend | React DOM | 18.3.1 | Renders the React app in the browser |
| Build / dev server | Vite | 8.4.5 | Client dev server, JSX transformation, and production build |
| Client HTTP | Axios | 1.22.0 | Browser calls to the Safar REST API |
| Styling | Plain CSS | — | Dark theme, responsive layout, budget segments, notices, and panels |
| API server | Express | 4.22.3 | REST routing, JSON body parsing, middleware, and error handling |
| ODM | Mongoose | 9.13.6 | Itinerary and local-experience cache models (uses MongoDB driver 7.9.1) |
| Database | MongoDB | 7 (CI service image) | Stores itineraries and the 24-hour local-experience cache |
| Config | dotenv | 16.6.1 | Loads `server/.env` before app services initialize |
| CORS | cors | 2.8.6 | Reflects only allow-listed browser origins |
| Rate limiting | express-rate-limit | 8.7.6 | Per-IP rate limiting on `/api` routes |
| AI SDK | `@google/genai` | 3.12.0 | Calls Gemini `gemini-3.5-flash-lite` for itinerary generation |
| AI service | Google Gemini (`gemini-3.5-flash-lite`) | model `gemini-3.5-flash-lite` (override with `GEMINI_MODEL`) | Generates itineraries when a valid key is configured |
| Server HTTP | Axios | 1.20.0 | Requests to Nominatim and Geoapify |
| Geocoding | OpenStreetMap Nominatim API | public API | Converts a destination name into latitude/longitude using `NOMINATIM_USER_AGENT` |
| Places | Geoapify Places API | v2 (`/v2/places`) | Finds nearby restaurants, attractions, arts/crafts, and cultural places |
| Server tests | Node.js built-in test runner | `node --test` on Node 22 in CI | Runs API and service tests |
| HTTP test assertions | Supertest | 7.3.2 | In-process requests against the Express app |
| Lint | ESLint | 10.17.0 | Static checks for server and client source |
| Lint config | `@eslint/js` | 10.0.1 | ESLint recommended configuration |
| Lint globals | globals | 17.15.1 | Node and browser global definitions for ESLint |
| Dev reload | nodemon | 3.1.14 | Restarts the server during development |
| CI | GitHub Actions | `actions/checkout@v4`, `actions/setup-node@v4` | Lint, test, build, and dependency audit jobs |
| Demo media | Playwright | 1.66.0 | Captured the real app for `docs/demo.*` and screenshots (not a project dependency) |
| Demo media | ffmpeg | 8.1.1 | Encoded `docs/demo.mp4` and `docs/demo.gif` (not a project dependency) |

## Architecture

```mermaid
flowchart LR
    UI["React 18 SPA<br/>Vite 8 + Axios"]
    API["Express 4 API<br/>CORS · 10 KB JSON limit · /api rate limit<br/>validation · routes"]
    IS["Itinerary service<br/>prompt builder + Gemini call"]
    LS["Local experiences service<br/>24h cache + external search"]
    FB["Deterministic sample itinerary<br/>fallback on AI failure"]
    DB[("MongoDB<br/>itineraries + POI cache")]
    GEM["Google Gemini API<br/>gemini-3.5-flash-lite"]
    NOM["OpenStreetMap Nominatim"]
    GEO["Geoapify Places API"]

    UI -->|"JSON via VITE_API_URL"| API
    API -->|"generate / save"| IS
    API -->|"place lookup"| LS
    API -->|"itinerary save / load"| DB
    API -.->|"AI error"| FB
    IS -->|"local place context"| LS
    IS -->|"prompt"| GEM
    LS -->|"cache read / write"| DB
    LS -->|"geocode"| NOM
    LS -->|"places search"| GEO
```

The API is stateless apart from MongoDB. If local place lookup fails during
itinerary generation, the service logs the error and continues without place
context. `GET /api/itinerary/:id` validates the 24-character hex ID, returns
`400` for malformed IDs, `404` for unknown IDs, or `200` with the saved
document. `GET /api/local-experiences` checks the cache first and only calls
Nominatim and Geoapify on a cache miss or after 24 hours.

### Request flow: generate or save

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as React SPA
    participant API as Express API
    participant Svc as Itinerary service
    participant DB as MongoDB
    participant Gemini as Gemini API

    User->>Browser: Enter trip brief, click Generate or Save
    Browser->>API: POST /api/itinerary or /api/itinerary/save
    API->>API: CORS, 10 KB JSON limit, rate limit, validation
    alt Invalid input
        API-->>Browser: 400 { error, details }
    else Valid input
        API->>Svc: generateItinerary(input)
        Svc->>Svc: Fetch local place context (local service flow below)
        Svc->>Gemini: Prompt with escaped JSON data blocks
        alt Gemini succeeds
            Gemini-->>Svc: JSON itinerary text
            Svc-->>API: Parsed itinerary
        else Gemini fails or key is missing
            Svc-->>API: Error
            API->>API: Build deterministic sample itinerary
        end
        alt POST /api/itinerary
            API-->>Browser: 200 itinerary JSON
        else POST /api/itinerary/save
            API->>DB: Save itinerary document
            DB-->>API: Saved document
            API-->>Browser: 200 { id, createdAt, generated }
        end
    end
```

### Request flow: load and local experiences

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as React SPA
    participant API as Express API
    participant Local as Local experiences service
    participant DB as MongoDB
    participant Places as Nominatim + Geoapify

    User->>Browser: Paste saved ID and click Load itinerary
    Browser->>API: GET /api/itinerary/:id
    API->>API: Validate 24-character hex ObjectId
    alt Malformed ID
        API-->>Browser: 400 { error }
    else Valid ID
        API->>DB: Find itinerary by ID
        alt Found
            DB-->>API: Saved document
            API-->>Browser: 200 saved document
        else Not found
            API-->>Browser: 404 { error }
        end
    end

    User->>Browser: Enter destination and click Find experiences
    Browser->>API: GET /api/local-experiences?destination=Lisbon
    API->>API: Validate destination
    API->>Local: getLocalExperiences(destination)
    Local->>DB: Look up cached places
    alt Fresh cache (< 24 hours)
        DB-->>Local: Cached places
    else Cache miss or stale
        Local->>Places: Geocode and search nearby places
        Places-->>Local: Up to 15 places
        Local->>DB: Upsert cache document
    end
    Local-->>API: Places list
    API-->>Browser: 200 places JSON
```

## Folder structure

```text
safar-mvp/
├── .env.example                  # reference copy of server variables
├── .github/workflows/ci.yml      # lint, test, build, and audit CI jobs
├── .gitignore
├── KNOWN_ISSUES.md               # audit findings and resolution status
├── LICENSE                       # MIT License
├── README.md
├── docs/
│   ├── demo.gif                  # 20-second demo preview
│   ├── demo.mp4                  # 20-second demo video
│   ├── logos/
│   │   ├── jain.png              # Jain University logo (owner-supplied, unmodified)
│   │   ├── mit-license.svg       # local "MIT License" text badge
│   │   ├── safar.svg             # original Safar MVP logo
│   │   └── sih.png               # Smart India Hackathon logo (owner-supplied, unmodified)
│   └── screenshots/
│       ├── sample-generate.png
│       ├── sample-load.png
│       ├── sample-local-experiences.png
│       └── sample-save.png
├── client/
│   ├── .env.example              # VITE_API_URL template
│   ├── README.md                 # client-specific notes
│   ├── eslint.config.mjs
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── public/
│   │   └── favicon.svg
│   └── src/
│       ├── App.jsx               # layout and itinerary normalization
│       ├── api.js                # Axios API client and error helper
│       ├── main.jsx              # React entry point
│       ├── styles.css
│       └── components/
│           ├── BudgetBar.jsx
│           ├── ItineraryCard.jsx
│           ├── ItineraryForm.jsx
│           ├── LoadItinerary.jsx
│           └── LocalExperiences.jsx
└── server/
    ├── .env.example              # server variable templates
    ├── README.md                 # server-specific notes
    ├── eslint.config.mjs
    ├── package.json
    ├── package-lock.json
    ├── src/
    │   ├── app.js                # Express app (no listen/DB; testable)
    │   ├── index.js              # dotenv, MongoDB connection, listen
    │   ├── validation.js         # shared validation limits and helpers
    │   ├── models/
    │   │   ├── Itinerary.js
    │   │   └── LocalExperience.js
    │   ├── routes/
    │   │   ├── itinerary.js
    │   │   └── localExperiences.js
    │   └── services/
    │       ├── itinerary.js
    │       └── localExperiences.js
    └── test/
        ├── helpers/tempMongo.js  # disposable local mongod helper
        ├── bodylimit.test.js
        ├── cors.test.js
        ├── env.test.js
        ├── health.test.js
        ├── itinerary.test.js
        ├── localExperiences.test.js
        ├── nominatimUserAgent.test.js
        ├── prompt.test.js
        └── ratelimit.test.js
```

## Setup

### Requirements

- **Node.js:** server `>=22.0.0`; client `^20.19.0` or `>=22.12.0` (Node 22 is
  used in CI).
- **npm** (ships with Node.js).
- **MongoDB:** a running local MongoDB or a reachable `MONGODB_URI`.
- **For server tests:** a local `mongod` executable on `PATH` (the tests spawn a
  disposable instance), or `SAFAR_TEST_MONGO_URI` pointing to a throwaway test
  database.
- **Optional external services:** a Google Gemini API key for AI-generated
  itineraries and a Geoapify API key for live local-experience results. Without
  them, the app uses sample fallback data and cannot return live place results.

### 1. Start the server

```bash
cd server
npm install
cp .env.example .env
# Edit server/.env with your MongoDB URI and API keys. Never commit .env.
npm run dev
```

The API listens on `http://localhost:4000` by default. `npm start` runs the
server without nodemon. Verify it is up:

```bash
curl http://localhost:4000/health
# {"status":"ok"}
```

### 2. Start the client

In a second terminal:

```bash
cd client
npm install
cp .env.example .env    # optional; defaults to http://localhost:4000
npm run dev
```

Open the URL printed by Vite (usually `http://localhost:5173`). To build and
preview the production bundle:

```bash
npm run build
npm run preview
```

If the client runs on a different origin, add that origin to the server's
`CORS_ORIGINS` and set `VITE_API_URL` in `client/.env`.

## Environment variables

Real `.env` files are git-ignored and must never be committed. Templates with
placeholder values are in `server/.env.example`, `client/.env.example`, and the
root `.env.example` reference copy. Only variable names are listed here.

### Server (`server/.env`)

| Variable | Used for |
| --- | --- |
| `PORT` | HTTP port for the Express API |
| `MONGODB_URI` | MongoDB connection string |
| `GEMINI_API_KEY` | Google Gemini API key for AI itinerary generation |
| `GEMINI_MODEL` | Optional Gemini model override (default `gemini-3.5-flash-lite`) |
| `GEOAPIFY_API_KEY` | Geoapify Places API key for local-experience search |
| `NOMINATIM_USER_AGENT` | Identifying User-Agent sent to OpenStreetMap Nominatim; set your app name and contact |
| `CORS_ORIGINS` | Comma-separated list of browser origins allowed by CORS |
| `JSON_BODY_LIMIT` | Maximum JSON request body size (Express `limit` syntax) |
| `RATE_LIMIT_WINDOW_MS` | Rate-limit window for `/api` routes, in milliseconds |
| `RATE_LIMIT_MAX` | Maximum `/api` requests per IP per window |
| `SAFAR_TEST_MONGO_URI` | Test-only: connect the server test suite to a disposable database instead of spawning `mongod` |

### Client (`client/.env`)

| Variable | Used for |
| --- | --- |
| `VITE_API_URL` | Base URL of the Safar API (no trailing slash) |

Only `VITE_*` variables are exposed to the browser. Never put secrets in
`client/.env`; they are inlined into the client bundle.

## Usage

1. Open the app. Enter a **destination**, **days** (1–30), **budget per person**
   (0 or more), and **people** (1–50), then optionally tick interests (`food`,
   `culture`, `adventure`, `relax`, `nature`).
2. Click **Generate**. The button changes to **Generating…** and is disabled
   while the request runs. The result appears below with **total budget**,
   category bars, and one card per day. If Gemini is unavailable, the sample
   fallback itinerary is shown.
3. Click **Save** to generate and store the current form values. A success notice
   shows the itinerary ID; copy it to load the plan later. Saving does not
   require clicking Generate first.
4. To reopen a saved plan, paste its ID into **Load saved itinerary** and click
   **Load itinerary**. Invalid or missing IDs show an inline error. After a page
   reload, the itinerary is not restored automatically; load it again by ID.
5. To explore places, enter a destination in **Local experiences** and click
   **Find experiences**. The list shows each place's name, category, and
   address when available. Results are cached per destination for 24 hours.

## API

Local base URL: `http://localhost:4000`. All endpoints are public; there is no
authentication. Requests and responses are JSON unless noted.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness probe; returns `{"status":"ok"}`; not rate limited |
| `POST` | `/api/itinerary` | Validate input and generate an itinerary (Gemini, with sample fallback) |
| `POST` | `/api/itinerary/save` | Generate and persist an itinerary; returns `{ id, createdAt, generated }` |
| `GET` | `/api/itinerary/:id` | Fetch a saved itinerary by 24-character hex ObjectId |
| `GET` | `/api/local-experiences?destination=<city>` | Return cached or freshly fetched local places (up to 15) |

### Validation

Applied by `server/src/validation.js` to `POST /api/itinerary` and
`POST /api/itinerary/save`; `destination` is also validated for local
experiences.

| Field | Rules |
| --- | --- |
| `destination` | Required string; trimmed; 1–100 characters after trimming |
| `days` | Integer 1–30; defaults to 1 |
| `people` | Integer 1–50; defaults to 1 |
| `budget` | Finite number ≥ 0; defaults to 0; budget per person |
| `interests` | Optional array of at most 10 non-empty strings, each 1–50 characters after trimming |

### `POST /api/itinerary`

Example request:

```bash
curl -X POST http://localhost:4000/api/itinerary \
  -H "Content-Type: application/json" \
  -d '{"destination":"Lisbon","days":1,"budget":100,"people":2,"interests":["food"]}'
```

Example response (`200`) using the deterministic sample fallback (fake or
missing Gemini key); a live Gemini response has the same top-level shape with
model-generated content:

```json
{
  "destination": "Lisbon",
  "totalBudget": 200,
  "days": [
    {
      "day": 1,
      "activities": [
        {
          "time": "09:00",
          "title": "Local food experience",
          "description": "Local food experience at Lisbon. Great for food.",
          "estimatedCost": 40,
          "type": "food"
        },
        {
          "time": "14:00",
          "title": "Museum visit",
          "description": "Museum visit at Lisbon. Great for food.",
          "estimatedCost": 25,
          "type": "culture"
        }
      ]
    }
  ],
  "budgetBreakdown": {
    "totalBudget": 200,
    "perDay": 200,
    "categories": {
      "food": 50,
      "activities": 70,
      "transport": 40,
      "misc": 40
    }
  }
}
```

### `POST /api/itinerary/save`

Uses the same request body and validation as `POST /api/itinerary`. Example
response (`200`); `generated` is the same shape shown above:

```json
{
  "id": "6b2a2ac91d9e4791eaef585d",
  "createdAt": "2026-12-22T07:46:17.312Z",
  "generated": {
    "destination": "Lisbon",
    "totalBudget": 200,
    "days": [
      {
        "day": 1,
        "activities": [
          {
            "time": "09:00",
            "title": "Local food experience",
            "description": "Local food experience at Lisbon. Great for food.",
            "estimatedCost": 40,
            "type": "food"
          },
          {
            "time": "14:00",
            "title": "Museum visit",
            "description": "Museum visit at Lisbon. Great for food.",
            "estimatedCost": 25,
            "type": "culture"
          }
        ]
      }
    ],
    "budgetBreakdown": {
      "totalBudget": 200,
      "perDay": 200,
      "categories": {
        "food": 50,
        "activities": 70,
        "transport": 40,
        "misc": 40
      }
    }
  }
}
```

### `GET /api/itinerary/:id`

Example request:

```bash
curl http://localhost:4000/api/itinerary/6b2a2ac91d9e4791eaef585d
```

Abridged saved-document response (`200`; Mongoose also adds `_id` fields to
nested subdocuments, and stored `generated` does not include its own
`destination` — the client uses the top-level `destination`):

```json
{
  "_id": "6b2a2ac91d9e4791eaef585d",
  "destination": "Lisbon",
  "people": 2,
  "daysCount": 1,
  "budget": 100,
  "interests": ["food"],
  "generated": {
    "totalBudget": 200,
    "days": [
      {
        "day": 1,
        "activities": ["…two activities as shown above…"]
      }
    ],
    "budgetBreakdown": {
      "totalBudget": 200,
      "perDay": 200,
      "categories": {
        "food": 50,
        "activities": 70,
        "transport": 40,
        "misc": 40
      }
    }
  },
  "createdAt": "2026-12-22T07:46:17.312Z",
  "__v": 0
}
```

Status codes: `400` malformed ID (`{"error":"Invalid itinerary id"}`), `404`
unknown ID (`{"error":"Not found"}`), `500` unexpected fetch error.

### `GET /api/local-experiences?destination=<city>`

Checks the MongoDB cache for the lowercased destination first. On a miss or
after 24 hours it geocodes with Nominatim (using `NOMINATIM_USER_AGENT`) and
queries Geoapify Places for `catering.restaurant`, `tourism.attraction`,
`commercial.arts_and_crafts`, and `entertainment.culture` within 10 km, then
de-duplicates by name and caps results at 15.

Example request:

```bash
curl "http://localhost:4000/api/local-experiences?destination=Lisbon"
```

Example response (`200`) with seeded sample data (live results have the same
fields `name`, `address`, `category`, `lat`, `lon`):

```json
[
  {
    "name": "Sample Cafe Alpha",
    "address": "1 Avenida Demo, Lisbon",
    "category": "catering.restaurant",
    "lat": 38.7,
    "lon": -9.1
  }
]
```

Status codes: `400` missing, blank, or over-100-character destination; `404`
`{"error":"Could not locate destination"}`; `500`
`{"error":"Failed to fetch local experiences"}`.

### Error responses

Errors use a JSON `error` field; validation errors also include `details`:

| Status | When | Example body |
| --- | --- | --- |
| `400` | Invalid itinerary input | `{"error":"destination is required; days must be an integer between 1 and 30","details":["destination is required","days must be an integer between 1 and 30"]}` |
| `400` | Malformed itinerary ID | `{"error":"Invalid itinerary id"}` |
| `400` | Malformed JSON body | `{"error":"Invalid JSON body"}` |
| `404` | Unknown itinerary or destination | `{"error":"Not found"}` or `{"error":"Could not locate destination"}` |
| `413` | JSON body over the size limit | `{"error":"Request body too large"}` |
| `429` | `/api` rate limit exceeded | `{"error":"Too many requests, please try again later."}` |
| `500` | Unexpected server or persistence error | e.g. `{"error":"Failed to save itinerary"}` |

## Tests and CI

Run the full local check suite from the repository root:

```bash
# Server: lint, tests, and dependency audit
(cd server && npm run lint && npm test && npm audit --audit-level=moderate)

# Client: lint, production build, and dependency audit
(cd client && npm run lint && npm run build && npm audit --audit-level=moderate)
```

- **Server tests:** 46 tests in 9 files run with Node's built-in test runner and
  Supertest. They cover itinerary generation and sample fallback, save/load and
  `GET` status codes, validation boundaries, environment-loading order,
  prompt-injection separation, Gemini model selection and JSON output mode, CORS,
  JSON body limits, rate limiting, `/health`,
  local-experience route behavior, and the Nominatim User-Agent. External calls
  (Gemini, Axios, and in some tests the local-experience service/model) are
  stubbed where needed.
- **Disposable database:** locally, tests spawn a temporary `mongod` on a random
  port in a temporary directory and delete it afterwards, so the development
  database is never touched. In CI, `SAFAR_TEST_MONGO_URI` points the suite at
  the `mongo:7` service container; tests drop their database between cases.
- **Client checks:** ESLint and a Vite production build. There is currently no
  automated client unit or browser test suite.
- **CI workflow:** `.github/workflows/ci.yml` runs on pushes to `main` and
  `fix/audit` and on pull requests to `main`. It has four jobs: server lint,
  client lint + build, server tests with a MongoDB 7 service, and dependency
  audits (`npm audit --audit-level=moderate` in both packages). Node 22 is used.
- **Audit history:** `KNOWN_ISSUES.md` records the original audit findings, the
  fixes applied, and the tests that cover them.

## Security measures

- **No implicit auth:** there is no login system; every endpoint is public.
  Saved itinerary IDs are identifiers, not secrets.
- **CORS allow-list:** only origins in `CORS_ORIGINS` receive CORS headers;
  origins outside the list are not reflected. Requests without an `Origin`
  header (such as curl and `/health`) get no CORS headers.
- **Request size limit:** `express.json` uses `JSON_BODY_LIMIT` (default `10kb`);
  oversized bodies return `413` JSON and malformed JSON returns `400` JSON.
- **Rate limiting:** `/api/*` requests are limited per IP in memory (default 100
  requests per 15 minutes) and return `429` JSON. `/health` is intentionally not
  rate limited.
- **Input validation:** destination, days, people, budget, and interests are
  validated before generation, saving, or local-place lookup; saved IDs must
  match a 24-character hex ObjectId pattern before querying MongoDB.
- **Prompt-injection separation:** untrusted user input is escaped and placed in
  a JSON `<user_input>` data block; external place data is sanitized inside
  `<local_places>`; instructions explicitly forbid treating either block as
  instructions.
- **Configuration hygiene:** `dotenv` loads `server/.env` before services read
  configuration; only `VITE_API_URL` is exposed to the client bundle; real
  `.env` files are git-ignored.
- **Provider etiquette:** Nominatim requests send an identifying
  `NOMINATIM_USER_AGENT`; set it to your own app name and contact before
  deploying.
- **Dependency and CI checks:** ESLint, API tests, production build, and
  `npm audit --audit-level=moderate` run in CI; `KNOWN_ISSUES.md` documents the
  audit baseline and fixes.

## Limitations

- **No login or authentication:** there are no accounts, sessions, or auth
  tokens. Anyone with an itinerary ID can retrieve that itinerary. Do not store
  sensitive or private data, and add authentication, access control, and network
  protections before exposing the service publicly.
- **In-memory rate limiter:** `express-rate-limit` uses its default in-memory
  store; counters are per process and reset on restart, so they are not shared
  across multiple server instances.
- **Sample fallback is not AI output:** the deterministic fallback itinerary is
  illustrative sample data. With a real key, itinerary quality depends on the
  configured Gemini model; response JSON is parsed, but its full shape is not
  independently schema-validated.
- **External place dependencies:** local experiences require network access and
  a working Geoapify key; Nominatim and Geoapify availability, coverage, and
  usage policies apply. Cache freshness is fixed at 24 hours and there is no map
  view or manual cache refresh.
- **Not implemented:** weather-aware replanning, bookings, payments, reviews,
  sharing links, user profiles, itinerary editing/deletion, and multi-language
  UI. See the planned items below.
- **MVP operations:** no production deployment configuration, observability,
  or backup tooling is included; the client has no automated test suite.

## Roadmap (planned)

These items are **planned and not implemented** in this MVP:

- Accounts and authentication, with ownership and access control for saved
  itineraries.
- Weather-aware itinerary adjustments and replanning.
- Shared rate-limit storage for multi-instance deployments.
- Itinerary editing, deletion, and listing.
- A map view and manual refresh for local experiences.
- Automated browser end-to-end tests in CI.

## Contributing

1. Describe the bug or change you want to make in an issue or pull request.
2. Create a focused branch for the change.
3. Never commit `.env` files, real API keys, or temporary verification
   artifacts (`artifacts/` and root-level `screenshots/` are ignored).
4. Run the lint, test, build, and audit commands listed under
   [Tests and CI](#tests-and-ci) before opening a pull request.
5. Keep pull requests small and include a summary plus test evidence.

By contributing, you agree that your contributions are licensed under the
project's MIT License.

## License

This project is licensed under the **MIT License**, Copyright (c) 2026
**Alshadh**. See [LICENSE](LICENSE) for the full text. Both `server/package.json`
and `client/package.json` declare `"license": "MIT"`.

Third-party dependencies remain under their own licenses. A license check of
the installed dependencies found MIT, Apache-2.0, ISC, BSD-2-Clause,
BSD-3-Clause, BlueOak-1.0.0, and MPL-2.0 (for `lightningcss` build packages);
no GPL or AGPL packages were found. Exact versions are recorded in each
`package-lock.json`.

The original **Safar MVP** logo (`docs/logos/safar.svg`) is project artwork
covered by this project's MIT License. The **Smart India Hackathon (SIH)** and
**Jain University** names and logos belong to their respective owners, are
**not covered by this project's MIT License**, and do not imply endorsement,
partnership, or affiliation. The MIT License badge
(`docs/logos/mit-license.svg`) is a plain text badge and does not use the
Massachusetts Institute of Technology logo.
