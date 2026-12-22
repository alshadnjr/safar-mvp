const express = require('express');
const router = express.Router();
const { getLocalExperiences } = require('../services/localExperiences');
const { validateDestination } = require('../validation');

// GET /api/local-experiences?destination=<city>
router.get('/', async (req, res) => {
  const destinationResult = validateDestination(req.query.destination);
  if (!destinationResult.valid) {
    return res.status(400).json({ error: destinationResult.error });
  }

  try {
    const results = await getLocalExperiences(destinationResult.value);
    return res.json(results);
  } catch (error) {
    console.error('Route error in /api/local-experiences:', error.message);
    if (error.message === 'Could not locate destination') {
      return res.status(404).json({ error: 'Could not locate destination' });
    }
    return res.status(500).json({ error: 'Failed to fetch local experiences' });
  }
});

module.exports = router;
