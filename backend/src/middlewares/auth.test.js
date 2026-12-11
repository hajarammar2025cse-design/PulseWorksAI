import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import jwt from 'jsonwebtoken';
import requiredAuth from './auth.js';

const testSecret = 'auth-middleware-test-secret';

const createMocks = (authorization, cookies = {}) => {
  const req = {
    get: jest.fn().mockReturnValue(authorization),
    cookies
  };
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn()
  };
  const next = jest.fn();

  return { req, res, next };
};

describe('requiredAuth middleware', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = testSecret;
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
  });

  test('returns 401 when the authorization header is missing', () => {
    const { req, res, next } = createMocks(undefined);

    requiredAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Send an Authorization: Bearer token or sign in using the session cookie.'
    });
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 401 when the authorization scheme is not Bearer', () => {
    const { req, res, next } = createMocks('Basic abc123');

    requiredAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Send an Authorization: Bearer token or sign in using the session cookie.'
    });
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 401 when the token format is malformed', () => {
    const { req, res, next } = createMocks('Bearer not-a-jwt-token');

    requiredAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ message: 'Invalid or expired token.' });
    expect(next).not.toHaveBeenCalled();
  });

  test('sets req.user and calls next for a valid token', () => {
    const payload = { userId: 'user-123', role: 'member' };
    const token = jwt.sign(payload, testSecret, { expiresIn: '1m' });
    const { req, res, next } = createMocks(`Bearer ${token}`);

    requiredAuth(req, res, next);

    expect(req.user.userId).toBe(payload.userId);
    expect(req.user.role).toBe(payload.role);
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  test('sets req.user and calls next for a valid HttpOnly session cookie', () => {
    const payload = { userId: 'cookie-user', role: 'member' };
    const token = jwt.sign(payload, testSecret, { expiresIn: '1m' });
    const { req, res, next } = createMocks(undefined, { pulseworks_token: token });

    requiredAuth(req, res, next);

    expect(req.user.userId).toBe(payload.userId);
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });
});
