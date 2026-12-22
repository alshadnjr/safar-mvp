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

const genaiPath = require.resolve('@google/generative-ai');
class FakeGoogleGenerativeAI {
  constructor(apiKey) {
    this.apiKey = apiKey;
  }

  getGenerativeModel() {
    return {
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
        return { response: { text: () => JSON.stringify(payload) } };
      },
    };
  }
}
require.cache[genaiPath] = {
  id: genaiPath,
  filename: genaiPath,
  loaded: true,
  exports: { GoogleGenerativeAI: FakeGoogleGenerativeAI },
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

// Requiring the app after the stubs ensures routes use the stubs.
const app = require('../src/app');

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

  // KNOWN BUG (tracked in KNOWN_ISSUES.md): these inputs are accepted today and
  // should return 400 after Stage 4 adds validation. Tests intentionally record
  // current behaviour so the regression is visible when it is fixed.
  it('accepts days=0 today [KNOWN BUG: should be 400]', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'Zero Days', days: 0, budget: 100, people: 1 });
    assert.equal(res.status, 200);
    assert.equal(res.body.days.length, 0);
  });

  it('accepts a huge days value today [KNOWN BUG: should be 400]', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'Huge Days', days: 1000, budget: 100, people: 1 });
    assert.equal(res.status, 200);
    assert.equal(res.body.days.length, 1000);
  });

  it('accepts a negative budget today [KNOWN BUG: should be 400]', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'Negative Budget', days: 1, budget: -50, people: 1 });
    assert.equal(res.status, 200);
    assert.equal(res.body.totalBudget, -50);
  });

  it('accepts negative people today [KNOWN BUG: should be 400]', async () => {
    const res = await request(app)
      .post('/api/itinerary')
      .send({ destination: 'Negative People', days: 1, budget: 100, people: -2 });
    assert.equal(res.status, 200);
    assert.equal(res.body.totalBudget, -200);
  });
});

describe('POST /api/itinerary/save', () => {
  it('saves an itinerary and returns an id', async () => {
    const res = await request(app)
      .post('/api/itinerary/save')
      .send({ destination: 'Save City', days: 2, budget: 100, people: 2, interests: ['culture'] });

    assert.equal(res.status, 200);
    assert.ok(res.body.id, 'returns an id');
    assert.ok(mongoose.isValidObjectId(res.body.id), 'id is a valid ObjectId');
    assert.equal(res.body.generated.destination, 'Save City');
  });

  it('rejects a missing destination with 400', async () => {
    const res = await request(app).post('/api/itinerary/save').send({ days: 2 });
    assert.equal(res.status, 400);
  });
});

describe('GET /api/itinerary/:id', () => {
  it('returns a saved itinerary', async () => {
    const saveRes = await request(app)
      .post('/api/itinerary/save')
      .send({ destination: 'Load City', days: 2, budget: 100, people: 1, interests: [] });
    assert.equal(saveRes.status, 200);

    const res = await request(app).get(`/api/itinerary/${saveRes.body.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.destination, 'Load City');
    assert.equal(res.body.daysCount, 2);
  });

  it('returns 404 for a valid but unknown id', async () => {
    const missingId = new mongoose.Types.ObjectId().toString();
    const res = await request(app).get(`/api/itinerary/${missingId}`);
    assert.equal(res.status, 404);
  });

  // KNOWN BUG (tracked in KNOWN_ISSUES.md): a malformed id currently produces a
  // Mongoose CastError that is mapped to 500. It should be a 400 after Stage 4.
  it('returns 500 for a malformed id today [KNOWN BUG: should be 400]', async () => {
    const res = await request(app).get('/api/itinerary/not-a-valid-object-id');
    assert.equal(res.status, 500);
  });
});
