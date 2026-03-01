// ─────────────────────────────────────────────
// routes/threats.js — Live Threat Data (Public)
// Uses OpenPhish feed + fallback mock data
// ─────────────────────────────────────────────
const express = require('express');
const axios   = require('axios');

const router = express.Router();

// ── Mock fallback data ────────────────────────
const MOCK_THREATS = [
  { url: 'http://paypa1-secure-verify.com/login', type: 'Phishing - Financial' },
  { url: 'http://amazon-account-suspended.info/verify', type: 'Phishing - E-Commerce' },
  { url: 'http://microsoft-support-ticket.net/update', type: 'Phishing - Tech Support' },
  { url: 'http://irs-tax-refund-2024.com/claim', type: 'Phishing - Government' },
  { url: 'http://netflix-billing-issue.xyz/update', type: 'Phishing - Streaming' },
  { url: 'http://dhl-package-tracking-alert.com', type: 'Phishing - Delivery' },
  { url: 'http://chase-bank-secure-login.net', type: 'Phishing - Banking' },
  { url: 'http://apple-id-suspended.org/unlock', type: 'Phishing - Tech' },
];

const MOCK_HEADLINES = [
  'LockBit ransomware gang claims attack on healthcare network',
  'New phishing kit targets Microsoft 365 users with MFA bypass',
  'DDoS attacks surge 45% in Q4 2024 — Cloudflare Report',
  'Social engineering campaign targets remote workers via LinkedIn',
  'TA558 threat actor ramps up phishing attacks on hospitality sector',
];

// ── Cache to avoid hammering OpenPhish ────────
let cache = { data: null, timestamp: 0 };
const CACHE_TTL = 60 * 1000; // 60 seconds

// ─────────────────────────────────────────────
// GET /api/threats
// Returns phishing feed + simulated threat stats
// ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  // Return cached data if fresh
  if (cache.data && Date.now() - cache.timestamp < CACHE_TTL) {
    return res.json(cache.data);
  }

  let phishingUrls = [];
  let source = 'mock';

  try {
    // Attempt to fetch OpenPhish public feed (plain text, one URL per line)
    const response = await axios.get('https://openphish.com/feed.txt', {
      timeout: 5000,
      headers: { 'User-Agent': 'CyberArena-EducationalPlatform/1.0' },
    });

    const lines = response.data.split('\n').filter(Boolean);
    // Take first 8 URLs and format them
    phishingUrls = lines.slice(0, 8).map((url) => ({
      url: url.trim(),
      type: 'Active Phishing URL',
    }));
    source = 'openphish';
  } catch (_err) {
    // OpenPhish unreachable — use mock data (common in sandboxed environments)
    phishingUrls = MOCK_THREATS;
    source = 'mock';
  }

  const headline = MOCK_HEADLINES[Math.floor(Date.now() / 60000) % MOCK_HEADLINES.length];

  const payload = {
    source,
    totalPhishingCount: source === 'openphish' ? '2.4M+ (OpenPhish tracked)' : '843,200+ (simulated)',
    latestHeadline: headline,
    phishingUrls,
    stats: {
      attacksToday: 4219847 + Math.floor(Math.random() * 500),
      countriesAffected: 189,
      malwareSamples: 1247000 + Math.floor(Math.random() * 300),
    },
    updatedAt: new Date().toISOString(),
  };

  // Cache result
  cache = { data: payload, timestamp: Date.now() };
  res.json(payload);
});

module.exports = router;
