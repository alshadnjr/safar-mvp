'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

// Ensure no ambient key (e.g. from a developer shell) can influence this test.
delete process.env.GEMINI_API_KEY;

// Stub the Gemini SDK and record the key it is constructed with.
let capturedKey = 'not-constructed';
const genaiPath = require.resolve('@google/generative-ai');
class FakeGoogleGenerativeAI {
  constructor(apiKey) {
    capturedKey = apiKey;
  }

  getGenerativeModel() {
    return {
      generateContent: async () => ({
        response: {
          text: () => JSON.stringify({
            destination: 'Env City',
            totalBudget: 10,
            days: [],
            budgetBreakdown: { totalBudget: 10, perDay: 10, categories: {} },
          }),
        },
      }),
    };
  }
}
require.cache[genaiPath] = {
  id: genaiPath,
  filename: genaiPath,
  loaded: true,
  exports: { GoogleGenerativeAI: FakeGoogleGenerativeAI },
};

// Stub local experiences so no DB / network is needed.
const localExperiencesPath = require.resolve('../src/services/localExperiences');
require.cache[localExperiencesPath] = {
  id: localExperiencesPath,
  filename: localExperiencesPath,
  loaded: true,
  exports: { getLocalExperiences: async () => [] },
};

// Requiring the service must NOT construct the Gemini client / read the key.
const { generateItinerary } = require('../src/services/itinerary');

test('GEMINI_API_KEY is read at call time, after dotenv can run', async () => {
  assert.equal(capturedKey, 'not-constructed', 'client is not created at module load');

  process.env.GEMINI_API_KEY = 'fake-key-set-later';
  const result = await generateItinerary({
    destination: 'Env City',
    days: 1,
    budget: 10,
    people: 1,
    interests: [],
  });

  assert.equal(capturedKey, 'fake-key-set-later');
  assert.equal(result.destination, 'Env City');
  delete process.env.GEMINI_API_KEY;
});
