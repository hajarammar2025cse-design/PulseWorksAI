import { io } from 'socket.io-client';
import { isAllowedApiOrigin } from './api.js';

let socket;
let socketToken;

export const connectSocket = () => {
  const token = localStorage.getItem('pulseworks_token');
  const session = token || (sessionStorage.getItem('pulseworks_authenticated') === 'true' ? 'cookie-session' : null);
  if (!session) { disconnectSocket(); return null; }

  if (socket && socketToken === session) {
    if (!socket.connected) socket.connect();
    return socket;
  }

  disconnectSocket();
  socketToken = session;
  const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
  if (!isAllowedApiOrigin(socketUrl)) {
    console.error('Blocked Socket.IO connection to an untrusted domain. Add its origin to VITE_API_ALLOWED_ORIGINS to allow it.');
    return null;
  }

  socket = io(socketUrl, {
    ...(token ? { auth: { token } } : {}),
    withCredentials: true,
    reconnection: true,
    reconnectionAttempts: 5
  });

  socket.on('connect', () => {
    console.info('Socket connected:', socket.id);
  });
  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error.message);
    if (error.message === 'Unauthorized') {
      window.dispatchEvent(new Event('pulseworks:unauthorized'));
    }
  });
  socket.on('disconnect', (reason) => {
    console.info('Socket disconnected:', reason);
  });

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = undefined;
    socketToken = undefined;
  }
};

// Keep the existing Tasks page import using the shared singleton connection.
export const connectTaskSocket = connectSocket;
