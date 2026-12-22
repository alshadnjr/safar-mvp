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

## Contents

- [Problem and solution](#problem-and-solution)
- [What works today](#what-works-today)
- [Planned (not yet built)](#planned-not-yet-built)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [API](#api)
- [Verification and tests](#verification-and-tests)
- [Security limitations](#security-limitations)
- [Photo credits](#photo-credits)
- [License](#license)

## Problem and solution

### Problem

Planning a short trip often means juggling disconnected tools: researching
attractions, estimating costs, scheduling days, and tracking spending across
categories. Plain chat responses are hard to scan, easy to lose, and detached
from nearby places and map routes.

### Solution

Safar MVP turns a trip brief (destination, days, budget per person, group size,
and optional interests) into a structured, day-by-day itinerary with estimated
costs, category budget breakdown, and nearby-place context. It pairs a
legacy-compatible trip generator with accounts, owner-scoped saved trips in
MongoDB, and a redesigned TypeScript itinerary slice demonstrated on
`/trips/sample`.

## What works today

- **Trip generation (`POST /api/itinerary`):** validates destination, days,
  budget per person, people count, and interests; enriches Gemini prompts with
  up to 8 nearby places when available; and calls Google Gemini via
  `@google/genai` (default model `gemini-3.5-flash-lite`, overridable via
  `GEMINI_MODEL`).
- **Deterministic sample fallback:** when `GEMINI_API_KEY` is missing, invalid,
  or fails, both generate and save routes return a deterministic sample
  itinerary instead of crashing.
- **Local experiences lookup (`GET /api/local-experiences?destination=...`):**
  geocodes destinations via OpenStreetMap Nominatim and fetches nearby places
  via Geoapify, with MongoDB caching.
- **Accounts and sessions (`/api/auth/*`):**
  - Sign up (`POST /api/auth/signup`), sign in (`POST /api/auth/login`), sign
    out (`POST /api/auth/logout`), and current session lookup (`GET /api/auth/me`).
  - Passwords hashed with Node `crypto.scrypt` (`N = 131072`, `r = 8`, `p = 1`,
    64-byte key, 256 MB memory limit, random 16-byte salt per user,
    `timingSafeEqual`, plus dummy scrypt verification for unknown emails).
  - Random 32-byte session token in cookie `safar_session` (`httpOnly`,
    `SameSite=Lax`, `Secure` when `NODE_ENV=production`, default 14-day TTL);
    only the SHA-256 hash of the token is stored in MongoDB.
- **Owner-scoped saved trips:**
  - `POST /api/itinerary/save` and `GET /api/itinerary/:id` require a valid
    session (`401` when signed out).
  - Every saved itinerary records `ownerId`. Requesting another user's trip ID
    returns `404 Not found` (indistinguishable from a missing ID).
- **Redesigned itinerary slice (`/trips/sample`):**
  - TypeScript React view using the Safar design tokens (`IBM Plex Sans` /
    `IBM Plex Mono`, Phosphor icons, light and dark themes).
  - Route rail day selector, activity timeline, Leaflet/OpenStreetMap map with
    route overlay, budget summary, and interactive replan sheet with accept and
    undo.
  - Sample weather data is explicitly labelled **Sample forecast** on the trip
    view, weather card, and replan sheet.
  - Responsive mobile tabs (`Timeline`, `Map`, `Budget`) at 390px.
- **API protections:** configurable CORS allowlist (`CORS_ORIGINS`), JSON body
  size limit (`JSON_BODY_LIMIT`, default `10kb`), general `/api` rate limiting
  (`100` / 15 min default), dedicated signup (`10` / 15 min) and login (`20` /
  15 min) rate limits, and an unthrottled `GET /health` probe.
- **Accessibility:** verified with `axe-core` (WCAG 2.0/2.1 A/AA) at 1280px and
  390px in both light and dark modes with 0 violations.

## Planned (not yet built)

These items are **not** implemented today:

- Live Open-Meteo weather integration and real (non-sample) weather-triggered
  replanning.
- Persisting and editing trips inside the redesigned `/trips/:id` TypeScript
  workspace (currently only `/trips/sample` uses the new layout; saved trips
  load in the planner view on `/`).
- Place detail drawers, trip sharing/revocation links, and PDF/print export.
- Actual spend entry and reconciliation against planned budget.
- Email verification, password reset, per-device session management, and
  account lockout beyond IP rate limits.
- Shared rate-limit store (e.g. Redis), MongoDB auth/TLS configuration for
  production, audit logging, and data retention/deletion workflows.
- Updated 20-second demo video and GIF for the redesigned UI (legacy recordings
  under `docs/demo.*` reflect an earlier pre-auth version and are not embedded
  here).

## Screenshots

Captured from the current build after the accessibility fixes (`bce767e`).

### Redesigned sample trip (`/trips/sample`)

| Desktop (Light, 1280px) | Desktop (Dark, 1280px) |
| --- | --- |
| ![Sample trip desktop light](docs/screenshots/readme/sample-trip-desktop-light.png) | ![Sample trip desktop dark](docs/screenshots/readme/sample-trip-desktop-dark.png) |

### Sign in and planner

| Sign in (`/login`, 1280px) | Planner home (`/`, 1280px) | Mobile sample trip (390px) |
| --- | --- | --- |
| ![Login screen](docs/screenshots/readme/login-desktop.png) | ![Planner home](docs/screenshots/readme/home-desktop.png) | ![Sample trip mobile](docs/screenshots/readme/sample-trip-mobile.png) |

> Note: `/trips/sample` renders bundled illustrative Lisbon data with weather
> clearly marked as **Sample forecast**. Additional end-to-end QA screenshots
> live in `docs/screenshots/e2e/`.

## Architecture

```
safar-mvp/
├── client/                    # React 18 + Vite 8 frontend (JS + TypeScript)
│   ├── public/photos/         # Credited Lisbon panorama + CREDITS.md
│   └── src/
│       ├── App.jsx            # Routing, auth bootstrap, planner & saved trip UI
│       ├── api.js             # Fetch/Axios helpers (credentials included)
│       ├── pages/             # Login & Signup pages
│       ├── components/        # Legacy planner, budget bar, local experiences
│       └── trip/              # Phase 1 TypeScript itinerary slice (/trips/sample)
├── server/                    # Express + Mongoose API (CommonJS)
│   ├── src/
│   │   ├── index.js           # Loads dotenv, connects MongoDB, listens on PORT
│   │   ├── app.js             # CORS, JSON limit, rate limiting, session loader, routes
│   │   ├── auth/              # scrypt password hashing, session cookies, validation
│   │   ├── models/            # User, Session, Itinerary, LocalExperienceCache
│   │   ├── routes/            # /api/auth, /api/itinerary, /api/local-experiences
│   │   └── services/          # Gemini itinerary generation, Nominatim + Geoapify
│   └── test/                  # node:test + supertest suites (temp mongod per run)
├── docs/
│   ├── logos/                 # Safar, SIH, Jain University, MIT badges
│   └── screenshots/           # Current README and E2E QA screenshots
├── .env.example               # Reference server env template
├── DESIGN.md                  # UI redesign specification & wireframes
├── KNOWN_ISSUES.md            # Tracked limitations
└── REPORT.md                  # Audit and verification log
```

## Tech stack

- **Frontend:** React 18, React Router 7, TypeScript 5.9 (new slice), Vite 8,
  Leaflet / React-Leaflet, Phosphor Icons, IBM Plex Sans & Mono (`@fontsource*`),
  Axios.
- **Backend:** Node.js (`>=22.0.0`), Express 4, Mongoose 9, MongoDB,
  `@google/genai`, `express-rate-limit`, `cors`, `dotenv`, `axios`.
- **External APIs:** Google Gemini (itinerary generation), OpenStreetMap
  Nominatim (geocoding), Geoapify (nearby places), OpenStreetMap tiles (map).
- **Testing & QA:** `node --test`, `supertest`, ESLint 10, `tsc --noEmit`,
  Playwright (headless Chromium), `axe-core`, `gitleaks`, `npm audit`.

## Setup

### Prerequisites

- Node.js `>=22.0.0` (client supports `^20.19.0 || >=22.12.0`).
- Local MongoDB (`mongod`) running or a MongoDB connection URI.

### 1. Install dependencies

```bash
cd server && npm ci
cd ../client && npm ci
```

### 2. Configure environment variables

Copy `.env.example` (or `server/.env.example` if present) to `server/.env` and
fill in your values. Never commit `.env`.

### 3. Run in development

In one terminal:

```bash
cd server
npm run dev
```

In another terminal:

```bash
cd client
npm run dev
```

Open `http://localhost:5173`. The API listens on `http://localhost:4000` by
default and allows `http://localhost:5173` and `http://127.0.0.1:5173` via CORS.

### 4. Production build (client)

```bash
cd client
npm run build
```

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | Express server port |
| `MONGODB_URI` | `mongodb://localhost:27017/safar` | MongoDB connection string |
| `GEMINI_API_KEY` | unset (uses fallback) | Google Gemini API key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Optional Gemini model override |
| `GEOAPIFY_API_KEY` | unset | Geoapify Places API key for local experiences |
| `NOMINATIM_USER_AGENT` | `SafarMVP/1.0 (contact@example.com)` | Required identifying header for Nominatim |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed browser origins |
| `JSON_BODY_LIMIT` | `10kb` | Maximum JSON request body size |
| `RATE_LIMIT_WINDOW_MS` | `900000` | General `/api` rate-limit window (ms) |
| `RATE_LIMIT_MAX` | `100` | General `/api` max requests per window |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000` | Auth endpoint rate-limit window (ms) |
| `AUTH_SIGNUP_RATE_LIMIT_MAX` | `10` | Max signup attempts per window |
| `AUTH_LOGIN_RATE_LIMIT_MAX` | `20` | Max login attempts per window |
| `SESSION_TTL_DAYS` | `14` | Session cookie and DB record lifetime |

## API

All `/api` routes are rate-limited and return JSON errors.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Liveness check (`{ "status": "ok" }`); not rate-limited |
| `POST` | `/api/auth/signup` | Public | Create user (`email`, `password`), set `safar_session` cookie (`201`) |
| `POST` | `/api/auth/login` | Public | Authenticate and rotate session token (`200` / `401`) |
| `POST` | `/api/auth/logout` | Public | Delete current session and clear cookie (`204`) |
| `GET` | `/api/auth/me` | Required | Return signed-in user profile & preferences (`401` if signed out) |
| `POST` | `/api/itinerary` | Public | Generate itinerary (Gemini or deterministic fallback) |
| `POST` | `/api/itinerary/save` | Required | Generate and save itinerary scoped to `req.user.id` |
| `GET` | `/api/itinerary/:id` | Required | Load owned itinerary (`400` bad ID, `401` signed out, `404` missing or other user) |
| `GET` | `/api/local-experiences?destination=...` | Public | Return nearby cached places for a destination |

## Verification and tests

```bash
# Server
cd server
npm run lint
npm test          # 61 tests across 11 suites using a temporary mongod
npm audit

# Client
cd client
npm run lint
npm run typecheck
npm run build
npm audit

# Secrets scan
gitleaks detect --source .
```

See [REPORT.md](REPORT.md) for the latest recorded outputs, including clean-clone
and `axe-core` accessibility results.

## Security limitations

Before deploying publicly, address the following gaps present in this MVP:

- **Database security:** default `MONGODB_URI` points to unauthenticated local
  MongoDB without TLS. Production requires an authenticated/managed database and
  environment-injected secrets.
- **HTTPS and proxy handling:** the `Secure` cookie flag is only enabled when
  `NODE_ENV=production`. Express `trust proxy` is not configured, so behind a
  reverse proxy all clients would share the proxy IP for rate limiting.
- **In-memory rate limits:** `express-rate-limit` stores counters in process
  memory (reset on restart, not shared across instances).
- **Account lifecycle:** no email verification, password reset, per-device
  session revocation, or account lockout beyond IP rate limits.
- **CSRF defense:** relies on `SameSite=Lax` cookies; no separate CSRF token
  is issued (acceptable for same-origin JSON APIs, revisit if cross-site access
  is enabled).
- **Operations:** no backup policy, data retention/deletion flow, or audit log.

## Photo credits

- `client/public/photos/lisbon-panorama-1280.jpg`: *"Alfama panoramic view
  Lisbon 12 2016 9702"* by Mariordo (Mario Roberto Durán Ortiz),
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) via
  [Wikimedia Commons](https://commons.wikimedia.org/w/index.php?curid=58388136).

See also [`client/public/photos/CREDITS.md`](client/public/photos/CREDITS.md).

## License

This project is licensed under the [MIT License](LICENSE). The Smart India
Hackathon and Jain University logos remain the property of their respective
owners and are excluded from the MIT License.
