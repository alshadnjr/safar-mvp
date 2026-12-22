'use strict';

const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');

let capturedNominatimHeaders = null;

// Stub axios so no real Nominatim/Geoapify network calls happen.
const axiosPath = require.resolve('axios');
require.cache[axiosPath] = {
  id: axiosPath,
  filename: axiosPath,
  loaded: true,
  exports: {
    get: async (url, config) => {
      if (url.includes('nominatim.openstreetmap.org')) {
        capturedNominatimHeaders = config && config.headers;
        return { data: [{ lat: '38.7', lon: '-9.1' }] };
      }
      return { data: { features: [] } };
    },
  },
};

// Stub the cache model so no database is needed.
const localExperienceModelPath = require.resolve('../src/models/LocalExperience');
require.cache[localExperienceModelPath] = {
  id: localExperienceModelPath,
  filename: localExperienceModelPath,
  loaded: true,
  exports: {
    findOne: async () => null,
    create: async () => ({}),
  },
};

const { getLocalExperiences, getNominatimUserAgent } = require('../src/services/localExperiences');

const originalUA = process.env.NOMINATIM_USER_AGENT;
afterEach(() => {
  if (originalUA === undefined) {
    delete process.env.NOMINATIM_USER_AGENT;
  } else {
    process.env.NOMINATIM_USER_AGENT = originalUA;
  }
});

describe('Nominatim User-Agent', () => {
  it('uses a sensible default when NOMINATIM_USER_AGENT is unset', async () => {
    delete process.env.NOMINATIM_USER_AGENT;
    assert.match(getNominatimUserAgent(), /^SafarMVP\/1\.0 /);

    await getLocalExperiences('Lisbon');
    assert.ok(capturedNominatimHeaders, 'Nominatim was called');
    const ua = capturedNominatimHeaders['User-Agent'];
    assert.match(ua, /^SafarMVP\/1\.0 /);
    assert.ok(!ua.includes('@go/pkg/mod'), 'old broken User-Agent is gone');
  });

  it('uses NOMINATIM_USER_AGENT from the environment when set', async () => {
    process.env.NOMINATIM_USER_AGENT = 'MyTravelApp/2.0 (contact@example.com)';
    await getLocalExperiences('Porto');
    assert.equal(capturedNominatimHeaders['User-Agent'], 'MyTravelApp/2.0 (contact@example.com)');
  });
});
