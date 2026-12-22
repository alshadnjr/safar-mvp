const crypto = require('node:crypto');
const Session = require('../models/Session');
const User = require('../models/User');

const COOKIE_NAME = 'safar_session';
const TOKEN_BYTES = 32;
const ONE_HOUR_MS = 60 * 60 * 1000;

function parsePositiveInt(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function sessionTtlMs() {
  return parsePositiveInt(process.env.SESSION_TTL_DAYS, 14) * 24 * ONE_HOUR_MS;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function parseCookies(header) {
  const cookies = {};
  if (typeof header !== 'string' || !header) return cookies;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 1) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!name || cookies[name] !== undefined) continue;
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

function readSessionToken(req) {
  return parseCookies(req.headers.cookie)[COOKIE_NAME] || null;
}

async function createSession(userId, res, previousToken) {
  if (typeof previousToken === 'string' && previousToken.length > 0) {
    await Session.deleteOne({ tokenHash: hashToken(previousToken) });
  }
  const token = crypto.randomBytes(TOKEN_BYTES).toString('base64url');
  const ttl = sessionTtlMs();
  const now = new Date();
  await Session.create({
    tokenHash: hashToken(token),
    userId,
    expiresAt: new Date(now.getTime() + ttl),
    lastSeenAt: now,
  });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: ttl });
  return token;
}

async function destroySession(token) {
  if (typeof token !== 'string' || token.length === 0) return;
  await Session.deleteOne({ tokenHash: hashToken(token) });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

async function loadSession(req, _res, next) {
  const token = readSessionToken(req);
  if (!token || token.length < 40 || token.length > 200) return next();
  try {
    const session = await Session.findOne({
      tokenHash: hashToken(token),
      expiresAt: { $gt: new Date() },
    }).lean();
    if (!session) return next();

    const user = await User.findById(session.userId).lean();
    if (!user) {
      await Session.deleteOne({ _id: session._id });
      return next();
    }

    req.sessionId = session._id;
    req.sessionToken = token;
    req.user = {
      id: String(user._id),
      email: user.email,
      preferences: {
        theme: user.preferences?.theme || 'system',
        currency: user.preferences?.currency || 'INR',
      },
    };

    const lastSeen = session.lastSeenAt ? new Date(session.lastSeenAt).getTime() : 0;
    if (Date.now() - lastSeen > ONE_HOUR_MS) {
      Session.updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date() } }).catch(() => {});
    }
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: { code: 'unauthenticated', message: 'Sign in to continue.' },
    });
  }
  return next();
}

module.exports = {
  COOKIE_NAME,
  hashToken,
  parseCookies,
  readSessionToken,
  createSession,
  destroySession,
  clearSessionCookie,
  loadSession,
  requireAuth,
  cookieOptions,
};
