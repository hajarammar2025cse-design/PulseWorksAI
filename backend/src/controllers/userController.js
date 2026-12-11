import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import User from '../models/User.js';

const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt
});
const normalizeEmail = (value) => value.trim().toLowerCase();
const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export const listUsers = async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json(users.map(publicUser));
  } catch (error) { next(error); }
};

export const getUser = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid user ID.' });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json(publicUser(user));
  } catch (error) { next(error); }
};

export const createUser = async (req, res, next) => {
  try {
    const { name, email, role = 'member', password } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120 ||
      typeof email !== 'string' || !validEmail(normalizeEmail(email)) ||
      typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ message: 'Provide a valid name, email, and password of at least 8 characters and at most 72 UTF-8 bytes.' });
    }
    if (!['admin', 'member'].includes(role)) return res.status(400).json({ message: 'Role must be admin or member.' });

    const user = await User.create({
      name: name.normalize('NFKC').trim(),
      email: normalizeEmail(email),
      role,
      passwordHash: await bcrypt.hash(password, 10)
    });
    res.status(201).json(publicUser(user));
  } catch (error) { next(error); }
};

export const updateUser = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid user ID.' });
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const updates = {};
    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || body.name.normalize('NFKC').trim().length < 2 || body.name.normalize('NFKC').trim().length > 120) {
        return res.status(400).json({ message: 'Name must be 2 to 120 characters.' });
      }
      updates.name = body.name.normalize('NFKC').trim();
    }
    if (body.email !== undefined) {
      if (typeof body.email !== 'string' || !validEmail(normalizeEmail(body.email))) return res.status(400).json({ message: 'Provide a valid email address.' });
      updates.email = normalizeEmail(body.email);
    }
    if (body.role !== undefined) {
      if (!['admin', 'member'].includes(body.role)) return res.status(400).json({ message: 'Role must be admin or member.' });
      updates.role = body.role;
    }
    if (body.password !== undefined) {
      if (typeof body.password !== 'string' || body.password.length < 8 || Buffer.byteLength(body.password, 'utf8') > 72) {
        return res.status(400).json({ message: 'Password must contain at least 8 characters and at most 72 UTF-8 bytes.' });
      }
      updates.passwordHash = await bcrypt.hash(body.password, 10);
    }
    if (!Object.keys(updates).length) return res.status(400).json({ message: 'Provide at least one valid user field to update.' });

    const user = await User.findByIdAndUpdate(req.params.id, { $set: updates }, { returnDocument: 'after', runValidators: true });
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json(publicUser(user));
  } catch (error) { next(error); }
};

export const removeUser = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid user ID.' });
    if (String(req.user.userId) === req.params.id) return res.status(400).json({ message: 'You cannot delete your own account.' });
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ message: 'User deleted successfully.' });
  } catch (error) { next(error); }
};
