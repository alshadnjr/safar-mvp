# Server (Express + Mongoose)

Express 4 + Mongoose 9 API for Safar MVP. Requires **Node.js ≥ 22.0.0** and
MongoDB.

Accounts use scrypt password hashes and server-side sessions. The raw session
token lives only in the `safar_session` cookie (httpOnly, SameSite=Lax, Secure
when `NODE_ENV=production`); MongoDB stores its SHA-256 hash. Save and read of
saved itineraries require a signed-in user, and a trip is visible only to its
owner (another user gets `404`). Auth endpoints:

- `POST /api/auth/signup` with `{ email, password }` creates an account and session (`201`).
- `POST /api/auth/login` with `{ email, password }` rotates the session (`200`).
- `POST /api/auth/logout` deletes the session and clears the cookie (`204`).
- `GET /api/auth/me` returns the signed-in user or `401`.

Login and signup are rate-limited per IP (`AUTH_LOGIN_RATE_LIMIT_MAX`,
`AUTH_SIGNUP_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_WINDOW_MS`). Session lifetime is
`SESSION_TTL_DAYS` (default 14).

## Quick start

```bash
cd server
npm install
cp .env.example .env    # fill in your values; never commit .env
npm run dev
```

The API listens on `http://localhost:4000` by default (`PORT` overrides it).
Requires MongoDB at `MONGODB_URI` (default `mongodb://localhost:27017/safar`).

## Environment variables (see `.env.example`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | HTTP port |
| `MONGODB_URI` | `mongodb://localhost:27017/safar` | MongoDB connection string |
| `GEMINI_API_KEY` | — | Gemini itinerary generation via `@google/genai` |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model override |
| `GEOAPIFY_API_KEY` | — | Geoapify Places POI search |
| `NOMINATIM_USER_AGENT` | `SafarMVP/1.0 (https://github.com/alshadnjr/safar-mvp)` | Identifying User-Agent for Nominatim; set your own app name/contact |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins |
| `JSON_BODY_LIMIT` | `10kb` | Max JSON body size |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Rate limit window for `/api` |
| `RATE_LIMIT_MAX` | `100` | Max requests per window per IP |

## Endpoints

- `GET /health`
  - Returns `{ "status": "ok" }`; not rate limited.

- `POST /api/itinerary`
  - Body: `{ destination, days, budget, people, interests[] }`
  - Validation: `destination` trimmed, required, 1–100 chars; `days` integer
    1–30 (default 1); `people` integer 1–50 (default 1); `budget` number ≥ 0
    (default 0); `interests` optional array of ≤ 10 strings, each 1–50 chars.
  - Returns generated AI itinerary JSON (falls back to dummy if AI fails).
  - `400` on invalid input.

- `POST /api/itinerary/save`
  - Body/validation: same as above
  - Returns `{ id, createdAt, generated }`

- `GET /api/itinerary/:id`
  - Returns the saved itinerary document (`400` malformed id, `404` not found)

- `GET /api/local-experiences?destination=<city>`
  - Destination is trimmed and must be 1–100 chars (`400` otherwise)
  - Returns local POIs (restaurants, attractions, etc.) for a given city
  - Geocoding powered by OpenStreetMap Nominatim (with `NOMINATIM_USER_AGENT`)
  - Places search powered by Geoapify Places API

Rate limiting applies to `/api/*`; oversized bodies return `413` JSON and
malformed JSON returns `400` JSON.

## Local Experiences Flow

- Uses OpenStreetMap Nominatim for geocoding (requires a valid User-Agent;
  configure `NOMINATIM_USER_AGENT`).
- Uses Geoapify Places API for POI search across multiple categories.
- Results are cached in MongoDB for 24 hours.
- Itinerary generation incorporates these local experiences as prompt context.

## External Dependencies

- OpenStreetMap Nominatim (Geocoding)
- Geoapify Places API (POI Search) — requires `GEOAPIFY_API_KEY`
- Gemini AI (Itinerary Generation) — requires `GEMINI_API_KEY`

## Lint, test, audit

```bash
npm run lint
npm test                # spawns a temporary local mongod and removes it afterwards
npm audit --audit-level=moderate
```

Tests need `mongod` on `PATH`, or set `SAFAR_TEST_MONGO_URI` to a disposable
test database (used by CI). Tests never touch your development database.

## Notes

- Uses Mongoose for persistence. Schemas are in `src/models/Itinerary.js` and
  `src/models/LocalExperience.js`.
- `src/app.js` builds the Express app (no listen/DB) for testability;
  `src/index.js` loads dotenv, connects MongoDB and starts listening.
