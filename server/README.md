Server (Express + Mongoose)

Quick start

cd server
npm install
# ensure MongoDB is running locally or set MONGODB_URI in environment
# Copy .env.example to .env and fill in your API keys
npm run dev

Endpoints
- POST /api/itinerary
  - Body: { destination, days, budget, people, interests[] }
  - Returns: generated AI itinerary JSON (falls back to dummy if AI fails)

- POST /api/itinerary/save
  - Body: same as above
  - Returns: { id, createdAt, generated }

- GET /api/itinerary/:id
  - Returns saved itinerary document

- GET /api/local-experiences?destination=<city>
  - Returns local POIs (restaurants, attractions, etc.) for a given city
  - Geocoding powered by OpenStreetMap Nominatim
  - Places search powered by Geoapify Places API

Local Experiences Flow
- Uses OpenStreetMap Nominatim for geocoding (requires a custom User-Agent).
- Uses Geoapify Places API for POI search across multiple categories.
- Results are cached in MongoDB for 24 hours.
- Itinerary generation incorporates these local experiences as context for Gemini AI.

External Dependencies
- OpenStreetMap Nominatim (Geocoding)
- Geoapify Places API (POI Search) - Requires `GEOAPIFY_API_KEY`
- Gemini AI (Itinerary Generation) - Requires `GEMINI_API_KEY`

Notes
- Uses Mongoose for persistence. Schema in src/models/Itinerary.js and src/models/LocalExperience.js
