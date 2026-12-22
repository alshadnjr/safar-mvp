# Safar MVP audit report

Date: 2026-12-22. Working tree: `work/safar-audit` (clone of `safar-mvp-audit`,
branch `feat/ui-redesign`, HEAD `14830b0`). Source of new work:
`slice/` at `59d7385` (read-only, left untouched).

No push, no merge to `main`, no `gh`, no visibility change, and `.env` was not
read. User data in tests used fake `@example.test` accounts and a throwaway
MongoDB.

## 1. Histories brought together

`safar-mvp-audit` was at `3ecef30`; `slice/` carried six commits on top of it:
`6f6e030`, `e6eb1b9`, `2132265`, `8bb1ee5`, `ea3b158`, `59d7385`. They were
brought into `work/safar-audit` in order without conflict, preserving the
local uncommitted client lockfile sync as its own commit. Final linear
history:

```
14830b0 Raise scrypt cost to N=2^17 with a 256 MB memory limit
90f30a8 Show mobile Map and Budget as full tabs
a03c0d5 Match auth screens to the Safar design system
e45b96b Sync client lockfile with package.json
59d7385 Add account auth and owner-scoped saved trips
ea3b158 Scope legacy styles and label fixture weather as sample forecast
8bb1ee5 Fix QA findings in Phase 1 slice
2132265 Map WMO weather codes with a lookup table
e6eb1b9 Add Phase 1 itinerary slice in TypeScript
6f6e030 Require TypeScript for new client code and approval before merging to main
3ecef30 Revise Safar design with wireframes
```

The working tree is clean. `slice/` is still clean at `59d7385`.

## 2. Checks run on the final tree

All run in `work/safar-audit` on HEAD `14830b0`.

| Check | Result |
|---|---|
| `cd server && npm run lint` | passed, exit 0, no findings |
| `cd server && npm test` | passed, exit 0: 61 tests, 61 pass, 0 fail, 11 suites (temporary local `mongod` per run) |
| `cd client && npm run typecheck` | passed, exit 0 |
| `cd client && npm run lint` | passed, exit 0 |
| `cd client && npm run build` | passed, exit 0 (416 ms; only the known benign rolldown warnings about `"use client"` in `react-router`) |

Server test tail:

```
ℹ tests 61
ℹ suites 11
ℹ pass 61
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

The 61 tests include signup, login, logout, hashed session tokens in
`httpOnly` cookies, auth and API rate limits (429), anonymous access to saved
itineraries returning 401, and two users who get 404 for each other's trips.
The password test asserts the stored hash format `scrypt$131072$8$1$`
(N = 2^17, r = 8, p = 1) and the scrypt memory limit is 256 MB.

## 3. Browser run (Playwright Chromium, headless)

Run at 17:24 IST against the built client and API on ports 3100/4100 with a
throwaway MongoDB (`/tmp/safar-mongo-audit`, removed afterwards) and fake
accounts `audit-a-*@example.test` / `audit-b-*@example.test` (removed with the
database). Viewports: desktop 1280px and mobile 390px, light and dark (4
runs). The same client tree was then committed at 17:26 (`e45b96b`,
`a03c0d5`, `90f30a8`); `14830b0` changed only server scrypt cost and its test.

| Flow | desktop-light | desktop-dark | mobile-light | mobile-dark |
|---|---|---|---|---|
| Sign up | 201 | 201 | 201 | 201 |
| Save trip | 200 | 200 | 200 | 200 |
| Load own trip | 200 | 200 | 200 | 200 |
| Log out | yes | yes | yes | yes |
| Log in again | 200 | 200 | 200 | 200 |
| Second user opens trip | 404 Not found | 404 | 404 | 404 |
| Second user via API | 404 | 404 | 404 | 404 |
| Anonymous via API | 401 | 401 | 401 | 401 |
| `/trips/sample` title | Lisbon, 5 days | same | same | same |
| Weather label | "Sample forecast" | same | same | same |
| Replan sheet label | "Sample forecast" | same | same | same |
| Replan accept + undo | passed | passed | passed | passed |
| Map tiles loaded | 6 | 6 | 1 | 1 |
| Mobile Map tab visible after switching | n/a | n/a | top 414, bottom 696 of 844 viewport | same |
| Horizontal overflow | none (1280/1280) | none | none (390/390) | none |
| Page errors | 0 | 0 | 0 | 0 |

Console errors in each run are only the expected 404 from the second-user
404 test (the app logs the failed fetch). OSM tile requests aborted on tab
switch are the browser cancelling tile loads, not a rendering failure.

Screenshots (54 PNGs) were originally captured in `docs/screenshots/e2e/`, covering home,
signup, login, planner, saved trip, second-user denied, sample
timeline/map/replan/replan-accepted, and logged-out at both viewports and
themes. Those bulk QA captures were removed before opening the pull request;
the curated current screenshots remain in `docs/screenshots/readme/`.

## 4. Critique against DESIGN.md and fixes

Compared the running screens with `DESIGN.md` sections 3, 5 and 12:

1. Legacy `.panel` rule from the old stylesheet leaked dark boxes around the
   weather and map panels. Fixed by scoping legacy rules (`ea3b158`).
2. Fixture weather claimed a real Open-Meteo fetch. Now labelled "Sample
   forecast" on the trip view, weather strip and replan sheet (`ea3b158`).
3. Auth screens did not follow the Safar token system (colours, typography,
   spacing, light/dark). Reworked to match the design tokens (`a03c0d5`).
4. On mobile, Map and Budget were hidden instead of behaving as full tabs
   per the wireframe, and the map rendered off-screen. They are now full
   tabs and the map is within the viewport (`90f30a8`).

## 5. Accounts, ownership and storage

- Passwords: scrypt, N = 2^17, r = 8, p = 1, 64-byte key, random salt per
  user, constant-time compare, plus a dummy scrypt run for unknown emails.
- Sessions: random 32-byte token in cookie `safar_session`; only its SHA-256
  hash is stored. Cookie is `httpOnly`, `SameSite=Lax`, `Secure` when
  `NODE_ENV=production`, 14-day TTL by default; logout deletes the session
  row and clears the cookie.
- Rate limits: general `/api` limit (100 per 15 min by default), signup
  (10 per 15 min) and login (20 per 15 min), returning 429 JSON. `/health`
  is not limited.
- Ownership: every saved itinerary has `ownerId`; all trip read/load routes
  require a session, and another user's trip returns 404 (anonymous gets
  401). Anonymous access to saved itineraries is removed.

Where user data is stored: the MongoDB configured by `MONGODB_URI` (default
`mongodb://localhost:27017/safar`).

What is stored:
- `users`: email, scrypt password hash (`select: false`), preferences
  (theme, INR/USD currency), created/updated timestamps.
- `sessions`: SHA-256 of the session token, user id, expiry (TTL index),
  last-seen timestamp.
- `itineraries`: owner id, destination, people, days, budget, interests,
  generated days/activities/budget breakdown, created timestamp.

Still unsafe or missing before deployment:
- MongoDB has no auth/TLS configured by default and the URI default is
  localhost without credentials; production needs a managed or authenticated
  database and secrets injected from the environment.
- `Secure` cookies depend on `NODE_ENV=production`; production must run
  behind HTTPS and set it. `trust proxy` is not configured, so if a proxy
  terminates TLS the limiter sees the proxy IP.
- Rate limits are in-memory per process (reset on restart, not shared across
  instances); a shared store is needed when scaling.
- No email verification, password reset, session listing/revocation per
  device, or account lockout beyond rate limits.
- CORS allowlist and cookie settings still need the final production origin
  added; the JSON body limit is 10 KB.
- No CSRF token beyond `SameSite=Lax`; acceptable for same-origin JSON but
  should be revisited if cross-site use is ever allowed.
- Data retention/deletion and backups are not implemented, and there is no
  audit logging.

## 6. Passed, failed, not checked

Failed: none in the checks listed above.

Passed: all six history commits and local commits applied cleanly; server
lint, server tests (61/61 including two-user isolation and scrypt N=2^17),
client typecheck, lint, build; browser checks at 1280px and 390px, light and
dark for signup, login, logout, save/load, second-user 404, sample weather
label, map tiles and replan accept/undo; mobile Map tab; no horizontal
overflow; no page errors.

Not checked (outside this pass or blocked):
- `npm audit` and `gitleaks` (not installed/run this turn).
- Automated axe accessibility scan and measured contrast on running pixels.
- Second full suite run from a clean temporary clone.
- 360px and 768px viewports; real-device mobile browser.
- Real Open-Meteo forecast and real (non-sample) replan; external network
  weather path was not exercised, only the labelled sample fixture.
- Place details, sharing/revoke, export/PDF, itinerary editing and actual
  spend entry (later build phases, not part of this slice).
- 20-second demo video and GIF (existing `docs/demo.mp4` and `docs/demo.gif`
  were not regenerated).
- Production deployment, HTTPS cookie behaviour and proxy settings.

## 7. Real-project integration, full audit & clean-clone re-run

Date: 2026-12-22. Branch: `feat/ui-redesign`.

- Source repo: `work/safar-audit` (HEAD `b2a0105`, which includes `14830b0`
  plus `d3642a0` browser QA screenshots and `b2a0105` initial `REPORT.md`).
- Fast-forwarded cleanly from `3ecef30` to `b2a0105` (`git pull --ff-only`).

### Accessibility fixes (`bce767e`)

The first `axe-core` WCAG 2.0/2.1 A/AA run against the built app caught 2
serious violation rules (8 total hits across 16 scans):

```
FAIL desktop-light / (1 violation rules)
   - [serious] color-contrast (1): .btn-primary
FAIL desktop-light /trips/sample (1 violation rules)
   - [serious] label-content-name-mismatch (5): .rail-btn
(same on desktop-dark, mobile-light, mobile-dark)
```

Fixed in `bce767e` (`Fix axe contrast and label-in-name violations`):
- `client/src/styles.css`: darkened `.app-root .btn-primary` background from
  `#7c5cff` to `#5b3df5` with white text.
- `client/src/trip/RouteRail.tsx`: marked `.rail-num` `aria-hidden="true"` and
  moved date/rain/activity metadata from `aria-label` into `.sr-only` text so
  the visible label matches the accessible name.

### Final suite results (real project and clean temporary clone)

Clean temporary clone created at `/tmp/safar-clean-clone` from `bce767e`.

| Check | Real project | Clean clone (`/tmp/safar-clean-clone`) |
| --- | --- | --- |
| `server && npm ci` | passed | passed |
| `server && npm audit` | 0 vulnerabilities | 0 vulnerabilities |
| `server && npm run lint` | passed, exit 0 | passed, exit 0 |
| `server && npm test` | passed: 61/61, 11 suites | passed: 61/61, 11 suites |
| `client && npm ci` | passed | passed |
| `client && npm audit` | 0 vulnerabilities | 0 vulnerabilities |
| `client && npm run lint` | passed, exit 0 | passed, exit 0 |
| `client && npm run typecheck` | passed, exit 0 | passed, exit 0 |
| `client && npm run build` | passed, exit 0 (393 ms) | passed, exit 0 (728 ms) |
| `gitleaks detect --source .` | 25 commits scanned, no leaks found | 26 commits scanned, no leaks found |
| `axe-core` (1280px & 390px, light & dark) | passed: 0 violations / 16 scans | passed: 0 violations / 16 scans |

Key command output tails from the clean clone:

```
=== CLONE SERVER ===
found 0 vulnerabilities
ℹ tests 61
ℹ suites 11
ℹ pass 61
ℹ fail 0
=== CLONE CLIENT ===
found 0 vulnerabilities
✓ built in 728ms
=== CLONE GITLEAKS ===
5:40PM INF 26 commits scanned.
5:40PM INF scanned ~642641 bytes (642.64 KB) in 156ms
5:40PM INF no leaks found
=== CLONE AXE ===
Total violation rule hits across 16 scans: 0
```

### Updated passed / failed / not checked

- **Passed:** fast-forward merge; server `npm ci`, `npm audit`, `lint`, `test`
  (61/61); client `npm ci`, `npm audit`, `lint`, `typecheck`, `build`;
  `gitleaks` (no leaks); `axe-core` at 1280px and 390px in light and dark
  modes (0 violations after `bce767e`); all checks repeated and passed in
  `/tmp/safar-clean-clone`; fresh README screenshots captured and `README.md`
  rewritten to match only implemented behavior.
- **Failed:** none remaining (the 2 initial `axe` violations were fixed in
  `bce767e` and verified clear).
- **Not checked:** 360px / 768px viewports and real mobile devices; live
  Open-Meteo weather fetch and real (non-sample) replanning; production HTTPS /
  `trust proxy` / authenticated MongoDB deployment; `docs/demo.mp4` and
  `docs/demo.gif` were intentionally not regenerated or presented as current.

### First CI run failure and per-file DB isolation fix

The first GitHub Actions CI run on PR #2 (`51056448434`) passed `Server lint`,
`Client lint`, and `Dependency audit`, but failed `Server tests (temp MongoDB)`
(56 pass, 5 fail):

- `auth.test.js` runs `dropDatabase()` in `beforeEach`.
- CI sets a single shared `SAFAR_TEST_MONGO_URI` (`safar_ci_test`) while
  `node --test test/*.test.js` runs test files in parallel.
- Concurrent suites wiped each other's users and sessions mid-test, causing 4
  failures in `auth.test.js` and 1 in `itinerary.test.js`.

Fix in `server/test/helpers/tempMongo.js`:
- When `SAFAR_TEST_MONGO_URI` is set, derive a unique database name per test
  file (`<base>_<pid>_<randomHex>`, capped at 63 characters) and drop only that
  database inside `stop()` via a short-lived Mongoose connection.
- Local temporary `mongod` behaviour (when `SAFAR_TEST_MONGO_URI` is unset) is
  unchanged. No tests were skipped, weakened, or removed.

Local verification before pushing:
- `npm test` with `SAFAR_TEST_MONGO_URI` (3 consecutive runs against a
  temporary `mongod`): 61/61 pass, 0 fail, 0 skipped on each run.
- `npm test` without `SAFAR_TEST_MONGO_URI`: 61/61 pass, 0 fail, 0 skipped.
- `server && npm run lint`: passed, exit 0.
