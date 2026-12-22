'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

// Stub the local-experiences service so the route is tested without any
// external Nominatim/Geoapify network calls or a database.
let serviceImpl = async () => [];

const localExperiencesPath = require.resolve('../src/services/localExperiences');
require.cache[localExperiencesPath] = {
  id: localExperiencesPath,
  filename: localExperiencesPath,
  loaded: true,
  exports: {
    getLocalExperiences: (...args) => serviceImpl(...args),
  },
};

const app = require('../src/app');

beforeEach(() => {
  serviceImpl = async () => [];
});

describe('GET /api/local-experiences', () => {
  it('requires a destination', async () => {
    const res = await request(app).get('/api/local-experiences');
    assert.equal(res.status, 400);
    assert.match(res.body.error, /destination/i);
  });

  it('rejects a whitespace-only destination with 400', async () => {
    const res = await request(app).get('/api/local-experiences').query({ destination: '   ' });
    assert.equal(res.status, 400);
  });

  it('rejects a destination longer than 100 characters with 400', async () => {
    const res = await request(app).get('/api/local-experiences').query({ destination: 'x'.repeat(101) });
    assert.equal(res.status, 400);
  });

  it('trims the destination before calling the service', async () => {
    serviceImpl = async (destination) => {
      assert.equal(destination, 'Lisbon');
      return [];
    };
    const res = await request(app).get('/api/local-experiences').query({ destination: '  Lisbon  ' });
    assert.equal(res.status, 200);
  });

  it('returns local experiences for a destination', async () => {
    serviceImpl = async (destination) => {
      assert.equal(destination, 'Lisbon');
      return [{ name: 'Stub Cafe', address: '1 Test St', category: 'catering.restaurant' }];
    };
    const res = await request(app).get('/api/local-experiences?destination=Lisbon');
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].name, 'Stub Cafe');
  });

  it('returns 404 when the destination cannot be located', async () => {
    serviceImpl = async () => {
      throw new Error('Could not locate destination');
    };
    const res = await request(app).get('/api/local-experiences?destination=Nowhere');
    assert.equal(res.status, 404);
  });

  it('returns 500 on an unexpected service error', async () => {
    serviceImpl = async () => {
      throw new Error('boom');
    };
    const res = await request(app).get('/api/local-experiences?destination=Anywhere');
    assert.equal(res.status, 500);
  });
});
