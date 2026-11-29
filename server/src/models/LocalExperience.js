const mongoose = require('mongoose');

const LocalExperienceSchema = new mongoose.Schema({
  destination: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  results: {
    type: Array,
    default: [],
  },
  fetchedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('LocalExperience', LocalExperienceSchema);
