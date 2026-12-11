import api from './api.js';

export const summarizeTask = (task) => api.post('/ai/summarize', {
  title: task.title,
  description: task.description || '',
  owner: task.owner || '',
  status: task.status || 'To do',
  dueDate: task.dueDate || ''
}).then((response) => response.data);

export const askTask = (task, prompt) => api.post('/ai/ask', {
  prompt,
  description: task.description || ''
}).then((response) => response.data);
