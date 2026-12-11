import { useEffect, useState } from 'react';
import { z } from 'zod';

const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024;
const allowedAttachmentExtensions = new Set([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv',
  'jpg', 'jpeg', 'png', 'gif', 'webp'
]);
const allowedAttachmentMimeTypes = new Set([
  'application/pdf', 'text/plain', 'text/csv',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg', 'image/png', 'image/gif', 'image/webp'
]);

const attachmentSchema = z.custom((file) => (
  file === null || (typeof File !== 'undefined' && file instanceof File)
), 'Choose a valid file.')
  .nullable()
  .refine((file) => !file || file.size <= MAX_ATTACHMENT_SIZE, 'Attachment must be 5 MB or smaller.')
  .refine((file) => {
    if (!file) return true;
    const extension = file.name.split('.').pop()?.toLowerCase();
    return allowedAttachmentExtensions.has(extension) && allowedAttachmentMimeTypes.has(file.type);
  }, 'Choose a PDF, Office, text, CSV, or common image file.');

const taskFormSchema = z.object({
  title: z.string().min(3, 'Title must contain at least 3 characters.').max(120, 'Title must be 120 characters or fewer.'),
  owner: z.string().max(120, 'Owner must be 120 characters or fewer.'),
  status: z.enum(['To do', 'Doing', 'Done'], { errorMap: () => ({ message: 'Choose a valid task status.' }) }),
  description: z.string().max(5000, 'Description must be 5,000 characters or fewer.'),
  attachment: attachmentSchema
});

const initialForm = { title: '', owner: '', status: 'To do', description: '' };

const sanitizeText = (value, { singleLine = false } = {}) => {
  const normalized = String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  return singleLine ? normalized.replace(/\s+/g, ' ').trim() : normalized.trim();
};

function TaskForm({ task, onSave, onCancel, saving }) {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [attachment, setAttachment] = useState(null);

  useEffect(() => {
    if (task) {
      setForm({
        title: task.title || '',
        owner: task.owner || '',
        status: task.status || 'To do',
        description: task.description || ''
      });
    } else {
      setForm(initialForm);
    }
    setErrors({});
    setAttachment(null);
  }, [task]);

  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  };

  const submit = (event) => {
    event.preventDefault();
    const sanitizedForm = {
      title: sanitizeText(form.title, { singleLine: true }),
      owner: sanitizeText(form.owner, { singleLine: true }),
      status: form.status,
      description: sanitizeText(form.description),
      attachment
    };
    const result = taskFormSchema.safeParse(sanitizedForm);

    if (!result.success) {
      const nextErrors = {};
      result.error.issues.forEach((issue) => {
        const field = issue.path[0] || 'form';
        if (!nextErrors[field]) nextErrors[field] = issue.message;
      });
      setErrors(nextErrors);
      const firstInvalidField = Object.keys(nextErrors)[0];
      if (firstInvalidField !== 'attachment' && firstInvalidField !== 'form') {
        event.currentTarget.elements.namedItem(firstInvalidField)?.focus();
      }
      return;
    }

    setErrors({});
    setForm({
      title: result.data.title,
      owner: result.data.owner,
      status: result.data.status,
      description: result.data.description
    });
    onSave({ ...result.data, attachment });
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <form className="task-form" onSubmit={submit} noValidate>
        <div className="form-heading">
          <div><span className="eyebrow">TASK MANAGEMENT</span><h2>{task ? 'Edit Task' : 'New Task'}</h2></div>
          <button type="button" className="icon-close" onClick={onCancel} aria-label="Close task form">×</button>
        </div>

        {Object.keys(errors).length > 0 && <p className="validation-summary" role="alert">Please correct the highlighted fields.</p>}

        <label htmlFor="task-title">Task title</label>
        <input id="task-title" name="title" value={form.title} onChange={change} placeholder="Enter task title" autoFocus maxLength={140} aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'task-title-error' : undefined} />
        {errors.title && <p className="field-error" id="task-title-error">{errors.title}</p>}

        <div className="form-row">
          <div className="form-field">
            <label htmlFor="task-owner">Owner</label>
            <input id="task-owner" name="owner" value={form.owner} onChange={change} placeholder="Enter owner name" maxLength={140} aria-invalid={Boolean(errors.owner)} aria-describedby={errors.owner ? 'task-owner-error' : undefined} />
            {errors.owner && <p className="field-error" id="task-owner-error">{errors.owner}</p>}
          </div>
          <div className="form-field">
            <label htmlFor="task-status">Status</label>
            <select id="task-status" name="status" value={form.status} onChange={change} aria-invalid={Boolean(errors.status)} aria-describedby={errors.status ? 'task-status-error' : undefined}>
              <option>To do</option><option>Doing</option><option>Done</option>
            </select>
            {errors.status && <p className="field-error" id="task-status-error">{errors.status}</p>}
          </div>
        </div>

        <label htmlFor="task-description">Description</label>
        <textarea id="task-description" name="description" rows="3" value={form.description} onChange={change} placeholder="Add task details..." maxLength={5100} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? 'task-description-error' : undefined} />
        {errors.description && <p className="field-error" id="task-description-error">{errors.description}</p>}

        <label htmlFor="task-attachment">Attachment</label>
        <input id="task-attachment" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.jpg,.jpeg,.png,.gif,.webp" aria-invalid={Boolean(errors.attachment)} aria-describedby={errors.attachment ? 'task-attachment-error' : undefined} onChange={(event) => {
          setAttachment(event.target.files?.[0] || null);
          setErrors((current) => {
            if (!current.attachment) return current;
            const next = { ...current };
            delete next.attachment;
            return next;
          });
        }} />
        {attachment && <small>{attachment.name} · {(attachment.size / 1024 / 1024).toFixed(1)} MB</small>}
        {errors.attachment && <p className="field-error" id="task-attachment-error">{errors.attachment}</p>}

        <div className="form-actions">
          <button type="button" className="cancel-btn" onClick={onCancel}>Cancel</button>
          <button className="primary-btn" disabled={saving}>{saving ? 'Saving...' : 'Save task'}</button>
        </div>
      </form>
    </div>
  );
}

export default TaskForm;
