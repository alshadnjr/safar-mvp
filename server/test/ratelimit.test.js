'use strict';

// Configure a tiny limit BEFORE requiring the app (the limiter is built on load).
process.env.RATE_LIMIT_MAX = '3';
process.env.RATE_LIMIT_WINDOW_MS = '60000';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');

test('rate limits /api requests and returns 429 JSON', async () => {
  for (let i = 0; i < 3; i++) {
    const res = await request(app).get('/api/local-experiences');
    assert.equal(res.status, 400); // missing destination, but still counted
  }

  const limited = await request(app).get('/api/local-experiences');
  assert.equal(limited.status, 429);
  assert.match(limited.body.error, /too many requests/i);
});

test('/health is not rate limited', async () => {
  for (let i = 0; i < 5; i++) {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
  }
});
