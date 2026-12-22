const { GoogleGenerativeAI } = require("@google/generative-ai");
const { getLocalExperiences } = require("./localExperiences");

let genAI = null;

// Read GEMINI_API_KEY lazily at call time so dotenv has always run first,
// regardless of module load order.
function getGenAI() {
  if (!genAI) {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return genAI;
}

async function generateItinerary({ destination, days, budget, people, interests }) {
  // Step 1: Get local experiences context
  let localData = [];
  try {
    localData = await getLocalExperiences(destination);
  } catch (error) {
    console.warn("Failed to fetch local data for itinerary context, proceeding without it:", error.message);
    // Fallback: localData remains empty
  }

  // Take 5-8 places as context
  const contextPlaces = localData.slice(0, 8);
  const placesContext = contextPlaces.length > 0 
    ? contextPlaces.map(p => `- ${p.name}: ${p.address} (${p.category})`).join('\n')
    : "No specific local recommendations found.";

  const model = getGenAI().getGenerativeModel({ model: "gemini-1.5-flash" });

  const prompt = `
    Generate a ${days}-day travel itinerary for ${people} people visiting ${destination}.
    Budget: ${budget} per person.
    Interests: ${interests && interests.length > 0 ? interests.join(', ') : 'general sightseeing'}.

    Here are some real local places in ${destination} that you should incorporate:
    ${placesContext}

    Instructions:
    1. Incorporate at least 2-3 of the provided local places into the itinerary.
    2. For those specific activities, add a field "localPick": true.
    3. The response MUST be a valid JSON object ONLY. Do not include any extra text.
    4. Use this exact structure:
    {
      "destination": "${destination}",
      "totalBudget": number,
      "days": [
        {
          "day": number,
          "activities": [
            {
              "time": "HH:MM",
              "title": "string",
              "description": "string",
              "estimatedCost": number,
              "type": "string",
              "localPick": boolean
            }
          ]
        }
      ],
      "budgetBreakdown": {
        "totalBudget": number,
        "perDay": number,
        "categories": { "food": number, "activities": number, "transport": number, "misc": number }
      }
    }
  `;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    let text = response.text();
    
    // Clean up JSON if Gemini wraps it in markdown blocks
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      text = jsonMatch[0];
    }
    
    return JSON.parse(text);
  } catch (e) {
    console.error("Gemini Generation Error:", e);
    throw new Error("Failed to generate itinerary with AI", { cause: e });
  }
}

module.exports = { generateItinerary };
