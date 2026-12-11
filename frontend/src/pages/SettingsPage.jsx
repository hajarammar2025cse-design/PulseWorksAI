import { apiurl } from '../services/api.js';

function readUser() {
  try { return JSON.parse(localStorage.getItem('pulseworks_user') || '{}'); }
  catch { return {}; }
}

function SettingsPage() {
  const user = readUser();
  const apiUrl = apiurl === '/api' ? '/api (same-origin proxy)' : apiurl;

  return (
    <section className="page-content">
      <div className="page-heading"><div><h1>Settings</h1><p>Review your account and application connection.</p></div></div>
      <article className="settings-card">
        <div className="settings-section"><div><h2>Account</h2><p>Your signed-in profile details.</p></div>
          <dl className="settings-details">
            <div><dt>Name</dt><dd>{user.name || 'Not available'}</dd></div>
            <div><dt>Email</dt><dd>{user.email || 'Not available'}</dd></div>
            <div><dt>Role</dt><dd>{user.role || 'Member'}</dd></div>
          </dl>
        </div>
        <div className="settings-section"><div><h2>Application</h2><p>Frontend runtime configuration.</p></div>
          <dl className="settings-details">
            <div><dt>Environment</dt><dd>{import.meta.env.VITE_APP_ENV || import.meta.env.MODE}</dd></div>
            <div><dt>API base</dt><dd>{apiUrl}</dd></div>
            <div><dt>Session</dt><dd>JWT bearer token · expires after one day</dd></div>
          </dl>
        </div>
      </article>
    </section>
  );
}

export default SettingsPage;
