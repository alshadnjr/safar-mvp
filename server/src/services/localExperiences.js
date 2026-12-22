const axios = require('axios');
const LocalExperience = require('../models/LocalExperience');

// Nominatim requires a valid identifying User-Agent. Deployers should set
// NOMINATIM_USER_AGENT with their app name and contact details.
const DEFAULT_NOMINATIM_USER_AGENT = 'SafarMVP/1.0 (https://github.com/alshadnjr/safar-mvp)';

function getNominatimUserAgent() {
  const configured = process.env.NOMINATIM_USER_AGENT;
  return configured && configured.trim() ? configured.trim() : DEFAULT_NOMINATIM_USER_AGENT;
}

async function getLocalExperiences(destination) {
  const destLower = destination.toLowerCase().trim();
  
  // Check cache
  const cached = await LocalExperience.findOne({ destination: destLower });
  const oneDay = 24 * 60 * 60 * 1000;
  if (cached && (Date.now() - cached.fetchedAt < oneDay)) {
    return cached.results;
  }

  try {
    // Step A: Geocode
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(destination)}&format=json&limit=1`;
    const geoResponse = await axios.get(nominatimUrl, {
      headers: {
        'User-Agent': getNominatimUserAgent(),
      },
    });

    if (!geoResponse.data || geoResponse.data.length === 0) {
      throw new Error('Could not locate destination');
    }

    const { lat, lon } = geoResponse.data[0];

    // Step B: Search places using Geoapify
    const categories = ['catering.restaurant', 'tourism.attraction', 'commercial.arts_and_crafts', 'entertainment.culture'];
    const apiKey = process.env.GEOAPIFY_API_KEY;
    
    if (!apiKey) {
      console.warn('GEOAPIFY_API_KEY is not set in environment variables');
    }
    
    let allResults = [];
    
    for (const category of categories) {
      try {
        const geoapifyUrl = `https://api.geoapify.com/v2/places?categories=${category}&filter=circle:${lon},${lat},10000&limit=15&apiKey=${apiKey}`;
        const placeResponse = await axios.get(geoapifyUrl);
        
        if (placeResponse.data && placeResponse.data.features) {
          const extracted = placeResponse.data.features.map(f => {
            const p = f.properties;
            if (!p.name) return null;
            return {
              name: p.name,
              address: p.formatted,
              category: p.categories ? p.categories[0] : 'general',
              lat: f.geometry.coordinates[1],
              lon: f.geometry.coordinates[0]
            };
          }).filter(Boolean);
          allResults = [...allResults, ...extracted];
        }
      } catch (placeError) {
        console.error(`Error fetching category ${category} from Geoapify:`, placeError.message);
        // Continue with other categories
      }
    }

    // Deduplicate by name and cap at 15
    const uniqueResults = [];
    const names = new Set();
    for (const res of allResults) {
      if (!names.has(res.name)) {
        uniqueResults.push(res);
        names.add(res.name);
      }
      if (uniqueResults.length >= 15) break;
    }

    // Save/Update cache
    if (cached) {
      cached.results = uniqueResults;
      cached.fetchedAt = new Date();
      await cached.save();
    } else {
      await LocalExperience.create({
        destination: destLower,
        results: uniqueResults,
        fetchedAt: new Date()
      });
    }

    return uniqueResults;

  } catch (error) {
    console.error('Error in getLocalExperiences service:', error.message);
    throw error;
  }
}

module.exports = { getLocalExperiences, getNominatimUserAgent };
