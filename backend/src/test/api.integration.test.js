import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import bcrypt from 'bcrypt';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Writable } from 'node:stream';
import { io as createSocketClient } from '../../../frontend/node_modules/socket.io-client/build/esm/index.js';
import app from '../app.js';
import cloudinary from '../config/cloudinary.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { initializeSockets, getSocketServer } from '../sockets/sockets.js';

const JWT_SECRET = 'pulseworks-api-integration-test-secret';
const originalConfig = {
  gemini: process.env.GEMINI_API_KEY,
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  cloudKey: process.env.CLOUDINARY_API_KEY,
  cloudSecret: process.env.CLOUDINARY_API_SECRET
};
let server;
let baseUrl;
let memberToken;
let memberCookie;
let adminToken;
let memberId;
let adminId;
let workspaceId;
let taskId;
let attachmentTaskId;
const testDatabaseName = `pulseworks_api_test_${process.pid}_${Date.now()}`;

const jsonRequest = (path, { token, cookie, method = 'GET', body, origin, redirect } = {}) => fetch(`${baseUrl}${path}`, {
  method,
  headers: {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(cookie ? { Cookie: cookie } : {}),
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(origin ? { Origin: origin } : {})
  },
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  ...(redirect ? { redirect } : {})
});

const uploadRequest = (path, { token, method = 'POST', fileName, mimeType, contents = 'file contents' } = {}) => {
  const form = new FormData();
  if (fileName) form.append('attachment', new Blob([contents], { type: mimeType }), fileName);
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
    redirect: 'manual'
  });
};

const decode = async (response) => response.json();

beforeAll(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  delete process.env.GEMINI_API_KEY;
  await mongoose.connect(`mongodb://127.0.0.1:27017/${testDatabaseName}`);
  server = http.createServer(app);
  initializeSockets(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  if (getSocketServer()) await new Promise((resolve) => getSocketServer().close(resolve));
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  delete process.env.JWT_SECRET;
  delete process.env.CLIENT_ORIGIN;
  for (const [key, value] of Object.entries({
    GEMINI_API_KEY: originalConfig.gemini,
    CLOUDINARY_CLOUD_NAME: originalConfig.cloudName,
    CLOUDINARY_API_KEY: originalConfig.cloudKey,
    CLOUDINARY_API_SECRET: originalConfig.cloudSecret
  })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('PulseWorks API integration', () => {
  test('health, Helmet headers, CORS allowlist, and JSON 404', async () => {
    const health = await jsonRequest('/api/health', { origin: 'http://localhost:5173' });
    expect(health.status).toBe(200);
    expect(health.headers.get('x-content-type-options')).toBe('nosniff');
    expect(health.headers.get('content-security-policy')).toBeTruthy();
    expect(health.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    expect(await decode(health)).toMatchObject({ status: 'running' });

    const disallowed = await jsonRequest('/api/health', { origin: 'https://untrusted.example' });
    expect(disallowed.headers.get('access-control-allow-origin')).toBeNull();
    const allowedPreflight = await fetch(`${baseUrl}/api/tasks`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,authorization' }
    });
    expect(allowedPreflight.status).toBe(204);
    expect(allowedPreflight.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    expect(allowedPreflight.headers.get('access-control-allow-credentials')).toBe('true');
    const blockedPreflight = await fetch(`${baseUrl}/api/tasks`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://untrusted.example', 'Access-Control-Request-Method': 'POST' }
    });
    expect(blockedPreflight.headers.get('access-control-allow-origin')).toBeNull();
    const missing = await jsonRequest('/api/not-a-route');
    expect(missing.status).toBe(404);
    expect(await decode(missing)).toMatchObject({ code: 'NOT_FOUND' });
  });

  test('registration and login issue an HttpOnly cookie without exposing the JWT', async () => {
    const invalid = await jsonRequest('/api/auth/register', { method: 'POST', body: { name: { $gt: '' }, email: 'x', password: 'x' } });
    expect(invalid.status).toBe(400);
    expect((await decode(invalid)).message).toBeTruthy();

    const registered = await jsonRequest('/api/auth/register', {
      method: 'POST', body: { name: 'API Member', email: ' MEMBER@example.com ', password: 'member-password' }
    });
    expect(registered.status).toBe(201);
    expect(await decode(registered)).toMatchObject({ user: { email: 'member@example.com', role: 'member' } });
    const login = await jsonRequest('/api/auth/login', {
      method: 'POST', body: { email: 'member@example.com', password: 'member-password' }
    });
    const loginData = await decode(login);
    expect(login.status).toBe(200);
    expect(loginData.token).toBeUndefined();
    expect(loginData.user.email).toBe('member@example.com');
    const setCookie = login.headers.get('set-cookie');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    memberCookie = setCookie.split(';')[0];
    memberId = loginData.user.id;
    memberToken = jwt.sign({ userId: memberId, role: 'member' }, JWT_SECRET);
    expect((await jsonRequest('/api/tasks', { cookie: memberCookie, origin: 'http://localhost:5173' })).status).toBe(200);
    const logout = await jsonRequest('/api/auth/logout', { cookie: memberCookie, origin: 'http://localhost:5173', method: 'POST' });
    expect(logout.status).toBe(200);
    expect(logout.headers.get('set-cookie').toLowerCase()).toContain('expires=thu, 01 jan 1970');
    expect((await jsonRequest('/api/tasks')).status).toBe(401);
    expect((await jsonRequest('/api/auth/logout', { cookie: memberCookie, origin: 'https://untrusted.example', method: 'POST' })).status).toBe(403);
    const badLogin = await jsonRequest('/api/auth/login', { method: 'POST', body: { email: 'member@example.com', password: 'wrong-password' } });
    expect(badLogin.status).toBe(400);
  });

  test('task CRUD requires JWT, scopes records to the caller, and ignores Mongo operators', async () => {
    const unauthenticated = await jsonRequest('/api/tasks');
    expect(unauthenticated.status).toBe(401);
    const invalidToken = await jsonRequest('/api/tasks', { token: 'invalid-token' });
    expect(invalidToken.status).toBe(401);
    const expiredToken = jwt.sign({ userId: memberId, role: 'member' }, JWT_SECRET, { expiresIn: -1 });
    expect((await jsonRequest('/api/tasks', { token: expiredToken })).status).toBe(401);

    const injectedCreate = await jsonRequest('/api/tasks', {
      token: memberToken, method: 'POST',
      body: { title: '  Secure task  ', description: '  task details  ', '$set': { userId: 'foreign-user' } }
    });
    expect(injectedCreate.status).toBe(201);
    const task = await decode(injectedCreate);
    taskId = task._id;
    expect(task).toMatchObject({ title: 'Secure task', description: 'task details', userId: memberId });

    const list = await jsonRequest('/api/tasks', { token: memberToken });
    expect((await decode(list)).map((item) => item._id)).toContain(taskId);
    const one = await jsonRequest(`/api/tasks/${taskId}`, { token: memberToken });
    expect((await decode(one))._id).toBe(taskId);

    const invalidUpdate = await jsonRequest(`/api/tasks/${taskId}`, { token: memberToken, method: 'PUT', body: { title: { $ne: '' } } });
    expect(invalidUpdate.status).toBe(400);
    const update = await jsonRequest(`/api/tasks/${taskId}`, { token: memberToken, method: 'PUT', body: { title: 'Updated task', status: 'Doing', ignored: 'value' } });
    expect(await decode(update)).toMatchObject({ task: { title: 'Updated task', status: 'Doing' } });

    const otherId = new mongoose.Types.ObjectId().toString();
    const otherToken = jwt.sign({ userId: otherId, role: 'member' }, JWT_SECRET);
    expect((await jsonRequest(`/api/tasks/${taskId}`, { token: otherToken })).status).toBe(404);
    expect((await jsonRequest(`/api/tasks/${taskId}`, { token: memberToken, method: 'DELETE' })).status).toBe(200);
  });

  test('admin-protected user CRUD returns no password hashes and uses bcrypt-compatible passwords', async () => {
    const memberDenied = await jsonRequest('/api/users', { token: memberToken });
    expect(memberDenied.status).toBe(403);

    const admin = await User.create({ name: 'API Admin', email: 'admin@example.com', passwordHash: await bcrypt.hash('admin-password', 10), role: 'admin' });
    adminId = String(admin._id);
    adminToken = jwt.sign({ userId: adminId, role: 'admin' }, JWT_SECRET);

    const created = await jsonRequest('/api/users', { token: adminToken, method: 'POST', body: { name: 'Managed User', email: 'managed@example.com', role: 'member', password: 'managed-password' } });
    const managed = await decode(created);
    expect(created.status).toBe(201);
    expect(managed.passwordHash).toBeUndefined();
    expect((await jsonRequest('/api/users', { token: adminToken })).status).toBe(200);
    expect((await jsonRequest(`/api/users/${managed._id}`, { token: adminToken })).status).toBe(200);

    const updated = await jsonRequest(`/api/users/${managed._id}`, { token: adminToken, method: 'PUT', body: { name: 'Changed User', password: 'changed-password' } });
    expect(await decode(updated)).toMatchObject({ name: 'Changed User' });
    const managedLogin = await jsonRequest('/api/auth/login', { method: 'POST', body: { email: 'managed@example.com', password: 'changed-password' } });
    expect(managedLogin.status).toBe(200);

    const selfDelete = await jsonRequest(`/api/users/${adminId}`, { token: adminToken, method: 'DELETE' });
    expect(selfDelete.status).toBe(400);
    expect((await jsonRequest(`/api/users/${managed._id}`, { token: adminToken, method: 'DELETE' })).status).toBe(200);
  });

  test('workspace list/create/member/delete APIs preserve authenticated access', async () => {
    expect((await jsonRequest('/api/workspaces', { token: memberToken })).status).toBe(200);
    const created = await jsonRequest('/api/workspaces', { token: adminToken, method: 'POST', body: { name: 'API Workspace' } });
    const workspace = await decode(created);
    workspaceId = String(workspace._id);
    expect(created.status).toBe(201);

    const addMember = await jsonRequest(`/api/workspaces/${workspaceId}/members`, {
      token: adminToken, method: 'POST', body: { email: 'member@example.com', password: 'member-password' }
    });
    expect(addMember.status).toBe(201);
    expect((await jsonRequest('/api/workspaces', { token: memberToken })).status).toBe(200);
    expect((await jsonRequest(`/api/workspaces/${workspaceId}/activity`)).status).toBe(401);
    const activity = await jsonRequest(`/api/workspaces/${workspaceId}/activity`, { token: memberToken });
    expect(activity.status).toBe(200);
    expect(await decode(activity)).toMatchObject({ activities: expect.arrayContaining([expect.objectContaining({ type: 'workspace_created' })]), messages: [] });
    expect((await jsonRequest(`/api/workspaces/${workspaceId}`, { token: adminToken, method: 'DELETE' })).status).toBe(200);
  });

  test('Socket.IO rejects unauthorized clients and delivers authenticated workspace chat/activity', async () => {
    const created = await jsonRequest('/api/workspaces', { token: adminToken, method: 'POST', body: { name: 'Socket Workspace' } });
    workspaceId = String((await decode(created))._id);
    await jsonRequest(`/api/workspaces/${workspaceId}/members`, { token: adminToken, method: 'POST', body: { email: 'member@example.com', password: 'member-password' } });
    const denied = createSocketClient(baseUrl, { transports: ['websocket'], auth: { token: 'invalid-token' }, reconnection: false });
    const deniedError = await new Promise((resolve, reject) => {
      denied.once('connect_error', resolve);
      denied.once('connect', () => reject(new Error('An invalid socket token was accepted.')));
      const timeout = setTimeout(() => reject(new Error('Unauthorized socket check timed out.')), 3000);
      timeout.unref?.();
    });
    expect(deniedError.message).toBe('Unauthorized');
    denied.close();

    const client = createSocketClient(baseUrl, { transports: ['websocket'], auth: { token: memberToken }, reconnection: false });
    try {
      await new Promise((resolve, reject) => {
        client.once('socket:ready', resolve);
        client.once('connect_error', reject);
        const timeout = setTimeout(() => reject(new Error('Authenticated socket check timed out.')), 3000);
        timeout.unref?.();
      });
      const joined = await new Promise(resolve => client.emit('workspace:join', { workspaceId }, resolve));
      expect(joined).toMatchObject({ ok: true, workspaceId });
      const received = new Promise((resolve, reject) => {
        client.once('workspace:message', resolve);
        const timeout = setTimeout(() => reject(new Error('Workspace chat event timed out.')), 3000);
        timeout.unref?.();
      });
      const acknowledgement = await new Promise(resolve => client.emit('workspace:message', { workspaceId, message: '<b>Hello</b> team' }, resolve));
      expect(acknowledgement.ok).toBe(true);
      expect((await received).message).toBe('Hello team');
    } finally { client.close(); }
  });

  test('AI endpoints validate input without contacting Gemini', async () => {
    const analyze = await jsonRequest('/api/ai/analyze', { token: memberToken, method: 'POST', body: { title: 'x' } });
    expect(analyze.status).toBe(400);
    const summarize = await jsonRequest('/api/ai/summarize', { token: memberToken, method: 'POST', body: { title: 'x' } });
    expect(summarize.status).toBe(400);
    const ask = await jsonRequest('/api/ai/ask', { token: memberToken, method: 'POST', body: { prompt: '' } });
    expect(ask.status).toBe(400);

    const analyzeUnconfigured = await jsonRequest('/api/ai/analyze', { token: memberToken, method: 'POST', body: { title: 'Prepare a clear release plan' } });
    expect(analyzeUnconfigured.status).toBe(503);
    const summarizeUnconfigured = await jsonRequest('/api/ai/summarize', { token: memberToken, method: 'POST', body: { title: 'Prepare a clear release plan' } });
    expect(summarizeUnconfigured.status).toBe(503);
    const askUnconfigured = await jsonRequest('/api/ai/ask', { token: memberToken, method: 'POST', body: { prompt: 'What should happen next?' } });
    expect(askUnconfigured.status).toBe(503);
  });

  test('attachment APIs enforce 5 MB/type rules and authorize upload, download, replacement, and deletion', async () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    expect((await jsonRequest(`/api/tasks/${taskId}/attachments`, { token: memberToken, method: 'POST' })).status).toBe(503);
    expect((await jsonRequest(`/api/tasks/${taskId}/attachments/000000000000000000000001`, { token: memberToken, method: 'PUT' })).status).toBe(503);
    expect((await jsonRequest(`/api/tasks/${taskId}/attachments/000000000000000000000001`, { token: memberToken, method: 'DELETE' })).status).toBe(503);

    process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
    process.env.CLOUDINARY_API_KEY = 'test-api-key';
    process.env.CLOUDINARY_API_SECRET = 'test-api-secret';
    const attachmentTask = await Task.create({ title: 'Attachment test task', userId: memberId });
    attachmentTaskId = String(attachmentTask._id);

    const noFile = await uploadRequest(`/api/tasks/${attachmentTaskId}/attachments`, { token: memberToken });
    expect(noFile.status).toBe(400);
    const wrongMime = await uploadRequest(`/api/tasks/${attachmentTaskId}/attachments`, {
      token: memberToken, fileName: 'report.pdf', mimeType: 'text/plain'
    });
    expect(wrongMime.status).toBe(400);
    const tooLarge = await uploadRequest(`/api/tasks/${attachmentTaskId}/attachments`, {
      token: memberToken, fileName: 'large.txt', mimeType: 'text/plain', contents: new Uint8Array(5 * 1024 * 1024 + 1)
    });
    expect(tooLarge.status).toBe(400);

    const originalUploadStream = cloudinary.uploader.upload_stream;
    const originalDestroy = cloudinary.uploader.destroy;
    const originalPrivateDownloadUrl = cloudinary.utils.private_download_url;
    const deletedAssets = [];
    let signedDownloadOptions;
    let uploadOptions;
    let uploadNumber = 0;
    cloudinary.uploader.upload_stream = (options, callback) => {
      uploadOptions = options;
      uploadNumber += 1;
      const result = {
        secure_url: `https://res.cloudinary.com/test-cloud/raw/upload/v1/pulseworks/test-${uploadNumber}.txt`,
        public_id: `pulseworks/test-${uploadNumber}`,
        resource_type: 'raw'
      };
      const stream = new Writable({ write(chunk, encoding, done) { done(); } });
      stream.on('finish', () => callback(null, result));
      return stream;
    };
    cloudinary.uploader.destroy = async (publicId) => { deletedAssets.push(publicId); return { result: 'ok' }; };
    cloudinary.utils.private_download_url = (publicId, format, options) => {
      signedDownloadOptions = { publicId, format, ...options };
      return 'https://api.cloudinary.com/v1_1/test-cloud/raw/download?signature=mocked';
    };

    try {
      const uploaded = await uploadRequest(`/api/tasks/${attachmentTaskId}/attachments`, {
        token: memberToken, fileName: 'notes.txt', mimeType: 'text/plain'
      });
      const uploadedData = await decode(uploaded);
      expect(uploaded.status).toBe(201);
      expect(uploadedData.attachment.url).toMatch(/^https:\/\//);
      expect(uploadedData.attachment.accessType).toBe('authenticated');
      expect(uploadOptions).toMatchObject({ resource_type: 'auto', type: 'authenticated' });
      const attachmentId = uploadedData.attachment._id;

      const unauthenticatedDownload = await jsonRequest(`/api/tasks/${attachmentTaskId}/attachments/${attachmentId}`);
      expect(unauthenticatedDownload.status).toBe(401);
      const otherToken = jwt.sign({ userId: new mongoose.Types.ObjectId().toString(), role: 'member' }, JWT_SECRET);
      expect((await jsonRequest(`/api/tasks/${attachmentTaskId}/attachments/${attachmentId}`, { token: otherToken })).status).toBe(404);
      const download = await jsonRequest(`/api/tasks/${attachmentTaskId}/attachments/${attachmentId}`, { token: memberToken, redirect: 'manual' });
      expect(download.status).toBe(302);
      expect(download.headers.get('location')).toContain('api.cloudinary.com');
      expect(signedDownloadOptions).toMatchObject({ publicId: 'pulseworks/test-1', format: 'txt', type: 'authenticated', attachment: true });
      expect(signedDownloadOptions.expires_at).toBeGreaterThan(Math.floor(Date.now() / 1000));

      const replaced = await uploadRequest(`/api/tasks/${attachmentTaskId}/attachments/${attachmentId}`, {
        token: memberToken, method: 'PUT', fileName: 'replacement.txt', mimeType: 'text/plain'
      });
      expect(replaced.status).toBe(200);
      const replacedData = await decode(replaced);
      expect(replacedData.task.attachments[0].url).toContain('test-2.txt');
      expect(deletedAssets).toContain('pulseworks/test-1');

      const removed = await jsonRequest(`/api/tasks/${attachmentTaskId}/attachments/${attachmentId}`, { token: memberToken, method: 'DELETE' });
      expect(removed.status).toBe(200);
      expect(deletedAssets).toContain('pulseworks/test-2');
    } finally {
      cloudinary.uploader.upload_stream = originalUploadStream;
      cloudinary.uploader.destroy = originalDestroy;
      cloudinary.utils.private_download_url = originalPrivateDownloadUrl;
    }
  });
});
