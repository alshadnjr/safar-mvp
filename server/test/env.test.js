'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

// Ensure no ambient key (e.g. from a developer shell) can influence this test.
delete process.env.GEMINI_API_KEY;
delete process.env.GEMINI_MODEL;

// Stub the Gemini SDK and record the key and request it is called with.
let capturedKey = 'not-constructed';
let capturedRequest = null;
const genaiPath = require.resolve('@google/genai');
class FakeGoogleGenAI {
  constructor(options) {
    capturedKey = options?.apiKey;
    this.models = {
      generateContent: async (request) => {
        capturedRequest = request;
        return {
          text: JSON.stringify({
            destination: 'Env City',
            totalBudget: 10,
            days: [],
            budgetBreakdown: { totalBudget: 10, perDay: 10, categories: {} },
          }),
        };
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

// Stub local experiences so no DB / network is needed.
const localExperiencesPath = require.resolve('../src/services/localExperiences');
require.cache[localExperiencesPath] = {
  id: localExperiencesPath,
  filename: localExperiencesPath,
  loaded: true,
  exports: { getLocalExperiences: async () => [] },
};

// Requiring the service must NOT construct the Gemini client / read the key.
const { generateItinerary, DEFAULT_GEMINI_MODEL } = require('../src/services/itinerary');

const sampleInput = {
  destination: 'Env City',
  days: 1,
  budget: 10,
  people: 1,
  interests: [],
};

test('GEMINI_API_KEY is read at call time, after dotenv can run', async () => {
  assert.equal(capturedKey, 'not-constructed', 'client is not created at module load');

  process.env.GEMINI_API_KEY = 'fake-key-set-later';
  const result = await generateItinerary(sampleInput);

  assert.equal(capturedKey, 'fake-key-set-later');
  assert.equal(result.destination, 'Env City');
  delete process.env.GEMINI_API_KEY;
});

test('uses the stable default model and requests JSON output', async () => {
  process.env.GEMINI_API_KEY = 'fake-key-default-model';
  await generateItinerary(sampleInput);

  assert.equal(capturedRequest.model, DEFAULT_GEMINI_MODEL);
  assert.equal(capturedRequest.config.responseMimeType, 'application/json');
  delete process.env.GEMINI_API_KEY;
});

test('GEMINI_MODEL overrides the default model', async () => {
  process.env.GEMINI_API_KEY = 'fake-key-custom-model';
  process.env.GEMINI_MODEL = 'gemini-custom-model';
  await generateItinerary(sampleInput);

  assert.equal(capturedRequest.model, 'gemini-custom-model');
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
});
