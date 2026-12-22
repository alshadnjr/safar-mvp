const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const itineraryRoutes = require('./routes/itinerary');
const localExperiencesRoutes = require('./routes/localExperiences');
const authRoutes = require('./routes/auth');
const { loadSession } = require('./auth/session');

// Local Vite dev server origins are allowed by default. Override in production
// with a comma-separated CORS_ORIGINS environment variable.
const DEFAULT_CORS_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

function getAllowedOrigins() {
  const raw = process.env.CORS_ORIGINS;
  if (!raw || !raw.trim()) return DEFAULT_CORS_ORIGINS;
  return raw.split(',').map((origin) => origin.trim()).filter(Boolean);
}

function parsePositiveInt(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

const app = express();

app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header (curl, health checks, same-origin)
    // need no CORS headers. Only explicitly allowed origins are reflected.
    if (!origin) return callback(null, false);
    return callback(null, getAllowedOrigins().includes(origin));
  },
  credentials: true,
}));

app.use(express.json({ limit: process.env.JSON_BODY_LIMIT || '10kb' }));

const apiLimiter = rateLimit({
  windowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  limit: parsePositiveInt(process.env.RATE_LIMIT_MAX, 100),
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ error: 'Too many requests, please try again later.' });
  },
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', apiLimiter);
app.use('/api', loadSession);
app.use('/api/auth', authRoutes);
app.use('/api/itinerary', itineraryRoutes);
app.use('/api/local-experiences', localExperiencesRoutes);

// Return JSON for body-parser errors (oversized or malformed request bodies).
app.use((err, req, res, _next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
