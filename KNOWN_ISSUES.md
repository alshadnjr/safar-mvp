# Known issues (audit baseline)

This file records the audit findings that are **not yet fixed** and the tests that
pin down current (buggy) behaviour. Characterization tests that encode a bug are
marked `[KNOWN BUG: ...]` in the test name; they are intentionally updated to
assert the correct behaviour in the stage that fixes them. Nothing here is
suppressed to make CI artificially green.

Status as of **Stage 1** (tests + lint + CI + lockfile).

## Dependency audit failures

Current `npm audit` results (before `npm audit fix` in Stage 3):

- **server:** 3 critical, 6 high, 2 moderate (11 total)
- **client:** 1 critical, 0 high, 1 moderate (2 total)

The CI `audit` job reports these honestly and is expected to fail until Stage 3.

### Expected to be fixed by `npm audit fix` (no `--force`)

- server: `body-parser` (high), `brace-expansion` (high), `follow-redirects` (high), `proxy-addr` (critical)
- client: nothing (both issues need a Vite major bump)

### Requires a major upgrade (needs approval in Stage 3)

- server: `mongoose` 7.x → ≥ 9.11.5 (critical; also pulls `mongodb` ≥ 7.8.0 to fix its critical)
- server: `nodemon` 2.x → 3.x (devDependency; high via `nodemon`/`semver`/`simple-update-notifier`)
- client: `vite` 5.x → 8.x (critical `vite` + moderate `esbuild`)

## Known bugs (characterization tests)

| Finding | Location | Test pinning current behaviour | Fixed in |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` read before `dotenv.config()` | `server/src/index.js`, `server/src/services/itinerary.js` | `server/test/env.test.js` (regression, passing) | **Stage 2 (done)** |
| No input validation: `days` 0 or huge accepted | `server/src/routes/itinerary.js` | `server/test/itinerary.test.js` `[KNOWN BUG: should be 400]` | Stage 4 |
| No input validation: negative `budget` accepted | `server/src/routes/itinerary.js` | `server/test/itinerary.test.js` `[KNOWN BUG: should be 400]` | Stage 4 |
| No input validation: negative `people` accepted | `server/src/routes/itinerary.js` | `server/test/itinerary.test.js` `[KNOWN BUG: should be 400]` | Stage 4 |
| Invalid itinerary id returns 500 instead of 400 | `server/src/routes/itinerary.js` | `server/test/itinerary.test.js` `[KNOWN BUG: should be 400]` | Stage 4 |
| User text interpolated into Gemini prompt as instructions | `server/src/services/itinerary.js` | (covered in Stage 4) | Stage 4 |
| CORS open to all origins, no rate limit, unbounded JSON body | `server/src/app.js` | (covered in Stage 5) | Stage 5 |
| Broken Nominatim `User-Agent` | `server/src/services/localExperiences.js` | (covered in Stage 6) | Stage 6 |
| Hardcoded API URL in client | `client/src/components/ItineraryForm.jsx` | (covered in Stage 6) | Stage 6 |
| Destination input missing `type="text"` | `client/src/components/ItineraryForm.jsx` | (covered in Stage 7) | Stage 7 |
| Budget bar segments invisible (`flex` given raw numbers, not `%`) | `client/src/App.jsx` | (covered in Stage 7) | Stage 7 |
| No UI for local experiences / saved itinerary / loading state / `alert()` | `client/src/` | (covered in Stage 7) | Stage 7 |
| Missing favicon | `client/index.html` | — | Stage 7 |
| Missing `/health` endpoint | `server/src/app.js` | `server/test/health.test.js` (passing) | **Stage 2 (done)** |
| Deprecated Mongoose options `useNewUrlParser` / `useUnifiedTopology` | `server/src/index.js` | — | **Stage 2 (done)** |
| `client/package-lock.json` not committed | repo root | — | **Stage 1 (done)** |
