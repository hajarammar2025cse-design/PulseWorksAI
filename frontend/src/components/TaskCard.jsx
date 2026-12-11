import { useEffect, useState } from 'react';
import { askTask } from '../services/aiService.js';
import { getTaskAttachmentUrl } from '../services/taskService.js';

function TaskCard({ task, onEdit, onDelete, onReplaceAttachment, onDeleteAttachment, attachmentBusy, onSummarize, summary, summarizing }) {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [asking, setAsking] = useState(false);
  const [promptError, setPromptError] = useState('');
  const openSummary = () => {
    setSummaryOpen(true);
    if (!summary && !summarizing) onSummarize(task);
  };

  useEffect(() => {
    if (summary) setSummaryOpen(true);
  }, [summary]);

  const sendPrompt = async event => {
    event.preventDefault();
    if (!prompt.trim() || asking) return;
    setAsking(true);
    setPromptError('');
    setAnswer('');
    try {
      const result = await askTask(task, prompt);
      setAnswer(result.answer);
    } catch (error) {
      setPromptError(error.response?.data?.message || 'Unable to get an AI response. Please try again.');
    } finally {
      setAsking(false);
    }
  };

  const status = typeof task.status === 'string' && task.status ? task.status : 'To do';
  const priority = typeof task.priority === 'string' && task.priority ? task.priority : 'Medium';
  const due = task.dueDate ? new Date(task.dueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : 'No due date';
  return (
    <article className="task-card">
      <div className="task-card-top"><span className="task-dot" /></div>
      <h3>{task.title || 'Untitled task'}</h3>
      <p className="task-owner"><span>Owner</span><strong>{task.owner?.trim() || 'Unassigned'}</strong></p>
      <p className="task-description">{task.description || 'No description added.'}</p>
      <div className="task-attachments">
        <strong>Attachments ({task.attachments?.length || 0})</strong>
        {task.attachments?.length > 0
          ? task.attachments.map((item, index) => <div className="task-attachment-row" key={item._id || `${item.publicId}-${index}`}>
              <a href={getTaskAttachmentUrl(task._id, item._id)} target="_blank" rel="noreferrer" title={item.name}>📎 {item.name}</a>
              <div className="attachment-actions">
                <label className="attachment-replace" title="Replace this file">Edit<input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.jpg,.jpeg,.png,.gif,.webp" disabled={attachmentBusy} onChange={e => { const file = e.target.files?.[0]; if (file) onReplaceAttachment(task._id, item._id, file); e.target.value = ''; }} /></label>
                <button type="button" className="attachment-delete" disabled={attachmentBusy} onClick={() => onDeleteAttachment(task._id, item._id)}>Delete</button>
              </div>
            </div>)
          : <span className="no-attachments">No attachments</span>}
      </div>
      <button type="button" className="ai-summary-btn" disabled={summarizing} onClick={openSummary} aria-expanded={summaryOpen}>
        {summarizing ? 'Generating summary…' : summaryOpen ? 'AI summary' : summary ? 'Show AI summary' : 'Generate AI summary'}
      </button>
      {summaryOpen && <section className="task-ai-summary" aria-live="polite">
        <div className="task-ai-summary-heading"><strong>AI summary</strong><button type="button" className="task-ai-summary-close" aria-label="Close AI summary" onClick={() => setSummaryOpen(false)}>×</button></div>
        {summarizing ? <p className="task-ai-summary-loading">Generating a summary with AI…</p> : summary ? <p>{summary}</p> : <p>Summary is not available yet.</p>}
      </section>}
      <button type="button" className="ai-prompt-toggle" aria-expanded={promptOpen} onClick={() => setPromptOpen(open => !open)}>
        {promptOpen ? 'Close AI prompt' : 'Ask AI about this task'}
      </button>
      {promptOpen && <form className="task-ai-prompt" onSubmit={sendPrompt}>
        <label htmlFor={`task-prompt-${task._id}`}>Your prompt</label>
        <textarea id={`task-prompt-${task._id}`} rows="3" maxLength={2000} value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Ask something about this task…" />
        <button type="submit" className="ai-prompt-send" disabled={asking || !prompt.trim()}>{asking ? 'Sending…' : 'Send'}</button>
        {promptError && <p className="task-ai-prompt-error" role="alert">{promptError}</p>}
        {asking && <p className="task-ai-prompt-status" role="status">Gemini is preparing an answer…</p>}
        {answer && <div className="task-ai-answer" aria-live="polite"><strong>Gemini answer</strong><p>{answer}</p></div>}
      </form>}
      <div className="task-tags"><span className={`status-tag ${status.toLowerCase().replace(' ', '-')}`}>{status}</span><span className={`priority-tag ${priority.toLowerCase()}`}>{priority}</span></div>
      <div className="task-card-bottom"><span>Due {due}</span><div className="task-card-actions"><button type="button" className="edit-task-btn" onClick={() => onEdit(task)}>Edit</button><button type="button" className="delete-link" onClick={() => onDelete(task._id)}>Delete</button></div></div>
    </article>
  );
}
export default TaskCard;
