'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');

test('rejects request bodies larger than the limit with 413 JSON', async () => {
  const res = await request(app)
    .post('/api/itinerary')
    .send({ destination: 'Big', days: 1, budget: 0, people: 1, padding: 'x'.repeat(12000) });
  assert.equal(res.status, 413);
  assert.match(res.body.error, /too large/i);
});

test('rejects malformed JSON with 400 JSON', async () => {
  const res = await request(app)
    .post('/api/itinerary')
    .set('Content-Type', 'application/json')
    .send('{"destination":');
  assert.equal(res.status, 400);
  assert.match(res.body.error, /invalid json/i);
});
