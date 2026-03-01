// ─────────────────────────────────────────────
// server/server.js — CyberArena Express Server
// ─────────────────────────────────────────────
require('dotenv').config();

const express   = require('express');
const mongoose  = require('mongoose');
const cors      = require('cors');
const path      = require('path');

const authRoutes    = require('./routes/auth');
const gameRoutes    = require('./routes/games');
const userRoutes    = require('./routes/users');
const threatRoutes  = require('./routes/threats');
const learnRoutes   = require('./routes/learn');

const app  = express();
const PORT = process.env.PORT || 5000;

// ensure we have a JWT secret for signing tokens
if (!process.env.JWT_SECRET) {
  console.warn('⚠️  JWT_SECRET not defined in environment; tokens will be insecure');
}

// ── Middleware ────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5000',
  credentials: true,
}));
app.use(express.json());                          // parse JSON request bodies
app.use(express.urlencoded({ extended: false })); // parse URL-encoded bodies

// ── Serve static client files ─────────────────
// All HTML/CSS/JS files live in the /client folder
app.use(express.static(path.join(__dirname, '../client')));

// ── API Routes ────────────────────────────────
app.use('/api/auth',    authRoutes);
app.use('/api/games',   gameRoutes);
app.use('/api/users',   userRoutes);
app.use('/api/threats', threatRoutes);
app.use('/api/learn', learnRoutes);

// ── Health check ──────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Catch-all: serve index.html for any non-API route ──
app.get('*', (req, res) => {
  // Only serve HTML for non-API requests
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../client/index.html'));
  } else {
    res.status(404).json({ message: 'API route not found' });
  }
});

// ── Connect to MongoDB, then start server ─────
// Determine MongoDB URI, provide helpful warning if missing
const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/cyberarena';
if (!process.env.MONGODB_URI) {
  console.warn('⚠️  MONGODB_URI not set; defaulting to', mongoUri);
}

mongoose
  .connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => {
    console.log('✅ MongoDB connected successfully');
  })
  .catch((err) => {
    console.error('❌ MongoDB connection failed:', err.message);
    console.error('   Continuing without database; some features may not work.');
  })
  .finally(() => {
    // start server regardless of DB result
    app.listen(PORT, () => {
      console.log(`🚀 CyberArena server running on http://localhost:${PORT}`);
    });
  });
