const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 254,
  },
  passwordHash: { type: String, required: true, select: false },
  preferences: {
    theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
    currency: { type: String, enum: ['INR', 'USD'], default: 'INR' },
  },
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
