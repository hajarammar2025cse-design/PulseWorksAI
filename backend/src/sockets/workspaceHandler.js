import mongoose from 'mongoose';
import UserMapping from '../models/UserMapping.js';
import Workspace from '../models/Workspace.js';
import WorkspaceActivity from '../models/WorkspaceActivity.js';
import WorkspaceMessage from '../models/WorkspaceMessage.js';
import logger from '../config/logger.js';

const workspaceRoom = (workspaceId) => `workspace:${workspaceId}`;

const respond = (ack, result) => {
  if (typeof ack === 'function') ack(result);
};

const getWorkspaceId = (payload) => {
  const id = typeof payload === 'string' ? payload : payload?.workspaceId;
  return typeof id === 'string' && mongoose.isValidObjectId(id) ? id : null;
};

/** Register workspace room subscriptions for an authenticated socket. */
export const handleWorkspaceSocket = (socket) => {
  socket.data.workspaceRooms ??= new Set();

  socket.on('workspace:join', async (payload, ack) => {
    const workspaceId = getWorkspaceId(payload);
    if (!workspaceId) {
      return respond(ack, { ok: false, message: 'A valid workspaceId is required.' });
    }

    try {
      const [isOwner, membership] = await Promise.all([
        Workspace.exists({ _id: workspaceId, ownerId: socket.data.userId }),
        UserMapping.exists({ workspaceId, userId: socket.data.userId })
      ]);

      if (!isOwner && !membership) {
        return respond(ack, { ok: false, message: 'Workspace not found or access denied.' });
      }

      const room = workspaceRoom(workspaceId);
      await socket.join(room);
      socket.data.workspaceRooms.add(room);
      const [activities, messages] = await Promise.all([
        WorkspaceActivity.find({ workspaceId }).sort({ createdAt: -1 }).limit(30).populate('userId', 'name'),
        WorkspaceMessage.find({ workspaceId }).sort({ createdAt: -1 }).limit(30).populate('userId', 'name')
      ]);
      socket.emit('workspace:history', { workspaceId, activities: activities.reverse(), messages: messages.reverse() });
      respond(ack, { ok: true, workspaceId });
    } catch (error) {
      logger.warn('Could not join workspace socket room', { workspaceId, userId: socket.data.userId, message: error.message });
      respond(ack, { ok: false, message: 'Unable to join workspace.' });
    }
  });

  socket.on('workspace:message', async (payload, ack) => {
    const workspaceId = getWorkspaceId(payload);
    const message = typeof payload?.message === 'string' ? payload.message.replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1000) : '';
    if (!workspaceId || !message) return respond(ack, { ok: false, message: 'A workspace and message are required.' });
    if (!socket.data.workspaceRooms.has(workspaceRoom(workspaceId))) return respond(ack, { ok: false, message: 'Join this workspace before sending messages.' });
    try {
      const [workspace, membership] = await Promise.all([
        Workspace.exists({ _id: workspaceId, ownerId: socket.data.userId }),
        UserMapping.exists({ workspaceId, userId: socket.data.userId })
      ]);
      if (!workspace && !membership) {
        await socket.leave(workspaceRoom(workspaceId));
        socket.data.workspaceRooms.delete(workspaceRoom(workspaceId));
        return respond(ack, { ok: false, message: 'Workspace access denied.' });
      }
      const record = await WorkspaceMessage.create({ workspaceId, userId: socket.data.userId, message });
      await record.populate('userId', 'name');
      const data = { _id: record._id, workspaceId, message: record.message, createdAt: record.createdAt, user: record.userId };
      socket.nsp.to(workspaceRoom(workspaceId)).emit('workspace:message', data);
      const activity = await WorkspaceActivity.create({ workspaceId, userId: socket.data.userId, type: 'message', message: 'sent a workspace message' });
      await activity.populate('userId', 'name');
      socket.nsp.to(workspaceRoom(workspaceId)).emit('workspace:activity', activity);
      logger.info('Workspace message created', { workspaceId, userId: socket.data.userId });
      respond(ack, { ok: true, message: data });
    } catch (error) {
      logger.error('Workspace message failed', { workspaceId, userId: socket.data.userId, message: error.message });
      respond(ack, { ok: false, message: 'Unable to send message.' });
    }
  });

  socket.on('workspace:leave', async (payload, ack) => {
    const workspaceId = getWorkspaceId(payload);
    if (!workspaceId) {
      return respond(ack, { ok: false, message: 'A valid workspaceId is required.' });
    }

    const room = workspaceRoom(workspaceId);
    await socket.leave(room);
    socket.data.workspaceRooms.delete(room);
    respond(ack, { ok: true, workspaceId });
  });
};

export const getWorkspaceRoom = workspaceRoom;
