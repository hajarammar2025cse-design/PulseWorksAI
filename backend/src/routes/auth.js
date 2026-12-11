import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { AUTH_COOKIE_NAME, getAuthCookieClearOptions, getAuthCookieOptions } from '../config/authCookie.js';

const router = Router();
const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const userResponse = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role });

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body ?? {};
    if (typeof name !== 'string' || name.normalize('NFKC').trim().length < 2 || name.normalize('NFKC').trim().length > 120 ||
      typeof email !== 'string' || !validEmail(email.trim().toLowerCase()) ||
      typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ message: 'Provide a valid name, email, and password of at least 8 characters and at most 72 UTF-8 bytes.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.normalize('NFKC').trim(),
      email: email.trim().toLowerCase(),
      passwordHash
    });
    res.status(201).json({ message: 'Account created successfully', user: userResponse(user) });
  } catch (error) { next(error); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    if (!user || !await bcrypt.compare(password, user.passwordHash)) {
      return res.status(400).json({ message: 'Invalid email or password.' });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) return res.status(500).json({ message: 'Authentication is not configured on the server.' });
    const token = jwt.sign({ userId: user._id, role: user.role }, secret, { expiresIn: '1d' });
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.json({ user: userResponse(user) });
  } catch (error) { next(error); }
});

router.post('/logout', (req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, getAuthCookieClearOptions());
  res.json({ message: 'Signed out successfully.' });
});

export default router;
