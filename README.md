# SAFAR MVP

AI tourism trip-planner built for **Smart India Hackathon 2026**.

> **No login / no authentication:** This MVP has no signup, login, accounts, or
> auth tokens. All API endpoints are public, and a saved itinerary can be
> retrieved by anyone who knows its ID. Do not store private or sensitive data
> in it, and restrict `CORS_ORIGINS` / put the API behind network controls
> before exposing it publicly.

## Features

Implemented in this MVP:

- **AI Itinerary Generator (Google Gemini):** Generates multi-day travel
  itineraries (`POST /api/itinerary`, `POST /api/itinerary/save`,
  `GET /api/itinerary/:id`) using `gemini-1.5-flash` enriched with local POI
  context, with an automatic fallback generator if Gemini is unavailable.
- **Budget Breakdown:** Computes and displays per-day and category budgets
  (`food`, `activities`, `transport`, `misc`) alongside estimated per-activity
  costs, rendered as visible percentage-width bar segments.
- **Geoapify Local Experiences:** Geocodes destinations via OpenStreetMap
  Nominatim, fetches nearby restaurants, attractions, arts/crafts, and cultural
  places via the Geoapify Places API
  (`GET /api/local-experiences?destination=<city>`), caches results in MongoDB
  for 24 hours, and shows them in the **Local experiences** panel in the UI.
- **Save & load itineraries:** Users can save a generated itinerary and load it
  again by ID from the **Load saved itinerary** panel (no accounts or login).
- **Input validation:** days 1–30, people 1–50, budget ≥ 0, trimmed destination
  limited to 100 characters, interests validation; invalid input returns `400`.
  Invalid itinerary IDs return `400` instead of `500`.
- **API hardening:** configurable CORS allow-list, JSON body size limit,
  rate limiting on `/api`, JSON error responses, and a `/health` endpoint.
- **Prompt-injection hardening:** user input and external place data are passed
  to Gemini as escaped JSON data blocks with explicit data-only rules.

Planned (not yet implemented):

- **Weather-triggered real-time replanning** is planned and not yet implemented
  in this codebase.

## Tech Stack

- **Frontend (`client/`):** React 18, Vite 8, Axios
- **Backend (`server/`):** Node.js, Express 4, Mongoose 9 (MongoDB), dotenv,
  CORS, express-rate-limit
- **APIs:** Google Gemini API (`@google/generative-ai`), Geoapify Places API,
  OpenStreetMap Nominatim
- **Tests & tooling:** Node built-in test runner (`node:test`) + Supertest,
  ESLint 10, GitHub Actions CI

## Requirements

- **Node.js ≥ 20.19.0** for the server; **Node.js ^20.19.0 || ≥ 22.12.0** for
  the client (required by Vite 8; Node 22.12+ recommended).
- **MongoDB** running locally or reachable via `MONGODB_URI`.
- `mongod` on `PATH` for running the server tests locally (tests start a
  disposable `mongod` and remove it afterwards), or set `SAFAR_TEST_MONGO_URI`
  to a throwaway test database.
- `GEMINI_API_KEY` for real AI generation (falls back to a dummy itinerary
  without it).
- `GEOAPIFY_API_KEY` for real local experiences (Nominatim geocoding still
  requires network access).

## Folder Structure

```text
safar-mvp/
├─ .env.example            # reference copy of server env vars
├─ .github/workflows/ci.yml
├─ KNOWN_ISSUES.md
├─ README.md
├─ client/
│  ├─ .env.example         # VITE_API_URL
│  ├─ index.html
│  ├─ package.json
│  ├─ package-lock.json
│  ├─ public/
│  │  └─ favicon.svg
│  └─ src/
│     ├─ App.jsx
│     ├─ api.js
│     ├─ main.jsx
│     ├─ styles.css
│     └─ components/
│        ├─ BudgetBar.jsx
│        ├─ ItineraryCard.jsx
│        ├─ ItineraryForm.jsx
│        ├─ LoadItinerary.jsx
│        └─ LocalExperiences.jsx
└─ server/
   ├─ .env.example
   ├─ eslint.config.mjs
   ├─ package.json
   ├─ package-lock.json
   ├─ src/
   │  ├─ app.js
   │  ├─ index.js
   │  ├─ validation.js
   │  ├─ models/
   │  │  ├─ Itinerary.js
   │  │  └─ LocalExperience.js
   │  ├─ routes/
   │  │  ├─ itinerary.js
   │  │  └─ localExperiences.js
   │  └─ services/
   │     ├─ itinerary.js
   │     └─ localExperiences.js
   └─ test/
      ├─ helpers/tempMongo.js
      └─ *.test.js
```

## Environment Variables

Never commit real `.env` files; only the `.example` files belong in git.

### Server (`server/.env`, template: `server/.env.example`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | HTTP port the Express API listens on |
| `MONGODB_URI` | `mongodb://localhost:27017/safar` | MongoDB connection string |
| `GEMINI_API_KEY` | — | Google Gemini API key |
| `GEOAPIFY_API_KEY` | — | Geoapify Places API key |
| `NOMINATIM_USER_AGENT` | `SafarMVP/1.0 (https://github.com/alshadnjr/safar-mvp)` | Identifying User-Agent sent to Nominatim; set your app name + contact |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed browser origins |
| `JSON_BODY_LIMIT` | `10kb` | Maximum JSON request body size |
| `RATE_LIMIT_WINDOW_MS` | `900000` (15 min) | Rate limit window for `/api` routes |
| `RATE_LIMIT_MAX` | `100` | Max `/api` requests per window per IP |

Test-only (do not put in `.env`): `SAFAR_TEST_MONGO_URI` — when set, server
tests use this disposable test database instead of spawning a local `mongod`.

### Client (`client/.env`, template: `client/.env.example`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:4000` | Base URL of the API server (no trailing slash) |

Only `VITE_*` variables are exposed to the browser — never put secrets in
`client/.env`. If the frontend runs on a different origin, add that origin to
the server's `CORS_ORIGINS`.

## Setup & Run

Ensure MongoDB is running locally (or provide `MONGODB_URI` in `server/.env`).

### 1. Backend (`server/`)

```bash
cd server
npm install
cp .env.example .env
# Edit .env: set GEMINI_API_KEY, GEOAPIFY_API_KEY, NOMINATIM_USER_AGENT, etc.
npm run dev
```

The Express API listens on `http://localhost:4000` by default. Check
`GET http://localhost:4000/health` → `{ "status": "ok" }`.

### 2. Frontend (`client/`)

```bash
cd client
npm install
cp .env.example .env    # optional; defaults to http://localhost:4000
npm run dev
```

The Vite dev server runs on `http://localhost:5173` by default. `VITE_API_URL`
controls which backend it calls; with the default CORS config, the server
accepts requests from `http://localhost:5173` and `http://127.0.0.1:5173`.

### API overview

- `GET /health` → `{ "status": "ok" }` (not rate limited).
- `POST /api/itinerary` → body `{ destination, days, budget, people, interests[] }`.
  Required `destination` is trimmed and must be 1–100 characters. `days` is an
  integer 1–30, `people` an integer 1–50, `budget` a number ≥ 0, `interests` an
  optional array (max 10 strings of 1–50 characters). Returns the generated
  itinerary JSON (falls back to a dummy itinerary if Gemini fails).
- `POST /api/itinerary/save` → same body/validation; returns
  `{ id, createdAt, generated }`.
- `GET /api/itinerary/:id` → saved document; returns `400` for malformed IDs,
  `404` when not found.
- `GET /api/local-experiences?destination=<name>` → trimmed destination (1–100
  characters); returns up to 15 places with `{ name, address, category, lat, lon }`.

Error responses: `400` validation / invalid JSON / invalid ID, `413` body too
large, `429` rate limit exceeded, `500` unexpected error.

## Testing & Linting

```bash
# Server: lint + API tests (temp MongoDB is created and removed automatically)
cd server
npm run lint
npm test

# Client: lint + production build
cd client
npm run lint
npm run build

# Dependency audit (should report 0 vulnerabilities)
cd server && npm audit --audit-level=moderate
cd client && npm audit --audit-level=moderate
```

GitHub Actions (`.github/workflows/ci.yml`) runs `server-lint`, `client-lint`,
`server-test` (with a MongoDB service container) and the dependency `audit` job.

See `KNOWN_ISSUES.md` for the audit findings and their resolution status.

---

Built for Smart India Hackathon 2026
