
import api from './api.js';
import { disconnectSocket } from './socket.js';

export const signIn = async (credentials) => {
  const { data } = await api.post('/auth/login', credentials);

  if (!data.user) {
    throw new Error('Authenticated user details were not received.');
  }

  // New sessions use the HttpOnly cookie; discard any token from an older session.
  localStorage.removeItem('pulseworks_token');
  localStorage.setItem('pulseworks_user', JSON.stringify(data.user));
  sessionStorage.setItem('pulseworks_authenticated', 'true');

  return data;
};

export const signUp = async (details) => {
  const { data } = await api.post('/auth/register', details);

  return data.user;
};

export const signOut = async () => {
  try { await api.post('/auth/logout'); }
  catch { /* Clear the local session even when the API is unreachable. */ }
  finally {
    disconnectSocket();
    localStorage.removeItem('pulseworks_token');
    localStorage.removeItem('pulseworks_user');
    sessionStorage.removeItem('pulseworks_authenticated');
  }
};

export const getAuthError = (error) =>
  error.response?.data?.message ||
  error.message ||
  'Unable to connect to the authentication service. Please try again.';

