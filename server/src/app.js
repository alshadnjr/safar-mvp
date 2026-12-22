const express = require('express');
const cors = require('cors');
const itineraryRoutes = require('./routes/itinerary');
const localExperiencesRoutes = require('./routes/localExperiences');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/itinerary', itineraryRoutes);
app.use('/api/local-experiences', localExperiencesRoutes);

module.exports = app;
