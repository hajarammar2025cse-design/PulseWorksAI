import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../app.js';

const testSecret = 'pulseworks-supertest-secret';

describe('Protected API security (Supertest)', () => {
  beforeAll(() => { process.env.JWT_SECRET = testSecret; });
  afterAll(() => { delete process.env.JWT_SECRET; });

  test('health endpoint is available and returns standard security headers', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.body.status).toBe('running');
  });

  test.each([
    ['missing', undefined],
    ['malformed', 'not-a-jwt'],
    ['invalid signature', jwt.sign({ userId: 'test-user' }, 'different-secret')],
    ['expired', jwt.sign({ userId: 'test-user' }, testSecret, { expiresIn: -1 })]
  ])('rejects a %s token from protected task routes', async (_label, token) => {
    const testRequest = request(app).get('/api/tasks');
    const response = token ? await testRequest.set('Authorization', `Bearer ${token}`) : await testRequest;
    expect(response.status).toBe(401);
    expect(response.body.message).toBeTruthy();
  });
});
