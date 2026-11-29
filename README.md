# SAFAR MVP

AI tourism trip-planner built for **Smart India Hackathon 2026**.

## Features

Implemented in this MVP:
- **AI Itinerary Generator (Google Gemini):** Generates multi-day travel itineraries (`POST /api/itinerary`, `POST /api/itinerary/save`, `GET /api/itinerary/:id`) using `gemini-1.5-flash` enriched with local POI context, with an automatic fallback generator if Gemini is unavailable.
- **Budget Breakdown:** Computes and displays per-day and category budgets (`food`, `activities`, `transport`, `misc`) alongside estimated per-activity costs.
- **Geoapify Local Experiences:** Geocodes destinations via OpenStreetMap Nominatim, fetches nearby restaurants, attractions, arts/crafts, and cultural places via the Geoapify Places API (`GET /api/local-experiences?destination=<city>`), and caches results in MongoDB for 24 hours.

Planned (not yet implemented):
- **Weather-triggered real-time replanning** is planned and not yet implemented in this codebase.

## Tech Stack

- **Frontend (`client/`):** React 18, Vite 5, Axios
- **Backend (`server/`):** Node.js, Express 4, Mongoose (MongoDB), dotenv, CORS
- **APIs:** Google Gemini API (`@google/generative-ai`), Geoapify Places API, OpenStreetMap Nominatim

## Folder Structure

```text
safar-mvp/
├─ .env.example
├─ .gitignore
├─ README.md
├─ client/
│  ├─ index.html
│  ├─ package.json
│  └─ src/
│     ├─ App.jsx
│     ├─ main.jsx
│     ├─ styles.css
│     └─ components/
│        ├─ ItineraryCard.jsx
│        └─ ItineraryForm.jsx
└─ server/
   ├─ .env.example
   ├─ package.json
   ├─ package-lock.json
   └─ src/
      ├─ index.js
      ├─ models/
      │  ├─ Itinerary.js
      │  └─ LocalExperience.js
      ├─ routes/
      │  ├─ itinerary.js
      │  └─ localExperiences.js
      └─ services/
         ├─ itinerary.js
         └─ localExperiences.js
```

## Environment Variables

Configure these in `server/.env` (see `.env.example` / `server/.env.example`):

- `MONGODB_URI`
- `PORT`
- `GEOAPIFY_API_KEY`
- `GEMINI_API_KEY`

## Setup & Run

Ensure MongoDB is running locally (or provide `MONGODB_URI` in `server/.env`).

### 1. Backend (`server/`)

```bash
cd server
npm install
cp .env.example .env
# add GEOAPIFY_API_KEY and GEMINI_API_KEY to .env
npm run dev
```

The Express API listens on `http://localhost:4000` by default.

### 2. Frontend (`client/`)

```bash
cd client
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:5173` by default and sends requests to `http://localhost:4000/api/itinerary`.

---

Built for Smart India Hackathon 2026
