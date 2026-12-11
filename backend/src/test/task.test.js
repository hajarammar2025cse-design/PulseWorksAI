import { afterAll, beforeAll, beforeEach, describe, expect, test } from '@jest/globals';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import taskRouter from '../routes/taskRoutes.js';
import requiredAuth from '../middlewares/auth.js';
import Task from '../models/Task.js';

const JWT_SECRET = 'task-api-test-secret';
const userId = new mongoose.Types.ObjectId().toString();
let httpServer;
let baseUrl;
let authToken;
const testDatabaseName = `pulseworks_task_test_${process.pid}_${Date.now()}`;

const request = (path, options = {}) => fetch(`${baseUrl}/api/tasks${path}`, {
  ...options,
  headers: {
    Authorization: `Bearer ${authToken}`,
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers
  }
});

beforeAll(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(`mongodb://127.0.0.1:27017/${testDatabaseName}`);

  const app = express();
  app.use(express.json());
  app.use('/api/tasks', requiredAuth, taskRouter);
  app.use((error, req, res, next) => {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  });

  httpServer = await new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
  baseUrl = `http://127.0.0.1:${httpServer.address().port}`;
  authToken = jwt.sign({ userId }, JWT_SECRET);
});

beforeEach(async () => {
  await Task.deleteMany({});
});

afterAll(async () => {
  if (httpServer) await new Promise((resolve, reject) => httpServer.close((error) => error ? reject(error) : resolve()));
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  delete process.env.JWT_SECRET;
});

describe('Tasks API', () => {
  test('POST /api/tasks creates a task', async () => {
    const response = await request('/', {
      method: 'POST',
      body: JSON.stringify({ title: 'Plan release', description: 'Prepare v1', owner: 'Alex', status: 'Doing' })
    });
    const task = await response.json();

    expect(response.status).toBe(201);
    expect(task).toMatchObject({
      title: 'Plan release',
      description: 'Prepare v1',
      owner: 'Alex',
      status: 'Doing',
      userId
    });
    expect(task._id).toBeDefined();
  });

  test('GET /api/tasks lists only the authenticated user’s tasks', async () => {
    await Task.create([
      { title: 'My task', userId },
      { title: 'Another user task', userId: new mongoose.Types.ObjectId() }
    ]);

    const response = await request('/');
    const tasks = await response.json();

    expect(response.status).toBe(200);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toBe('My task');
  });

  test('GET /api/tasks/:id returns the requested task', async () => {
    const task = await Task.create({ title: 'Read task', userId });

    const response = await request(`/${task.id}`);
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result).toMatchObject({ _id: task.id, title: 'Read task' });
  });

  test('PUT /api/tasks/:id updates task fields', async () => {
    const task = await Task.create({ title: 'Old title', userId });

    const response = await request(`/${task.id}`, {
      method: 'PUT',
      body: JSON.stringify({ title: 'New title', status: 'Done', ignored: 'field' })
    });
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result).toMatchObject({
      message: 'Task updated successfully.',
      task: { _id: task.id, title: 'New title', status: 'Done' }
    });
    expect(result.task.ignored).toBeUndefined();
  });

  test('DELETE /api/tasks/:id removes the task', async () => {
    const task = await Task.create({ title: 'Remove me', userId });

    const response = await request(`/${task.id}`, { method: 'DELETE' });
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result).toMatchObject({
      message: 'Task deleted successfully.',
      task: { _id: task.id, title: 'Remove me' }
    });
    await expect(Task.findById(task.id)).resolves.toBeNull();
  });
});
