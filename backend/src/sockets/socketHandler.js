import { handleWorkspaceSocket } from './workspaceHandler.js';
import logger from '../config/logger.js';

/** Attach all application socket events to an authenticated Socket.IO client. */
export const handleSocketConnection = (socket) => {
  const userId = socket.data.userId;
  const userRoom = `user:${userId}`;

  socket.join(userRoom);
  handleWorkspaceSocket(socket);

  socket.emit('socket:ready', { userId });
  logger.info('Authenticated socket connected', { userId, socketId: socket.id });

  socket.on('disconnect', (reason) => {
    logger.info('Socket disconnected', { userId, socketId: socket.id, reason });
  });
};
