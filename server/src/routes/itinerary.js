const express = require('express');
const router = express.Router();
const Itinerary = require('../models/Itinerary');
const { generateItinerary } = require('../services/itinerary');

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

// POST /api/itinerary -> returns generated itinerary
router.post('/', async (req, res) => {
  const { destination, days, budget, people, interests } = req.body || {};
  if (!destination) return res.status(400).json({ error: 'destination is required' });
  
  try {
    const generated = await generateItinerary({ destination, days, budget, people, interests });
    return res.json(generated);
  } catch (err) {
    console.error('Gemini failed, falling back to dummy:', err.message);
    const generated = generateDummyItinerary({ destination, days, budget, people, interests });
    return res.json(generated);
  }
});

// POST /api/itinerary/save -> generate + save to DB
router.post('/save', async (req, res) => {
  try {
    const { destination, days, budget, people, interests } = req.body || {};
    if (!destination) return res.status(400).json({ error: 'destination is required' });
    
    let generated;
    try {
      generated = await generateItinerary({ destination, days, budget, people, interests });
    } catch (err) {
      console.error('Gemini failed during save, falling back to dummy:', err.message);
      generated = generateDummyItinerary({ destination, days, budget, people, interests });
    }

    const doc = new Itinerary({
      destination,
      people,
      daysCount: days,
      budget,
      interests,
      generated,
    });
    await doc.save();
    return res.json({ id: doc._id, createdAt: doc.createdAt, generated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to save itinerary' });
  }
});

// GET /api/itinerary/:id -> retrieve saved itinerary
router.get('/:id', async (req, res) => {
  try {
    const doc = await Itinerary.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: 'Not found' });
    return res.json(doc);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch itinerary' });
  }
});

module.exports = router;
