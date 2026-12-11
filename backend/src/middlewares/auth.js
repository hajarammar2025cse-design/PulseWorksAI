import jwt from "jsonwebtoken";
import { AUTH_COOKIE_NAME } from '../config/authCookie.js';

const requiredAuth = (req, res, next) => {
  const header = req.get('authorization');
  const [scheme, token] = header?.split(' ') ?? [];

  const bearerToken = scheme === 'Bearer' ? token : null;
  const sessionToken = req.cookies?.[AUTH_COOKIE_NAME];
  const accessToken = bearerToken || sessionToken;

  if (!accessToken) {
    return res.status(401).json({ message: 'Send an Authorization: Bearer token or sign in using the session cookie.' });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({ message: 'Authentication is not configured on the server.' });
  }

  try {
    req.user = jwt.verify(accessToken, secret);
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
};
export default requiredAuth;
