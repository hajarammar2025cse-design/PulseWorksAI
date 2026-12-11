import { afterEach, describe, expect, test } from '@jest/globals';
import { getAuthCookieClearOptions, getAuthCookieOptions } from './authCookie.js';

const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
});

describe('auth cookie deployment settings', () => {
  test('production cookies are HttpOnly, Secure, and cross-origin capable', () => {
    process.env.NODE_ENV = 'production';
    expect(getAuthCookieOptions()).toMatchObject({ httpOnly: true, secure: true, sameSite: 'none', path: '/' });
    expect(getAuthCookieClearOptions()).toMatchObject({ httpOnly: true, secure: true, sameSite: 'none', path: '/' });
  });

  test('local development keeps non-Secure Lax cookies', () => {
    process.env.NODE_ENV = 'development';
    expect(getAuthCookieOptions()).toMatchObject({ httpOnly: true, secure: false, sameSite: 'lax' });
  });
});
