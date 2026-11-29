const express = require('express');
const router = express.Router();
const { getLocalExperiences } = require('../services/localExperiences');

// GET /api/local-experiences?destination=<city>
router.get('/', async (req, res) => {
  const { destination } = req.query;
  
  if (!destination) {
    return res.status(400).json({ error: 'Destination is required' });
  }

  try {
    const results = await getLocalExperiences(destination);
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
