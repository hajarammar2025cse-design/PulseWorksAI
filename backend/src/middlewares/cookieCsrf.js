import { AUTH_COOKIE_NAME } from '../config/authCookie.js';
import { getAllowedClientOrigins } from '../config/corsOptions.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

const cookieCsrf = (req, res, next) => {
  if (safeMethods.has(req.method) || !req.cookies?.[AUTH_COOKIE_NAME]) return next();
  const origin = req.get('origin');
  if (!origin || !getAllowedClientOrigins().includes(origin)) {
    return res.status(403).json({ message: 'Cookie-authenticated requests must come from an allowed frontend origin.', code: 'INVALID_ORIGIN' });
  }
  next();
};

export default cookieCsrf;
