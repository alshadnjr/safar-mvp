'use strict';

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const request = require('supertest');
const mongoose = require('mongoose');
const { startTempMongo } = require('./helpers/tempMongo');

process.env.AUTH_SIGNUP_RATE_LIMIT_MAX = '1000';
process.env.AUTH_LOGIN_RATE_LIMIT_MAX = '1000';

const itineraryPath = require.resolve('../src/services/itinerary');
require.cache[itineraryPath] = {
  id: itineraryPath,
  filename: itineraryPath,
  loaded: true,
  exports: {
    generateItinerary: async (input) => ({
      destination: input.destination,
      totalBudget: input.budget * input.people,
      days: [{ day: 1, activities: [] }],
      budgetBreakdown: { totalBudget: input.budget * input.people, perDay: 0, categories: {} },
    }),
  },
};

const app = require('../src/app');
const User = require('../src/models/User');
const Session = require('../src/models/Session');

let tempDb;

before(async () => {
  tempDb = await startTempMongo();
  await mongoose.connect(tempDb.uri);
});

after(async () => {
  await mongoose.disconnect();
  await tempDb.stop();
});

beforeEach(async () => {
  await mongoose.connection.db.dropDatabase();
});

const EMAIL = 'traveller@example.com';
const PASSWORD = 'correct-horse-battery';

async function signup(agent, email = EMAIL, password = PASSWORD) {
  return agent.post('/api/auth/signup').send({ email, password });
}

function sessionCookie(res) {
  const cookies = res.headers['set-cookie'] || [];
  const raw = cookies.find((c) => c.startsWith('safar_session='));
  assert.ok(raw, 'sets the safar_session cookie');
  return { raw, token: decodeURIComponent(raw.split(';')[0].split('=')[1]) };
}

describe('POST /api/auth/signup', () => {
  it('creates an account, stores a scrypt hash and starts a session', async () => {
    const agent = request.agent(app);
    const res = await signup(agent, '  MixedCase@Example.com  ');

    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'mixedcase@example.com');
    assert.equal(res.body.user.id !== undefined, true);
    assert.equal(res.body.user.passwordHash, undefined);

    const stored = await User.findOne({ email: 'mixedcase@example.com' }).select('+passwordHash').lean();
    assert.ok(stored, 'user row exists');
    assert.notEqual(stored.passwordHash, PASSWORD);
    assert.match(stored.passwordHash, /^scrypt\$131072\$8\$1\$/);
    assert.equal(stored.passwordHash.includes(PASSWORD), false);

    const cookie = sessionCookie(res);
    assert.match(cookie.raw, /HttpOnly/i);
    assert.match(cookie.raw, /SameSite=Lax/i);
    assert.match(cookie.raw, /Path=\//i);

    const sessions = await Session.find({}).lean();
    assert.equal(sessions.length, 1);
    const expectedHash = crypto.createHash('sha256').update(cookie.token).digest('hex');
    assert.equal(sessions[0].tokenHash, expectedHash);
    assert.notEqual(sessions[0].tokenHash, cookie.token, 'raw session token is never stored');
    assert.equal(String(sessions[0].userId), res.body.user.id);
    assert.ok(sessions[0].expiresAt > new Date());
  });

  it('rejects a duplicate email with 409 regardless of case', async () => {
    const agent = request.agent(app);
    assert.equal((await signup(agent, 'dup@example.com')).status, 201);
    const again = await signup(request(app), 'DUP@example.com');
    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, 'email_taken');
  });

  it('rejects invalid email, short passwords and unknown fields with 400', async () => {
    const badEmail = await signup(request(app), 'not-an-email');
    assert.equal(badEmail.status, 400);
    assert.equal(badEmail.body.error.code, 'validation_failed');
    assert.ok(badEmail.body.error.fields.email);

    const shortPassword = await signup(request(app), 'short@example.com', 'short');
    assert.equal(shortPassword.status, 400);
    assert.ok(shortPassword.body.error.fields.password);

    const unknown = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'extra@example.com', password: PASSWORD, admin: true });
    assert.equal(unknown.status, 400);
    assert.ok(unknown.body.error.fields.admin);

    const count = await User.countDocuments();
    assert.equal(count, 0);
  });
});

describe('POST /api/auth/login and session lifecycle', () => {
  it('logs in with correct credentials and rejects a wrong password generically', async () => {
    await signup(request(app));

    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: EMAIL, password: 'wrong-password' });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.error.code, 'invalid_credentials');

    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: PASSWORD });
    assert.equal(unknown.status, 401);
    assert.equal(unknown.body.error.message, wrong.body.error.message);

    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send({ email: 'TRAVELLER@example.com', password: PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, EMAIL);
    assert.ok(sessionCookie(res).raw.includes('safar_session='));

    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, EMAIL);
  });

  it('rotates the session token on login and invalidates the old one', async () => {
    const first = await signup(request(app));
    const token1 = sessionCookie(first).token;

    const res = await request(app)
      .post('/api/auth/login')
      .set('Cookie', `safar_session=${token1}`)
      .send({ email: EMAIL, password: PASSWORD });
    assert.equal(res.status, 200);
    const token2 = sessionCookie(res).token;
    assert.notEqual(token1, token2);

    const oldMe = await request(app).get('/api/auth/me').set('Cookie', `safar_session=${token1}`);
    assert.equal(oldMe.status, 401);
    const newMe = await request(app).get('/api/auth/me').set('Cookie', `safar_session=${token2}`);
    assert.equal(newMe.status, 200);
    assert.equal(await Session.countDocuments(), 1);
  });

  it('logout deletes the session, clears the cookie and blocks reuse of the token', async () => {
    const agent = request.agent(app);
    const created = await signup(agent);
    const token = sessionCookie(created).token;

    const out = await agent.post('/api/auth/logout');
    assert.equal(out.status, 204);
    assert.match((out.headers['set-cookie'] || []).join(';'), /safar_session=;/);
    assert.equal(await Session.countDocuments(), 0);

    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 401);
    const reuse = await request(app).get('/api/auth/me').set('Cookie', `safar_session=${token}`);
    assert.equal(reuse.status, 401);
  });

  it('rejects /api/auth/me without a valid session', async () => {
    const anon = await request(app).get('/api/auth/me');
    assert.equal(anon.status, 401);
    assert.equal(anon.body.error.code, 'unauthenticated');

    const bogus = await request(app).get('/api/auth/me').set('Cookie', `safar_session=${'x'.repeat(43)}`);
    assert.equal(bogus.status, 401);
  });

  it('rejects an expired session', async () => {
    const created = await signup(request(app));
    const token = sessionCookie(created).token;
    await Session.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await request(app).get('/api/auth/me').set('Cookie', `safar_session=${token}`);
    assert.equal(res.status, 401);
  });
});

describe('GET /api/itinerary/:id with two users', () => {
  it('lets each user read only their own saved trips', async () => {
    const alice = request.agent(app);
    const bob = request.agent(app);
    assert.equal((await signup(alice, 'alice@example.com')).status, 201);
    assert.equal((await signup(bob, 'bob@example.com')).status, 201);

    const aliceSave = await alice
      .post('/api/itinerary/save')
      .send({ destination: 'Alice Trip', days: 1, budget: 100, people: 2, interests: ['food'] });
    assert.equal(aliceSave.status, 200);
    const bobSave = await bob
      .post('/api/itinerary/save')
      .send({ destination: 'Bob Trip', days: 2, budget: 200, people: 1, interests: ['nature'] });
    assert.equal(bobSave.status, 200);

    const aliceOwn = await alice.get(`/api/itinerary/${aliceSave.body.id}`);
    assert.equal(aliceOwn.status, 200);
    assert.equal(aliceOwn.body.destination, 'Alice Trip');

    const bobReadsAlice = await bob.get(`/api/itinerary/${aliceSave.body.id}`);
    assert.equal(bobReadsAlice.status, 404);
    assert.equal(bobReadsAlice.body.destination, undefined);

    const aliceReadsBob = await alice.get(`/api/itinerary/${bobSave.body.id}`);
    assert.equal(aliceReadsBob.status, 404);

    const anonReadsAlice = await request(app).get(`/api/itinerary/${aliceSave.body.id}`);
    assert.equal(anonReadsAlice.status, 401);

    const missing = await bob.get(`/api/itinerary/${new mongoose.Types.ObjectId().toString()}`);
    assert.equal(missing.status, 404, 'another user\'s id is indistinguishable from a missing id');
  });
});
