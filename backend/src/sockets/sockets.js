import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { handleSocketConnection } from './socketHandler.js';
import { getWorkspaceRoom } from './workspaceHandler.js';
import { getAllowedClientOrigins } from '../config/corsOptions.js';
import { AUTH_COOKIE_NAME } from '../config/authCookie.js';
import logger from '../config/logger.js';

let io;

export const initializeSockets = (httpServer) => {
  if (io) return io;

  io = new Server(httpServer, {
    cors: {
      origin: getAllowedClientOrigins(),
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  io.use((socket, next) => {
    const secret = process.env.JWT_SECRET;
    try {
      const cookie = (socket.handshake.headers.cookie || '').split(';')
        .map((item) => item.trim())
        .find((item) => item.startsWith(`${AUTH_COOKIE_NAME}=`));
      const cookieToken = cookie ? decodeURIComponent(cookie.slice(AUTH_COOKIE_NAME.length + 1)) : null;
      const token = socket.handshake.auth?.token || cookieToken;
      if (!token || !secret) return next(new Error('Unauthorized'));
      const claims = jwt.verify(token, secret);
      if (!claims?.userId) return next(new Error('Unauthorized'));
      socket.data.userId = String(claims.userId);
      next();
    } catch {
      logger.warn('Rejected unauthorized Socket.IO connection', { origin: socket.handshake.headers.origin || 'unknown' });
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', handleSocketConnection);
  return io;
};

export const getSocketServer = () => io;

export const emitToUser = (userId, event, payload) => {
  io?.to(`user:${userId}`).emit(event, payload);
};

export const emitToWorkspace = (workspaceId, event, payload) => {
  io?.to(getWorkspaceRoom(String(workspaceId))).emit(event, payload);
};
