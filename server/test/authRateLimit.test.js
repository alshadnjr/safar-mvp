'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.AUTH_RATE_LIMIT_WINDOW_MS = '60000';
process.env.AUTH_SIGNUP_RATE_LIMIT_MAX = '2';
process.env.AUTH_LOGIN_RATE_LIMIT_MAX = '2';

const app = require('../src/app');

describe('auth rate limits', () => {
  it('returns 429 after too many login attempts from one IP', async () => {
    for (let i = 0; i < 2; i++) {
      const res = await request(app).post('/api/auth/login').send({ email: 'bad', password: '' });
      assert.equal(res.status, 400);
    }
    const limited = await request(app).post('/api/auth/login').send({ email: 'bad', password: '' });
    assert.equal(limited.status, 429);
    assert.equal(limited.body.error.code, 'rate_limited');
  });

  it('returns 429 after too many signup attempts from one IP', async () => {
    for (let i = 0; i < 2; i++) {
      const res = await request(app).post('/api/auth/signup').send({ email: 'bad', password: '' });
      assert.equal(res.status, 400);
    }
    const limited = await request(app).post('/api/auth/signup').send({ email: 'bad', password: '' });
    assert.equal(limited.status, 429);
    assert.equal(limited.body.error.code, 'rate_limited');
  });
});
