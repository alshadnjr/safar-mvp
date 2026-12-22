const express = require('express');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { hashPassword, verifyPassword, verifyMissingUser } = require('../auth/password');
const { validateSignupBody, validateLoginBody } = require('../auth/validation');
const {
  createSession,
  destroySession,
  clearSessionCookie,
  readSessionToken,
  requireAuth,
} = require('../auth/session');

const router = express.Router();

function parsePositiveInt(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function attemptLimiter(maxEnvName, defaultMax) {
  return rateLimit({
    windowMs: parsePositiveInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    limit: parsePositiveInt(process.env[maxEnvName], defaultMax),
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: { code: 'rate_limited', message: 'Too many attempts, please try again later.' },
      });
    },
  });
}

const signupLimiter = attemptLimiter('AUTH_SIGNUP_RATE_LIMIT_MAX', 10);
const loginLimiter = attemptLimiter('AUTH_LOGIN_RATE_LIMIT_MAX', 20);

function publicUser(user) {
  const preferences = user && user.preferences ? user.preferences : {};
  return {
    id: String(user._id),
    email: user.email,
    preferences: {
      theme: preferences.theme || 'system',
      currency: preferences.currency || 'INR',
    },
  };
}

function sendFieldsError(res, fields) {
  return res.status(400).json({
    error: {
      code: 'validation_failed',
      message: 'Check the highlighted fields.',
      fields,
    },
  });
}

router.post('/signup', signupLimiter, async (req, res) => {
  const validation = validateSignupBody(req.body);
  if (!validation.valid) return sendFieldsError(res, validation.fields);
  const { email, password } = validation.value;

  try {
    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return res.status(409).json({
        error: { code: 'email_taken', message: 'An account with this email already exists.' },
      });
    }

    const passwordHash = await hashPassword(password);
    let user;
    try {
      user = await User.create({ email, passwordHash });
    } catch (err) {
      if (err && err.code === 11000) {
        return res.status(409).json({
          error: { code: 'email_taken', message: 'An account with this email already exists.' },
        });
      }
      throw err;
    }

    await createSession(user._id, res, req.sessionToken);
    return res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    console.error('Signup failed:', err.message);
    return res.status(500).json({ error: { code: 'internal_error', message: 'Could not create the account.' } });
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  const validation = validateLoginBody(req.body);
  if (!validation.valid) return sendFieldsError(res, validation.fields);
  const { email, password } = validation.value;

  try {
    const user = await User.findOne({ email }).select('+passwordHash');
    const valid = user
      ? await verifyPassword(password, user.passwordHash)
      : await verifyMissingUser(password);

    if (!valid) {
      return res.status(401).json({
        error: { code: 'invalid_credentials', message: 'Email or password is incorrect.' },
      });
    }

    await createSession(user._id, res, req.sessionToken);
    return res.json({ user: publicUser(user) });
  } catch (err) {
    console.error('Login failed:', err.message);
    return res.status(500).json({ error: { code: 'internal_error', message: 'Could not sign in.' } });
  }
});

router.post('/logout', async (req, res) => {
  try {
    const token = req.sessionToken || readSessionToken(req);
    await destroySession(token);
    clearSessionCookie(res);
    return res.status(204).end();
  } catch (err) {
    console.error('Logout failed:', err.message);
    clearSessionCookie(res);
    return res.status(500).json({ error: { code: 'internal_error', message: 'Could not sign out.' } });
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
