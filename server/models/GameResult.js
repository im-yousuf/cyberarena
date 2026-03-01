// ─────────────────────────────────────────────
// models/GameResult.js — MongoDB Game Result Schema
// ─────────────────────────────────────────────
const mongoose = require('mongoose');

const GameResultSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  gameName: {
    type: String,
    required: true,
    enum: ['phishing', 'password', 'network', 'soceng'], // valid game IDs
  },
  score: {
    type: Number,
    required: true,
    min: 0,
  },
  date: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('GameResult', GameResultSchema);
