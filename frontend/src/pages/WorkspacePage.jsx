import { useEffect, useState } from 'react';
import api from '../services/api.js';
import { connectSocket } from '../services/socket.js';

function WorkspacePage() {
  const [workspaces, setWorkspaces] = useState([]);
  const [selected, setSelected] = useState('');
  const [activities, setActivities] = useState([]);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => { api.get('/workspaces').then(({ data }) => { setWorkspaces(data); if (data[0]) setSelected(data[0]._id); }).catch(() => setNotice('Unable to load workspaces.')); }, []);
  useEffect(() => {
    if (!selected) return undefined;
    let active = true;
    api.get(`/workspaces/${selected}/activity`).then(({ data }) => { if (active) { setActivities(data.activities); setMessages(data.messages); } }).catch(() => setNotice('Unable to load workspace activity.'));
    const socket = connectSocket();
    if (!socket) return () => { active = false; };
    const onHistory = data => { if (data.workspaceId === selected) { setActivities(data.activities); setMessages(data.messages); } };
    const onActivity = item => { if (String(item.workspaceId) === selected) setActivities(items => [...items, item].slice(-50)); };
    const onMessage = item => { if (String(item.workspaceId) === selected) setMessages(items => [...items, item].slice(-50)); };
    const onNotification = item => { if (String(item.workspaceId) === selected) setNotice(item.message || item.activity?.message || 'New workspace activity.'); };
    socket.on('workspace:history', onHistory); socket.on('workspace:activity', onActivity); socket.on('workspace:message', onMessage);
    socket.on('notification:new', onNotification);
    if (socket.connected) socket.emit('workspace:join', { workspaceId: selected });
    else socket.once('connect', () => socket.emit('workspace:join', { workspaceId: selected }));
    return () => { active = false; socket.emit('workspace:leave', { workspaceId: selected }); socket.off('workspace:history', onHistory); socket.off('workspace:activity', onActivity); socket.off('workspace:message', onMessage); socket.off('notification:new', onNotification); };
  }, [selected]);

  const send = event => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || !selected) return;
    const socket = connectSocket();
    socket?.emit('workspace:message', { workspaceId: selected, message }, result => {
      if (!result?.ok) setNotice(result?.message || 'Unable to send message.');
      else setDraft('');
    });
  };

  return <section className="page-content"><div className="page-heading"><div><h1>Workspace activity</h1><p>Live activity and notifications from your workspaces.</p></div></div>
    {notice && <div className="notice" role="status">{notice}</div>}
    {!workspaces.length ? <div className="empty-state">No workspaces yet. Create one to start a team activity feed.</div> : <>
      <label className="form-field">Workspace<select value={selected} onChange={event => setSelected(event.target.value)}>{workspaces.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
      <div className="stats-grid">
        <section className="stat-card"><h2>Activity feed</h2><div aria-live="polite">{activities.map((item, index) => <p key={item._id || index}><strong>{item.userId?.name || 'A teammate'}</strong> {item.message}</p>)}</div></section>
        <section className="stat-card"><h2>Workspace chat</h2><div aria-live="polite">{messages.map((item, index) => <p key={item._id || index}><strong>{item.user?.name || item.userId?.name || 'Teammate'}:</strong> {item.message}</p>)}</div><form onSubmit={send}><input value={draft} maxLength={1000} onChange={event => setDraft(event.target.value)} placeholder="Write a message" aria-label="Workspace message" /><button className="primary-btn" type="submit">Send</button></form></section>
      </div>
    </>}
  </section>;
}
export default WorkspacePage;
