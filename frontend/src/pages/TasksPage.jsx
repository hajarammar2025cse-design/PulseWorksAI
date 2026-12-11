import { useEffect, useMemo, useState } from 'react';
import TaskCard from '../components/TaskCard.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { getTasks, createTask, updateTask, deleteTask, uploadTaskAttachment, replaceTaskAttachment, deleteTaskAttachment } from '../services/taskService.js';
import { summarizeTask as requestTaskSummary } from '../services/aiService.js';
import { connectTaskSocket } from '../services/socket.js';
function TasksPage() {
  const [tasks, setTasks] = useState([]); const [filter, setFilter] = useState('All'); const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false); const [editingTask, setEditingTask] = useState(null); const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false); const [notice, setNotice] = useState(''); const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [summaries, setSummaries] = useState({}); const [summarizingId, setSummarizingId] = useState(null);
  const loadTasks = async () => { try { const response = await getTasks(); setTasks(response.data); } catch { setNotice('Unable to load tasks. Check the backend and MongoDB connection.'); } finally { setLoading(false); } };
  useEffect(() => { loadTasks(); }, []);
  useEffect(() => {
    const socket = connectTaskSocket();
    if (!socket) return undefined;
    socket.on('tasks:changed', loadTasks);
    return () => { socket.off('tasks:changed', loadTasks); };
  }, []);
  const counts = useMemo(() => ({ all: tasks.length, todo: tasks.filter(t => t.status === 'To do').length, doing: tasks.filter(t => t.status === 'Doing').length, done: tasks.filter(t => t.status === 'Done').length }), [tasks]);
  const visibleTasks = tasks.filter(task => (filter === 'All' || task.status === filter) && `${task.title} ${task.description || ''}`.toLowerCase().includes(search.toLowerCase()));
  const saveTask = async data => {
    setSaving(true);
    setNotice('');
    const wasEditing = Boolean(editingTask);
    try {
      const { attachment, ...taskData } = data;
      const response = wasEditing
        ? await updateTask(editingTask._id, taskData)
        : await createTask(taskData);
      const task = wasEditing ? response.data.task : response.data;
      setSummaries(current => {
        const next = { ...current };
        delete next[task._id];
        return next;
      });

      setShowForm(false);
      setEditingTask(null);
      await loadTasks();

      if (attachment) {
        try {
          await uploadTaskAttachment(task._id, attachment);
          await loadTasks();
          setNotice(wasEditing ? 'Task updated and attachment uploaded.' : 'Task created and attachment uploaded.');
        } catch (error) {
          setNotice(`Task saved, but attachment upload failed: ${error.response?.data?.message || 'Check your Cloudinary settings, then edit the task to try attaching the file again.'}`);
        }
      } else {
        setNotice(wasEditing ? 'Task updated successfully.' : 'Task created successfully.');
      }
    } catch (error) {
      setNotice(error.response?.data?.message || 'Unable to save task.');
    } finally {
      setSaving(false);
    }
  };
  const removeTask = async id => { if (!window.confirm('Are you sure you want to delete this task?')) return; try { await deleteTask(id); setSummaries(current => { const next = { ...current }; delete next[id]; return next; }); await loadTasks(); setNotice('Task deleted successfully.'); } catch { setNotice('Unable to delete task.'); } };
  const replaceAttachment = async (taskId, attachmentId, file) => {
    if (file.size > 5 * 1024 * 1024) { setNotice('Attachment must be 5 MB or smaller.'); return; }
    setAttachmentBusy(true); setNotice('');
    try { await replaceTaskAttachment(taskId, attachmentId, file); await loadTasks(); setNotice('Attachment replaced successfully.'); }
    catch (error) { setNotice(error.response?.data?.message || 'Unable to replace attachment.'); }
    finally { setAttachmentBusy(false); }
  };
  const removeAttachment = async (taskId, attachmentId) => {
    if (!window.confirm('Delete this attachment?')) return;
    setAttachmentBusy(true); setNotice('');
    try { await deleteTaskAttachment(taskId, attachmentId); await loadTasks(); setNotice('Attachment deleted successfully.'); }
    catch (error) { setNotice(error.response?.data?.message || 'Unable to delete attachment.'); }
    finally { setAttachmentBusy(false); }
  };
  const summarize = async task => {
    setSummarizingId(task._id); setNotice('');
    try {
      const result = await requestTaskSummary(task);
      setSummaries(current => ({ ...current, [task._id]: result.summary }));
    } catch (error) {
      setNotice(error.response?.data?.message || 'Unable to summarize this task.');
    } finally { setSummarizingId(null); }
  };
  return <><section className="page-content"><div className="page-heading"><div><h1>Tasks</h1><p>Plan, organise and track your work.</p></div><button className="primary-btn" onClick={() => { setEditingTask(null); setShowForm(true); }}>＋ New Task</button></div>
    <div className="stats-grid"><div className="stat-card"><span>Total tasks</span><strong>{counts.all}</strong></div><div className="stat-card"><span>To do</span><strong>{counts.todo}</strong></div><div className="stat-card"><span>Doing</span><strong>{counts.doing}</strong></div><div className="stat-card"><span>Done</span><strong>{counts.done}</strong></div></div>
    {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
    <div className="task-toolbar"><div className="filter-tabs">{['All', 'To do', 'Doing', 'Done'].map(item => <button key={item} className={filter === item ? 'filter-tab selected' : 'filter-tab'} onClick={() => setFilter(item)}>{item}<span>{item === 'All' ? counts.all : item === 'To do' ? counts.todo : item === 'Doing' ? counts.doing : counts.done}</span></button>)}</div><input className="search-input" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks..." /></div>
    {loading ? <div className="empty-state">Loading tasks...</div> : visibleTasks.length ? <div className="task-grid">{visibleTasks.map(task => <TaskCard key={task._id} task={task} onEdit={task => { setEditingTask(task); setShowForm(true); }} onDelete={removeTask} onReplaceAttachment={replaceAttachment} onDeleteAttachment={removeAttachment} attachmentBusy={attachmentBusy} onSummarize={summarize} summary={summaries[task._id]} summarizing={summarizingId === task._id} />)}</div> : <div className="empty-state"><h3>{search || filter !== 'All' ? 'No matching tasks' : 'No tasks yet'}</h3><p>{search || filter !== 'All' ? 'Try changing your search or filter.' : 'Create your first task to get started.'}</p></div>}
  </section>{showForm && <TaskForm task={editingTask} onSave={saveTask} onCancel={() => setShowForm(false)} saving={saving} />}</>;
}

export default TasksPage;
