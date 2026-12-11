import { Router } from 'express';
import Workspace from '../models/Workspace.js';
import UserMapping from '../models/UserMapping.js';
import User from '../models/User.js';
import bcrypt from 'bcrypt';
import WorkspaceActivity from '../models/WorkspaceActivity.js';
import WorkspaceMessage from '../models/WorkspaceMessage.js';
import { emitToUser, emitToWorkspace } from '../sockets/sockets.js';
import logger from '../config/logger.js';

const router = Router();

const canAccess = async (workspaceId, userId) => Boolean(await Promise.all([
  Workspace.exists({ _id: workspaceId, ownerId: userId }),
  UserMapping.exists({ workspaceId, userId })
]).then(([owner, member]) => owner || member));

router.get('/:id/activity', async (req, res, next) => {
  try {
    if (!await canAccess(req.params.id, req.user.userId)) return res.status(404).json({ message: 'Workspace not found.' });
    const [activities, messages] = await Promise.all([
      WorkspaceActivity.find({ workspaceId: req.params.id }).sort({ createdAt: -1 }).limit(50).populate('userId', 'name'),
      WorkspaceMessage.find({ workspaceId: req.params.id }).sort({ createdAt: -1 }).limit(50).populate('userId', 'name')
    ]);
    res.json({ activities: activities.reverse(), messages: messages.reverse() });
  } catch (error) { next(error); }
});

const recordActivity = async (workspaceId, userId, type, message) => {
  const activity = await WorkspaceActivity.create({ workspaceId, userId, type, message });
  await activity.populate('userId', 'name');
  emitToWorkspace(workspaceId, 'workspace:activity', activity);
  const mappings = await UserMapping.find({ workspaceId }).select('userId');
  for (const member of mappings) emitToUser(member.userId, 'notification:new', { workspaceId, activity });
  return activity;
};

router.get('/', async (req, res, next) => {
  try {
    const memberships = await UserMapping.find({ userId: req.user.userId }).select('workspaceId');
    const workspaceIds = memberships.map((membership) => membership.workspaceId);
    res.json(await Workspace.find({
      $or: [{ ownerId: req.user.userId }, { _id: { $in: workspaceIds } }]
    })
      .populate({ path: 'userMappings', populate: { path: 'userId', select: 'name email' } })
      .sort({ createdAt: -1 }));
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ message: 'Workspace name must be 2–80 characters.' });
    }
    const workspace = await Workspace.create({
      name,
      description: req.body.description || '',
      ownerId: req.user.userId
    });
    const mapping = await UserMapping.create({
      userId: req.user.userId,
      workspaceId: workspace._id,
      role: 'admin'
    });
    workspace.userMappings.push(mapping._id);
    await workspace.save();
    await workspace.populate({ path: 'userMappings', populate: { path: 'userId', select: 'name email' } });
    await recordActivity(workspace._id, req.user.userId, 'workspace_created', `created workspace ${name}`);
    logger.info('Workspace created', { workspaceId: workspace._id, userId: req.user.userId });
    res.status(201).json(workspace);
  } catch (error) { next(error); }
});

router.post('/:id/members', async (req, res, next) => {
  try {
    const workspace = await Workspace.findById(req.params.id);
    if (!workspace) return res.status(404).json({ message: 'Workspace not found.' });

    const adminMapping = await UserMapping.findOne({
      workspaceId: workspace._id,
      userId: req.user.userId,
      role: { $in: ['admin', 'owner'] }
    });
    if (!adminMapping) return res.status(403).json({ message: 'Only workspace admins can add members.' });

    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      return res.status(400).json({ message: 'Member email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    const validPassword = user && await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ message: 'The member email or password is incorrect.' });
    }

    const existingMapping = await UserMapping.findOne({ userId: user._id, workspaceId: workspace._id });
    if (existingMapping) return res.status(409).json({ message: 'This user is already in the workspace.' });

    const mapping = await UserMapping.create({ userId: user._id, workspaceId: workspace._id, role: 'member' });
    workspace.userMappings.push(mapping._id);
    try {
      await workspace.save();
    } catch (error) {
      await UserMapping.findByIdAndDelete(mapping._id);
      throw error;
    }

    await mapping.populate({ path: 'userId', select: 'name email' });
    await recordActivity(workspace._id, req.user.userId, 'member_added', `added ${user.name} to the workspace`);
    emitToUser(user._id, 'notification:new', { workspaceId: workspace._id, message: `You were added to ${workspace.name}.` });
    logger.info('Workspace member added', { workspaceId: workspace._id, actorId: req.user.userId, memberId: user._id });
    res.status(201).json(mapping);
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const workspace = await Workspace.findOneAndDelete({ _id: req.params.id, ownerId: req.user.userId });
    if (!workspace) return res.status(404).json({ message: 'Workspace not found.' });
    await UserMapping.deleteMany({ workspaceId: workspace._id });
    await Promise.all([
      WorkspaceActivity.deleteMany({ workspaceId: workspace._id }),
      WorkspaceMessage.deleteMany({ workspaceId: workspace._id })
    ]);
    logger.info('Workspace deleted', { workspaceId: workspace._id, userId: req.user.userId });
    res.json({ message: 'Workspace deleted successfully.' });
  } catch (error) { next(error); }
});

export default router;
