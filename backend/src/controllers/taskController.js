import Task from '../models/Task.js';

export const getTasks = async (req, res) => {
  const tasks = await Task.find().sort({ createdAt: -1 });
  res.json(tasks);
};

export const getTask = async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  res.json(task);
};

export const createTask = async (req, res) => {
  const { title, owner, description, status } = req.body;
  if (!title || title.trim().length < 3 || title.trim().length > 120) {
    return res.status(400).json({ message: 'Title must be 3–120 characters' });
  }
  const task = await Task.create({ title: title.trim(), owner, description, status });
  res.status(201).json(task);
};

export const updateTask = async (req, res) => {
  const data = { ...req.body };
  if (data.title !== undefined) data.title = data.title.trim();
  if (data.dueDate === '') data.dueDate = null;
  const task = await Task.findByIdAndUpdate(req.params.id, data, { returnDocument: 'after', runValidators: true });
  if (!task) return res.status(404).json({ message: 'Task not found' });
  res.json(task);
};

export const deleteTask = async (req, res) => {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  res.json({ message: 'Task deleted successfully' });
};
