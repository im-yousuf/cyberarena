// ─────────────────────────────────────────────
// routes/learn.js — Wikipedia-powered learning API
// ─────────────────────────────────────────────
const express = require('express');
const axios   = require('axios');

const router = express.Router();

// GET /api/learn?q=topic
// fetches Wikipedia summary for provided topic
router.get('/', async (req, res) => {
  const q = (req.query.q || '').trim() || 'Cyber security';
  console.log('learn API called, q=', q);
  const endpoint = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q)}`;

  try {
    let data;
    try {
      const wikiRes = await axios.get(endpoint, {
        headers: { 'User-Agent': 'CyberArena/1.0 (example@example.com)' },
      });
      data = wikiRes.data;
    } catch (innerErr) {
      // if the page wasn't found, try a search query
      if (innerErr.response && innerErr.response.status === 404) {
        const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&utf8=1`;
        const searchRes = await axios.get(searchUrl, { headers: { 'User-Agent': 'CyberArena/1.0 (example@example.com)' } });
        const first = searchRes.data.query.search[0];
        if (first) {
          // fetch summary for the top result
          const title = first.title;
          const summaryRes = await axios.get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, {
            headers: { 'User-Agent': 'CyberArena/1.0 (example@example.com)' },
          });
          data = summaryRes.data;
        } else {
          throw innerErr; // rethrow to caught below
        }
      } else {
        throw innerErr; // some other error
      }
    }

    // if Wikipedia gave us nothing useful, fall back to DuckDuckGo instant answer
    if (!data || !data.extract) {
      console.log('falling back to DuckDuckGo for', q);
      try {
        const ddgRes = await axios.get('https://api.duckduckgo.com', {
          params: { q, format: 'json', no_html: 1, skip_disambig: 1 },
          headers: { 'User-Agent': 'CyberArena/1.0 (example@example.com)' },
        });
        if (ddgRes.data && ddgRes.data.AbstractText) {
          data = {
            title: ddgRes.data.Heading || q,
            extract: ddgRes.data.AbstractText,
            content_urls: { desktop: { page: ddgRes.data.AbstractURL } },
          };
        }
      } catch (ddgErr) {
        console.warn('DuckDuckGo fallback failed:', ddgErr.message || ddgErr);
      }
    }

    if (!data || !data.extract) {
      // still nothing to show
      throw new Error('no summary found');
    }

    // send trimmed payload
    res.json({
      title: data.title,
      extract: data.extract,
      description: data.description,
      content_urls: data.content_urls,
    });
  } catch (err) {
    console.error('Wikipedia API error:', err.message || err);
    const status = err.response?.status || 500;
    res.status(status === 404 ? 404 : 500).json({ message: 'Wikipedia lookup failed' });
  }
});

module.exports = router;
