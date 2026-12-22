const express = require('express');
const router = express.Router();
const Itinerary = require('../models/Itinerary');
const { generateItinerary } = require('../services/itinerary');
const { validateItineraryInput } = require('../validation');
const { requireAuth } = require('../auth/session');

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;

// Helper: generate dummy itinerary based on input (Fallback)
function generateDummyItinerary({ destination, days = 1, budget = 0, people = 1, interests = [] }) {
  const totalBudget = budget * people;
  const daysArr = [];
  const perDayBudget = Math.round(totalBudget / Math.max(1, days));

  const sampleActivities = [
    { title: 'City tour', type: 'sightseeing', baseCost: 20 },
    { title: 'Local food experience', type: 'food', baseCost: 30 },
    { title: 'Museum visit', type: 'culture', baseCost: 15 },
    { title: 'Beach time', type: 'relax', baseCost: 0 },
    { title: 'Hiking', type: 'adventure', baseCost: 10 },
  ];

  for (let d = 1; d <= days; d++) {
    const activities = [];
    for (let a = 0; a < 2; a++) {
      const sample = sampleActivities[(d + a) % sampleActivities.length];
      activities.push({
        time: a === 0 ? '09:00' : '14:00',
        title: sample.title,
        description: `${sample.title} at ${destination}. Great for ${interests.join(', ') || 'general travelers'}.`,
        estimatedCost: Math.round(sample.baseCost + (perDayBudget * 0.05)),
        type: sample.type,
      });
    }
    daysArr.push({ day: d, activities });
  }

  const budgetBreakdown = {
    totalBudget,
    perDay: perDayBudget,
    categories: {
      food: Math.round(totalBudget * 0.25),
      activities: Math.round(totalBudget * 0.35),
      transport: Math.round(totalBudget * 0.2),
      misc: Math.round(totalBudget * 0.2),
    },
  };

  return {
    destination,
    totalBudget,
    days: daysArr,
    budgetBreakdown,
  };
}

function sendValidationError(res, result) {
  return res.status(400).json({ error: result.errors.join('; '), details: result.errors });
}

// POST /api/itinerary -> returns generated itinerary
router.post('/', async (req, res) => {
  const validation = validateItineraryInput(req.body);
  if (!validation.valid) return sendValidationError(res, validation);
  const input = validation.value;

  try {
    const generated = await generateItinerary(input);
    return res.json(generated);
  } catch (err) {
    console.error('Gemini failed, falling back to dummy:', err.message);
    const generated = generateDummyItinerary(input);
    return res.json(generated);
  }
});

// POST /api/itinerary/save -> generate + save to DB (signed-in users only)
router.post('/save', requireAuth, async (req, res) => {
  const validation = validateItineraryInput(req.body);
  if (!validation.valid) return sendValidationError(res, validation);

  try {
    const input = validation.value;
    let generated;
    try {
      generated = await generateItinerary(input);
    } catch (err) {
      console.error('Gemini failed during save, falling back to dummy:', err.message);
      generated = generateDummyItinerary(input);
    }

    const doc = new Itinerary({
      ownerId: req.user.id,
      destination: input.destination,
      people: input.people,
      daysCount: input.days,
      budget: input.budget,
      interests: input.interests,
      generated,
    });
    await doc.save();
    return res.json({ id: doc._id, createdAt: doc.createdAt, generated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to save itinerary' });
  }
});

// GET /api/itinerary/:id -> retrieve a saved itinerary owned by the signed-in user.
// Another user's id looks the same as a missing one (404).
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  if (!OBJECT_ID_PATTERN.test(id)) {
    return res.status(400).json({ error: 'Invalid itinerary id' });
  }

  try {
    const doc = await Itinerary.findOne({ _id: id, ownerId: req.user.id }).lean();
    if (!doc) return res.status(404).json({ error: 'Not found' });
    return res.json(doc);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch itinerary' });
  }
});

module.exports = router;
