const mongoose = require('mongoose');

const ActivitySchema = new mongoose.Schema({
  time: String,
  title: String,
  description: String,
  estimatedCost: Number,
  type: String,
});

const DaySchema = new mongoose.Schema({
  day: Number,
  activities: [ActivitySchema],
});

const BudgetBreakdownSchema = new mongoose.Schema({}, { strict: false });

const ItinerarySchema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  destination: { type: String, required: true },
  people: { type: Number, default: 1 },
  daysCount: { type: Number, default: 1 },
  budget: { type: Number, default: 0 },
  interests: [String],
  generated: {
    totalBudget: Number,
    days: [DaySchema],
    budgetBreakdown: BudgetBreakdownSchema,
  },
  createdAt: { type: Date, default: Date.now },
});

ItinerarySchema.index({ ownerId: 1, createdAt: -1 });

module.exports = mongoose.model('Itinerary', ItinerarySchema);
