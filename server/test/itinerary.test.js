'use strict';

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { startTempMongo } = require('./helpers/tempMongo');

// --- Stub the Gemini SDK so tests never hit the network. -------------------
// `geminiBehaviour` is toggled per test: 'fail' simulates an unavailable AI,
// 'succeed' returns a canned itinerary payload.
let geminiBehaviour = 'fail';

const genaiPath = require.resolve('@google/genai');
class FakeGoogleGenAI {
  constructor({ apiKey }) {
    this.apiKey = apiKey;
    this.models = {
      generateContent: async () => {
        if (geminiBehaviour === 'fail') {
          throw new Error('simulated Gemini failure');
        }
        const payload = {
          destination: 'Testville',
          totalBudget: 300,
          days: [
            {
              day: 1,
              activities: [
                { time: '09:00', title: 'Stub activity', description: 'From stub AI', estimatedCost: 10, type: 'sightseeing', localPick: true },
              ],
            },
          ],
          budgetBreakdown: {
            totalBudget: 300,
            perDay: 100,
            categories: { food: 75, activities: 105, transport: 60, misc: 60 },
          },
        };
        return { text: JSON.stringify(payload) };
      },
    };
  }
}
require.cache[genaiPath] = {
  id: genaiPath,
  filename: genaiPath,
  loaded: true,
  exports: { GoogleGenAI: FakeGoogleGenAI },
};

// --- Stub the local-experiences service (no Nominatim/Geoapify calls). -----
const localExperiencesPath = require.resolve('../src/services/localExperiences');
require.cache[localExperiencesPath] = {
  id: localExperiencesPath,
  filename: localExperiencesPath,
  loaded: true,
  exports: {
    getLocalExperiences: async () => ([
      { name: 'Stub Place', address: '1 Test Street', category: 'catering.restaurant', lat: 0, lon: 0 },
    ]),
  },
};

// Auth attempt limits are tested in authRateLimit.test.js; keep them out of the
// way here so the many small fixtures below do not trip them.
process.env.AUTH_SIGNUP_RATE_LIMIT_MAX = '1000';
process.env.AUTH_LOGIN_RATE_LIMIT_MAX = '1000';

// Requiring the app after the stubs ensures routes use the stubs.
const app = require('../src/app');

async function signupAgent(email = 'tester@example.com', password = 'correct-horse-battery') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/signup').send({ email, password });
  assert.equal(res.status, 201);
  return agent;
}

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
  geminiBehaviour = 'fail';
});

describe('POST /api/itinerary', () => {
  it('returns the AI itinerary on success', async () => {
    geminiBehaviour = 'succeed';
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'Testville', days: 2, budget: 150, people: 2, interests: ['food'] });

    assert.equal(res.status, 200);
    assert.equal(res.body.destination, 'Testville');
    assert.equal(res.body.days[0].activities[0].title, 'Stub activity');
  });

  it('falls back to a dummy itinerary when the AI service fails', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'Fallback City', days: 3, budget: 100, people: 2, interests: ['food'] });

    assert.equal(res.status, 200);
    assert.equal(res.body.destination, 'Fallback City');
    assert.equal(res.body.totalBudget, 200, 'dummy totalBudget is budget * people');
    assert.equal(res.body.days.length, 3, 'dummy itinerary has the requested number of days');
    assert.ok(res.body.budgetBreakdown && res.body.budgetBreakdown.categories, 'has a budget breakdown');
  });

  it('rejects a missing destination with 400', async () => {
    const res = await request(app).post('/api/itinerary').send({ days: 2 });
    assert.equal(res.status, 400);
  });

  it('rejects days=0 with 400', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'Zero Days', days: 0, budget: 100, people: 1 });
    assert.equal(res.status, 400);
  });

  it('rejects days above 30 (including huge values) with 400', async () => {
    for (const days of [31, 1000]) {
      const res = await request(app)
        .post('/api/itinerary')
        .send({ destination: 'Huge Days', days, budget: 100, people: 1 });
      assert.equal(res.status, 400);
    }
  });

  it('rejects non-integer days with 400', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'Frac Days', days: 2.5, budget: 100, people: 1 });
    assert.equal(res.status, 400);
  });

  it('accepts boundary days values 1 and 30', async () => {
    for (const days of [1, 30]) {
      const res = await request(app)
        .post('/api/itinerary')
        .send({ destination: 'Boundary Days', days, budget: 100, people: 1 });
      assert.equal(res.status, 200);
      assert.equal(res.body.days.length, days);
    }
  });

  it('rejects a negative budget with 400', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'Negative Budget', days: 1, budget: -50, people: 1 });
    assert.equal(res.status, 400);
  });

  it('accepts a zero budget', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'Free Trip', days: 1, budget: 0, people: 1 });
    assert.equal(res.status, 200);
    assert.equal(res.body.totalBudget, 0);
  });

  it('rejects a non-numeric budget with 400', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'String Budget', days: 1, budget: '100', people: 1 });
    assert.equal(res.status, 400);
  });

  it('rejects negative people, zero people, people above 50 and non-integers with 400', async () => {
    for (const people of [-2, 0, 51, 2.5]) {
      const res = await request(app)
        .post('/api/itinerary')
        .send({ destination: 'Bad People', days: 1, budget: 100, people });
      assert.equal(res.status, 400);
    }
  });

  it('accepts boundary people values 1 and 50', async () => {
    for (const people of [1, 50]) {
      const res = await request(app)
        .post('/api/itinerary')
        .send({ destination: 'Boundary People', days: 1, budget: 10, people });
      assert.equal(res.status, 200);
      assert.equal(res.body.totalBudget, 10 * people);
    }
  });

  it('rejects a whitespace-only destination with 400', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: '   ', days: 1, budget: 100, people: 1 });
    assert.equal(res.status, 400);
  });

  it('rejects a destination longer than 100 characters with 400', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'x'.repeat(101), days: 1, budget: 100, people: 1 });
    assert.equal(res.status, 400);
  });

  it('trims the destination and interests before use and storage', async () => {
    const agent = await signupAgent();
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: '  Trimmed City  ', days: 1, budget: 100, people: 1 });
    assert.equal(res.status, 200);
    assert.equal(res.body.destination, 'Trimmed City');

    const saveRes = await agent
      .post('/api/itinerary/save')
      .send({ destination: '  Trimmed Save  ', days: 1, budget: 100, people: 1, interests: [' food '] });
    assert.equal(saveRes.status, 200);

    const getRes = await agent.get(`/api/itinerary/${saveRes.body.id}`);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.destination, 'Trimmed Save');
    assert.deepEqual(getRes.body.interests, ['food']);
  });
});

describe('POST /api/itinerary/save', () => {
  it('saves an itinerary and returns an id', async () => {
    const agent = await signupAgent();
    const res = await agent
      .post('/api/itinerary/save')
      .send({ destination: 'Save City', days: 2, budget: 100, people: 2, interests: ['culture'] });

    assert.equal(res.status, 200);
    assert.ok(res.body.id, 'returns an id');
    assert.ok(mongoose.isValidObjectId(res.body.id), 'id is a valid ObjectId');
    assert.equal(res.body.generated.destination, 'Save City');
  });

  it('rejects a missing destination with 400', async () => {
    const agent = await signupAgent();
    const res = await agent.post('/api/itinerary/save').send({ days: 2 });
    assert.equal(res.status, 400);
  });

  it('rejects anonymous saves with 401 before validating the body', async () => {
    const res = await request(app).post('/api/itinerary/save').send({ days: 2 });
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'unauthenticated');
  });
});

describe('GET /api/itinerary/:id', () => {
  it('returns a saved itinerary', async () => {
    const agent = await signupAgent();
    const saveRes = await agent
      .post('/api/itinerary/save')
      .send({ destination: 'Load City', days: 2, budget: 100, people: 1, interests: [] });
    assert.equal(saveRes.status, 200);

    const res = await agent.get(`/api/itinerary/${saveRes.body.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.destination, 'Load City');
    assert.equal(res.body.daysCount, 2);
  });

  it('returns 404 for a valid but unknown id', async () => {
    const agent = await signupAgent();
    const missingId = new mongoose.Types.ObjectId().toString();
    const res = await agent.get(`/api/itinerary/${missingId}`);
    assert.equal(res.status, 404);
  });

  it('returns 400 for a malformed id', async () => {
    const agent = await signupAgent();
    const res = await agent.get('/api/itinerary/not-a-valid-object-id');
    assert.equal(res.status, 400);
  });

  it('rejects anonymous reads with 401', async () => {
    const missingId = new mongoose.Types.ObjectId().toString();
    const res = await request(app).get(`/api/itinerary/${missingId}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'unauthenticated');
  });
});

describe('trip ownership', () => {
  it('keeps one user out of another user\'s saved trip with a 404', async () => {
    const owner = await signupAgent('owner@example.com');
    const other = await signupAgent('other@example.com');

    const saveRes = await owner
      .post('/api/itinerary/save')
      .send({ destination: 'Owner City', days: 1, budget: 100, people: 1, interests: [] });
    assert.equal(saveRes.status, 200);

    const ownRead = await owner.get(`/api/itinerary/${saveRes.body.id}`);
    assert.equal(ownRead.status, 200);

    const otherRead = await other.get(`/api/itinerary/${saveRes.body.id}`);
    assert.equal(otherRead.status, 404);

    const anonRead = await request(app).get(`/api/itinerary/${saveRes.body.id}`);
    assert.equal(anonRead.status, 401);
  });

  it('stores the signed-in user as ownerId on every saved trip', async () => {
    const agent = await signupAgent('owner2@example.com');
    const saveRes = await agent
      .post('/api/itinerary/save')
      .send({ destination: 'Stored Owner', days: 1, budget: 100, people: 1, interests: [] });
    assert.equal(saveRes.status, 200);

    const me = await agent.get('/api/auth/me');
    const doc = await require('../src/models/Itinerary').findById(saveRes.body.id).lean();
    assert.equal(String(doc.ownerId), me.body.user.id);
  });
});
