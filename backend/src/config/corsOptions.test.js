import { afterEach, describe, expect, test } from '@jest/globals';
import { assertProductionSecurityConfig, getAllowedClientOrigins } from './corsOptions.js';

const original = {
  nodeEnv: process.env.NODE_ENV,
  clientOrigin: process.env.CLIENT_ORIGIN,
  dockerLocal: process.env.PULSEWORKS_DOCKER_LOCAL
};

afterEach(() => {
  if (original.nodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = original.nodeEnv;
  if (original.clientOrigin === undefined) delete process.env.CLIENT_ORIGIN;
  else process.env.CLIENT_ORIGIN = original.clientOrigin;
  if (original.dockerLocal === undefined) delete process.env.PULSEWORKS_DOCKER_LOCAL;
  else process.env.PULSEWORKS_DOCKER_LOCAL = original.dockerLocal;
});

describe('deployment CORS configuration', () => {
  test('keeps localhost as the development fallback only', () => {
    process.env.NODE_ENV = 'development';
    delete process.env.CLIENT_ORIGIN;
    expect(getAllowedClientOrigins()).toEqual(['http://localhost:5173']);
  });

  test('does not allow the local fallback in production', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.CLIENT_ORIGIN;
    expect(getAllowedClientOrigins()).toEqual([]);
    expect(() => assertProductionSecurityConfig()).toThrow(/exact HTTPS frontend origin/);
  });

  test('accepts an exact HTTPS origin and rejects wildcard or insecure origins', () => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_ORIGIN = 'https://pulseworks.example.com';
    expect(assertProductionSecurityConfig()).toBeUndefined();
    process.env.CLIENT_ORIGIN = '*';
    expect(() => assertProductionSecurityConfig()).toThrow(/HTTPS origins/);
    process.env.CLIENT_ORIGIN = 'http://localhost:5173';
    expect(() => assertProductionSecurityConfig()).toThrow(/HTTPS origins/);
  });

  test('allows HTTP loopback only for the explicit local Docker stack', () => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_ORIGIN = 'http://localhost:5173';
    process.env.PULSEWORKS_DOCKER_LOCAL = 'true';
    expect(assertProductionSecurityConfig()).toBeUndefined();
    process.env.CLIENT_ORIGIN = 'http://example.com';
    expect(() => assertProductionSecurityConfig()).toThrow(/HTTPS origins/);
  });
});
