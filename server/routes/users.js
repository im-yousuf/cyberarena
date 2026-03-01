// ─────────────────────────────────────────────
// routes/users.js — User Profile & Leaderboard
// ─────────────────────────────────────────────
const express = require('express');
const User    = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

// ─────────────────────────────────────────────
// GET /api/users/me
// Returns current user's profile (protected)
// ─────────────────────────────────────────────
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
});

// ─────────────────────────────────────────────
// GET /api/users/leaderboard
// Top 10 users by totalScore (public)
// ─────────────────────────────────────────────
router.get('/leaderboard', async (req, res) => {
  try {
    const leaders = await User.find()
      .sort({ totalScore: -1 })
      .limit(10)
      .select('name totalScore gamesPlayed');

    res.json({ leaderboard: leaders });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch leaderboard' });
  }
});

module.exports = router;
