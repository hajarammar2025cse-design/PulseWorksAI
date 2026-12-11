import api, { apiurl } from './api.js';

export const getTasks = () => api.get('/tasks')
  .then((response) => response)
  .catch((error) => Promise.reject(error));

export const createTask = (task) => api.post('/tasks', task)
  .then((response) => response)
  .catch((error) => Promise.reject(error));

export const updateTask = (id, task) => api.put(`/tasks/${id}`, task)
  .then((response) => response)
  .catch((error) => Promise.reject(error));

export const deleteTask = (id) => api.delete(`/tasks/${id}`)
  .then((response) => response)
  .catch((error) => Promise.reject(error));

export const uploadTaskAttachment = (id, file) => {
  const data = new FormData();
  data.append('attachment', file);
  return api.post(`/tasks/${id}/attachments`, data).then((response) => response);
};

export const replaceTaskAttachment = (taskId, attachmentId, file) => {
  const data = new FormData();
  data.append('attachment', file);
  return api.put(`/tasks/${taskId}/attachments/${attachmentId}`, data);
};

export const deleteTaskAttachment = (taskId, attachmentId) =>
  api.delete(`/tasks/${taskId}/attachments/${attachmentId}`);

export const getTaskAttachmentUrl = (taskId, attachmentId) => {
  return `${apiurl}/tasks/${encodeURIComponent(taskId)}/attachments/${encodeURIComponent(attachmentId)}`;
};
