import { Router } from 'express';
import Task from '../models/Task.js';
import { Readable } from 'node:stream';
import path from 'node:path';
import cloudinary, { configureCloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';
import upload from '../middlewares/upload.js';
import { emitToUser } from '../sockets/sockets.js';

const router = Router();
const cleanText = (value, singleLine = false) => {
  const normalized = value.normalize('NFKC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  return singleLine ? normalized.replace(/\s+/g, ' ').trim() : normalized.trim();
};
const isObjectBody = (body) => body !== null && typeof body === 'object' && !Array.isArray(body);
const isTrustedCloudinaryUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'cloudinary.com' || url.hostname.endsWith('.cloudinary.com'));
  } catch { return false; }
};

const parseAttachment = (req, res, next) => {
  upload.single('attachment')(req, res, (error) => {
    if (error) return res.status(400).json({ message: error.code === 'LIMIT_FILE_SIZE' ? 'File must be 5 MB or smaller.' : error.message, code: 'INVALID_UPLOAD' });
    if (!isCloudinaryConfigured()) {
      return res.status(503).json({ message: 'Attachment upload is not configured. Add Cloudinary credentials to backend/.env, then restart the backend.' });
    }
    next();
  });
};

const sendToCloudinary = (file) => new Promise((resolve, reject) => {
  const stream = cloudinary.uploader.upload_stream({
    folder: 'pulseworks/attachments',
    resource_type: 'auto',
    type: 'authenticated',
    use_filename: true,
    unique_filename: true
  }, (error, result) => {
    if (error) {
      error.isCloudinaryUploadError = true;
      reject(error);
    } else if (typeof result?.secure_url !== 'string' || !isTrustedCloudinaryUrl(result.secure_url)) {
      const uploadError = new Error('Cloudinary did not return a secure HTTPS URL.');
      uploadError.isCloudinaryUploadError = true;
      reject(uploadError);
    } else resolve(result);
  });
  stream.on('error', (error) => {
    error.isCloudinaryUploadError = true;
    reject(error);
  });
  Readable.from([file.buffer]).pipe(stream);
});

const attachmentData = (file, uploaded) => ({
  url: uploaded.secure_url,
  publicId: uploaded.public_id,
  resourceType: uploaded.resource_type,
  accessType: 'authenticated',
  name: path.basename(file.originalname).replace(/[\u0000-\u001F\u007F]/g, '').slice(0, 255),
  mimeType: file.mimetype,
  size: file.size
});

const removeCloudinaryAsset = (attachment) => {
  const resourceType = attachment.resourceType || attachment.url?.match(/\/(image|video|raw)\/upload\//)?.[1] || 'raw';
  return cloudinary.uploader.destroy(attachment.publicId, {
    resource_type: resourceType,
    type: attachment.accessType || 'upload'
  });
};

router.get('/', async (req, res, next) => {
  try {
    const tasks = await Task.find({ userId: req.user.userId }).sort({ _id: -1 });
    res.json(tasks);
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    res.json(task);
  } catch (error) {
    next(error);
  }
});

router.get('/:id/attachments/:attachmentId', async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    const attachment = task.attachments.id(req.params.attachmentId);
    if (!attachment) return res.status(404).json({ message: 'Attachment not found.' });
    if (attachment.accessType === 'authenticated') {
      if (!isCloudinaryConfigured()) return res.status(503).json({ message: 'Cloudinary credentials are required to retrieve this attachment.' });
      configureCloudinary();
      const extension = path.extname(attachment.name).slice(1).toLowerCase() || 'bin';
      const signedUrl = cloudinary.utils.private_download_url(attachment.publicId, extension, {
        resource_type: attachment.resourceType || 'raw',
        type: 'authenticated',
        expires_at: Math.floor(Date.now() / 1000) + 300,
        attachment: true
      });
      if (!isTrustedCloudinaryUrl(signedUrl)) return res.status(502).json({ message: 'Cloudinary did not return a trusted HTTPS download URL.' });
      return res.redirect(302, signedUrl);
    }

    if (!isTrustedCloudinaryUrl(attachment.url)) return res.status(502).json({ message: 'Stored attachment URL is not a trusted Cloudinary HTTPS URL.' });
    res.redirect(302, attachment.url);
  } catch (error) { next(error); }
});

router.post('/:id/attachments', parseAttachment, async (req, res, next) => {
  let uploaded;
  try {
    if (!req.file) return res.status(400).json({ message: 'Choose a file to upload.' });
    configureCloudinary();
    const task = await Task.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    uploaded = await sendToCloudinary(req.file);
    const attachment = attachmentData(req.file, uploaded);
    task.attachments.push(attachment);
    await task.save();
    emitToUser(req.user.userId, 'tasks:changed', { action: 'updated', taskId: task._id });
    res.status(201).json({ attachment: task.attachments[task.attachments.length - 1], task });
  } catch (error) {
    if (uploaded?.public_id) {
      try { await removeCloudinaryAsset({ publicId: uploaded.public_id, resourceType: uploaded.resource_type, accessType: 'authenticated' }); }
      catch (cleanupError) { console.error('Could not clean up failed attachment upload:', cleanupError.message); }
    }
    if (error.isCloudinaryUploadError) {
      error.status = 502;
      error.publicMessage = 'Attachment upload failed while sending the file to Cloudinary. Check the file type, size, and Cloudinary account limits.';
    }
    next(error);
  }
});

router.put('/:id/attachments/:attachmentId', parseAttachment, async (req, res, next) => {
  let uploaded;
  try {
    if (!req.file) return res.status(400).json({ message: 'Choose a replacement file.' });
    configureCloudinary();
    const task = await Task.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    const attachment = task.attachments.id(req.params.attachmentId);
    if (!attachment) return res.status(404).json({ message: 'Attachment not found.' });

    uploaded = await sendToCloudinary(req.file);
    const oldAttachment = attachment.toObject();
    Object.assign(attachment, attachmentData(req.file, uploaded));
    await task.save();
    emitToUser(req.user.userId, 'tasks:changed', { action: 'updated', taskId: task._id });
    try { await removeCloudinaryAsset(oldAttachment); }
    catch (cleanupError) { console.error('Could not remove replaced Cloudinary file:', cleanupError.message); }
    res.json({ message: 'Attachment replaced successfully.', task });
  } catch (error) {
    if (uploaded?.public_id) {
      try { await removeCloudinaryAsset({ publicId: uploaded.public_id, resourceType: uploaded.resource_type, accessType: 'authenticated' }); }
      catch (cleanupError) { console.error('Could not clean up failed replacement:', cleanupError.message); }
    }
    if (error.isCloudinaryUploadError) {
      error.status = 502;
      error.publicMessage = 'Attachment replacement failed while sending the file to Cloudinary. Check the file type, size, and Cloudinary account limits.';
    }
    next(error);
  }
});

router.delete('/:id/attachments/:attachmentId', async (req, res, next) => {
  try {
    if (!isCloudinaryConfigured()) return res.status(503).json({ message: 'Cloudinary is not configured.' });
    configureCloudinary();
    const task = await Task.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    const attachment = task.attachments.id(req.params.attachmentId);
    if (!attachment) return res.status(404).json({ message: 'Attachment not found.' });
    const oldAttachment = attachment.toObject();
    task.attachments.pull({ _id: req.params.attachmentId });
    await task.save();
    emitToUser(req.user.userId, 'tasks:changed', { action: 'updated', taskId: task._id });
    try { await removeCloudinaryAsset(oldAttachment); }
    catch (cleanupError) { console.error('Could not remove Cloudinary file after deleting attachment:', cleanupError.message); }
    res.json({ message: 'Attachment deleted successfully.', task });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, userId: req.user.userId });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    emitToUser(req.user.userId, 'tasks:changed', { action: 'deleted', taskId: task._id });
    res.json({ message: 'Task deleted successfully.', task });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    if (!isObjectBody(req.body)) return res.status(400).json({ message: 'Task data must be an object.' });
    const { title, description = '', status, owner = '' } = req.body;
    if (typeof title !== 'string' || typeof description !== 'string' || typeof owner !== 'string') {
      return res.status(400).json({ message: 'Title, description, and owner must be text.' });
    }
    const sanitizedTitle = cleanText(title, true);
    const sanitizedDescription = cleanText(description);
    const sanitizedOwner = cleanText(owner, true);
    if (sanitizedDescription.length > 5000 || sanitizedOwner.length > 120) {
      return res.status(400).json({ message: 'Description must be 5,000 characters or fewer and owner 120 characters or fewer.' });
    }
    const task = await Task.create({
      title: sanitizedTitle,
      description: sanitizedDescription,
      status,
      owner: sanitizedOwner,
      userId: req.user.userId
    });
    emitToUser(req.user.userId, 'tasks:changed', { action: 'created', taskId: task._id });
    res.status(201).json(task);
  } catch (error) {
    next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!isObjectBody(req.body)) return res.status(400).json({ message: 'Task updates must be an object.' });
    const allowedFields = ['title', 'description', 'status', 'owner'];
    const updates = {};
    for (const [field, value] of Object.entries(req.body)) {
      if (!allowedFields.includes(field)) continue;
      if (field === 'status') updates.status = value;
      else if (typeof value !== 'string') return res.status(400).json({ message: `${field} must be text.` });
      else updates[field] = cleanText(value, field !== 'description');
    }
    if ((updates.title?.length ?? 0) > 120 || (updates.owner?.length ?? 0) > 120 || (updates.description?.length ?? 0) > 5000) {
      return res.status(400).json({ message: 'Title and owner must be 120 characters or fewer; description 5,000 characters or fewer.' });
    }
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.userId },
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    emitToUser(req.user.userId, 'tasks:changed', { action: 'updated', taskId: task._id });
    res.json({ message: 'Task updated successfully.', task });
  } catch (error) {
    next(error);
  }
});



export default router;
