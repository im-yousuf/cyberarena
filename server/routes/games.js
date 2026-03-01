// ─────────────────────────────────────────────
// routes/games.js — Game Score Routes (Protected)
// ─────────────────────────────────────────────
const express    = require('express');
const { body, validationResult } = require('express-validator');
const User       = require('../models/User');
const GameResult = require('../models/GameResult');
const { protect } = require('../middleware/auth');

const router = express.Router();

// All routes below require a valid JWT
router.use(protect);

// ─────────────────────────────────────────────
// POST /api/games/score
// Save a completed game's score and update user totals
// Body: { gameName, score }
// ─────────────────────────────────────────────
router.post(
  '/score',
  [
    body('gameName')
      .isIn(['phishing', 'password', 'network', 'soceng'])
      .withMessage('Invalid game name'),
    body('score').isInt({ min: 0 }).withMessage('Score must be a non-negative integer'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: errors.array()[0].msg });
    }

    const { gameName, score } = req.body;
    const userId = req.user._id;

    try {
      // 1. Save game result
      const result = await GameResult.create({ userId, gameName, score });

      // 2. Update user totals atomically
      await User.findByIdAndUpdate(userId, {
        $inc: { totalScore: score, gamesPlayed: 1 },
      });

      res.status(201).json({
        message: 'Score saved',
        result: { gameName, score, date: result.date },
      });
    } catch (err) {
      console.error('Save score error:', err);
      res.status(500).json({ message: 'Failed to save score' });
    }
  }
);

// ─────────────────────────────────────────────
// GET /api/games/history
// Get current user's score history (last 20)
// ─────────────────────────────────────────────
router.get('/history', async (req, res) => {
  try {
    const results = await GameResult.find({ userId: req.user._id })
      .sort({ date: -1 })
      .limit(20)
      .select('gameName score date');

    res.json({ results });
  } catch (err) {
    console.error('History error:', err);
    res.status(500).json({ message: 'Failed to fetch history' });
  }
});

module.exports = router;
