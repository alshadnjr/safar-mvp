# Client (React + Vite)

React 18 + Vite 8 single-page client for Safar MVP. Requires **Node.js
^20.19.0 || ≥ 22.12.0** (Vite 8). There is **no login or authentication**.

## Quick start

```bash
cd client
npm install
cp .env.example .env    # optional; defaults to http://localhost:4000
npm run dev
```

- Open the Vite URL (usually `http://localhost:5173`).
- The app calls the API at `VITE_API_URL` (default `http://localhost:4000`).
- If you serve the client from another origin, add that origin to the server's
  `CORS_ORIGINS`.

## Environment variables (see `.env.example`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:4000` | Base URL of the API server (no trailing slash) |

Only `VITE_*` variables are exposed to the browser; never put secrets in
`client/.env`.

## UI features

- Generate itineraries with destination, days (1–30), budget, people (1–50),
  and interests, with loading states and inline error/success notices.
- Save an itinerary and load it again by ID from the **Load saved itinerary**
  panel.
- Browse nearby places in the **Local experiences** panel.
- Budget breakdown bar with visible percentage-width category segments.
- Dark themed, mobile responsive, favicon included.
- Phase 1 itinerary slice at `/trips/sample`: sample Lisbon trip with a photo
  credit, weather strip, route rail, day blocks, map, budget summary and a
  demo replan sheet. Add `?state=loading`, `empty`, `error` or `nophoto` to
  exercise those states. The slice module lives in `src/trip/` and is written
  in TypeScript.

## Scripts

```bash
npm run dev       # Vite dev server
npm run lint      # ESLint
npm run typecheck # TypeScript type check (src/trip)
npm run build     # production build to dist/
npm run preview   # preview the production build
npm audit --audit-level=moderate
```
