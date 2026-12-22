'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');

const originalCorsOrigins = process.env.CORS_ORIGINS;

beforeEach(() => {
  delete process.env.CORS_ORIGINS;
});

afterEach(() => {
  if (originalCorsOrigins === undefined) {
    delete process.env.CORS_ORIGINS;
  } else {
    process.env.CORS_ORIGINS = originalCorsOrigins;
  }
});

describe('CORS', () => {
  it('allows a configured origin', async () => {
    process.env.CORS_ORIGINS = 'https://allowed.example, https://second.example';
    const res = await request(app).get('/health').set('Origin', 'https://allowed.example');
    assert.equal(res.status, 200);
    assert.equal(res.headers['access-control-allow-origin'], 'https://allowed.example');
  });

  it('does not allow origins outside CORS_ORIGINS', async () => {
    process.env.CORS_ORIGINS = 'https://allowed.example';
    const res = await request(app).get('/health').set('Origin', 'https://evil.example');
    assert.equal(res.status, 200);
    assert.equal(res.headers['access-control-allow-origin'], undefined);
  });

  it('defaults to local Vite dev origins when CORS_ORIGINS is unset', async () => {
    const allowed = await request(app).get('/health').set('Origin', 'http://localhost:5173');
    assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:5173');

    const blocked = await request(app).get('/health').set('Origin', 'https://evil.example');
    assert.equal(blocked.headers['access-control-allow-origin'], undefined);
  });

  it('handles preflight for allowed origins', async () => {
    process.env.CORS_ORIGINS = 'https://allowed.example';
    const res = await request(app)
      .options('/api/itinerary')
      .set('Origin', 'https://allowed.example')
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(res.status, 204);
    assert.equal(res.headers['access-control-allow-origin'], 'https://allowed.example');
  });

  it('does not reflect disallowed origins on preflight', async () => {
    process.env.CORS_ORIGINS = 'https://allowed.example';
    const res = await request(app)
      .options('/api/itinerary')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(res.headers['access-control-allow-origin'], undefined);
  });

  it('does not send wildcard CORS headers for requests without an Origin', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers['access-control-allow-origin'], undefined);
  });
});
