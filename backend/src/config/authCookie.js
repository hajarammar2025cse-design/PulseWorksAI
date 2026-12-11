export const AUTH_COOKIE_NAME = 'pulseworks_token';

export const getAuthCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/',
  maxAge: 24 * 60 * 60 * 1000
});

export const getAuthCookieClearOptions = () => {
  const { maxAge, ...options } = getAuthCookieOptions();
  return options;
};
