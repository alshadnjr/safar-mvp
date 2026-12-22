# Known issues (audit baseline)

This file records the audit findings that are **not yet fixed** and the tests that
pin down current (buggy) behaviour. Characterization tests that encode a bug are
marked `[KNOWN BUG: ...]` in the test name; they are intentionally updated to
assert the correct behaviour in the stage that fixes them. Nothing here is
suppressed to make CI artificially green.

Status as of **Stage 8** plus the follow-up Gemini SDK/model fix (see rows marked done).

## Dependency audit failures

Baseline (before Stage 3): **server** 3 critical, 6 high, 2 moderate (11 total);
**client** 1 critical, 0 high, 1 moderate (2 total).

### Fixed by `npm audit fix` (Stage 3, no `--force`)

- server: `body-parser` (high), `brace-expansion` (high), `follow-redirects` (high), `proxy-addr` (critical), `express` / `qs` (moderate)
  - resulting versions: express 4.22.3, qs 6.16.3, body-parser 1.20.9, proxy-addr 2.0.8, follow-redirects 1.16.3, mongoose 7.8.17
- client: none (both issues require a Vite major bump)

### Resolved by approved major upgrades (Stage 3, part 2)

- server: `mongoose` 7.8.17 → 9.13.6 (pulls `mongodb` 7.9.1) — clears critical `mongoose` + `mongodb`
- server: `nodemon` 2.0.22 → 3.1.14 — clears high `nodemon`, `semver`, `simple-update-notifier`
- server: scoped override `nodemon → minimatch@^11.0.21` — clears the moderate `minimatch` advisories pulled in by nodemon 3.1.14
- client: `vite` 5.4.21 → 8.4.5 — clears critical `vite` + moderate `esbuild`

Final after Stage 3: **server 0 vulnerabilities, client 0 vulnerabilities.**
The CI `audit` job now passes.

## Known bugs (characterization tests)

| Finding | Location | Test pinning current behaviour | Fixed in |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` read before `dotenv.config()` | `server/src/index.js`, `server/src/services/itinerary.js` | `server/test/env.test.js` (regression, passing) | **Stage 2 (done)** |
| Retired Gemini model `gemini-1.5-flash` and deprecated `@google/generative-ai` SDK | `server/src/services/itinerary.js`, `server/package.json` | `server/test/env.test.js` (default model, `GEMINI_MODEL` override, JSON output) | **Gemini fix (done)** |
| No input validation: `days` 1-30, `people` 1-50, `budget` ≥ 0, trimmed/length-limited destination, interests | `server/src/validation.js`, routes | `server/test/itinerary.test.js`, `server/test/localExperiences.test.js` (passing) | **Stage 4 (done)** |
| Invalid itinerary id returns 500 instead of 400 | `server/src/routes/itinerary.js` | `server/test/itinerary.test.js` (400 test, passing) | **Stage 4 (done)** |
| User text interpolated into Gemini prompt as instructions | `server/src/services/itinerary.js` | `server/test/prompt.test.js` (passing) | **Stage 4 (done)** |
| CORS open to all origins, no rate limit, unbounded JSON body | `server/src/app.js` | `server/test/cors.test.js`, `ratelimit.test.js`, `bodylimit.test.js` (passing) | **Stage 5 (done)** |
| Broken Nominatim `User-Agent` | `server/src/services/localExperiences.js` | `server/test/nominatimUserAgent.test.js` (passing) | **Stage 6 (done)** |
| Hardcoded API URL in client | `client/src/api.js` (`VITE_API_URL`) | build with custom `VITE_API_URL` inlines it (verified) | **Stage 6 (done)** |
| Destination input missing `type="text"` | `client/src/components/ItineraryForm.jsx` (all text inputs explicit `type="text"`) | lint + build; grep confirms `type="text"` | **Stage 7 (done)** |
| Budget bar segments invisible (`flex` given raw numbers, not `%`) | `client/src/components/BudgetBar.jsx` (`width: ${pct}%` + category colors) | SSR render check: segments 40%/30%/20%/10% + zero-budget empty state | **Stage 7 (done)** |
| Local experiences UI | `client/src/components/LocalExperiences.jsx` | SSR render check + bundle strings | **Stage 7 (done)** |
| Load saved itinerary UI | `client/src/components/LoadItinerary.jsx` + `App.jsx` normalization | SSR render check + bundle strings | **Stage 7 (done)** |
| Loading state for generate/save/search/load | `ItineraryForm.jsx`, `LocalExperiences.jsx`, `LoadItinerary.jsx` | buttons show Generating/Saving/Searching/Loading + status notices (bundle check) | **Stage 7 (done)** |
| `alert()` used for errors/save confirmation | replaced with inline `role="status"` / `role="alert"` notices | grep for `alert(` in `client/src` returns none | **Stage 7 (done)** |
| Missing favicon | `client/index.html` + `client/public/favicon.svg` | build copies `dist/favicon.svg`; preview HTTP 200 `image/svg+xml` | **Stage 7 (done)** |
| Missing `/health` endpoint | `server/src/app.js` | `server/test/health.test.js` (passing) | **Stage 2 (done)** |
| Deprecated Mongoose options `useNewUrlParser` / `useUnifiedTopology` | `server/src/index.js` | — | **Stage 2 (done)** |
| `client/package-lock.json` not committed | repo root | — | **Stage 1 (done)** |
| Missing `.env.example` files / README setup (incl. no-login notice) | `server/.env.example`, `client/.env.example`, `.env.example`, `README.md`, `server/README.md`, `client/README.md` | documents all env vars used in code | **Stage 8 (done)** |
