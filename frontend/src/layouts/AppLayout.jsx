
import Sidebar from '../components/Sidebar.jsx';
import SystemBanner from '../components/SystemBanner.jsx';
import { Outlet } from 'react-router-dom';
import { signOut } from '../services/authService.js';

function AppLayout({ children, navigate, currentPath }) {
  const user = (() => {
    try { return JSON.parse(localStorage.getItem('pulseworks_user') || '{}'); }
    catch { return {}; }
  })();

  const handleLogout = async () => {
    await signOut();
    window.dispatchEvent(new Event('pulseworks:signed-out'));
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <SystemBanner />
      <div className="app-body">

        <Sidebar navigate={navigate} currentPath={currentPath} userRole={user.role} />

        <main className="main-content">

          <header className="topbar">
            <div className="topbar-title">
              {{ '/users': 'User management', '/analytics': 'Analytics', '/settings': 'Settings' }[currentPath] || 'Tasks workspace'}
            </div>
            <div className="topbar-account">
              {user.name && <span className="topbar-user">{user.name}</span>}
              <button className="primary-btn" onClick={handleLogout}>Logout</button>
            </div>
          </header>

          {children || <Outlet />}

        </main>
      </div>
    </div>
  );
}

export default AppLayout;
