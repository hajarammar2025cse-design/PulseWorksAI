import { useEffect, useMemo, useState } from 'react';
import { getTasks } from '../services/taskService.js';

function AnalyticsPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getTasks()
      .then((response) => { if (active) setTasks(response.data); })
      .catch(() => { if (active) setError('Unable to load analytics. Check the API connection and try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((task) => task.status === 'Done').length;
    return {
      total,
      done,
      completion: total ? Math.round((done / total) * 100) : 0,
      todo: tasks.filter((task) => task.status === 'To do').length,
      doing: tasks.filter((task) => task.status === 'Doing').length
    };
  }, [tasks]);

  return (
    <section className="page-content">
      <div className="page-heading"><div><h1>Analytics</h1><p>A snapshot of your task progress.</p></div></div>
      {error && <div className="notice" role="alert">{error}</div>}
      {loading ? <div className="empty-state">Loading analytics...</div> : (
        <>
          <div className="stats-grid">
            <div className="stat-card"><span>Total tasks</span><strong>{stats.total}</strong></div>
            <div className="stat-card"><span>To do</span><strong>{stats.todo}</strong></div>
            <div className="stat-card"><span>Doing</span><strong>{stats.doing}</strong></div>
            <div className="stat-card"><span>Completed</span><strong>{stats.done}</strong></div>
          </div>
          <article className="analytics-card">
            <div className="analytics-heading"><div><h2>Completion rate</h2><p>Tasks marked Done</p></div><strong>{stats.completion}%</strong></div>
            <div className="analytics-progress" role="progressbar" aria-label="Task completion rate" aria-valuemin="0" aria-valuemax="100" aria-valuenow={stats.completion}>
              <span style={{ width: `${stats.completion}%` }} />
            </div>
          </article>
        </>
      )}
    </section>
  );
}

export default AnalyticsPage;
