function Sidebar({ navigate, currentPath = '/tasks', userRole }) {
  const links = [
    { label: 'Tasks', path: '/tasks' },
    { label: 'Workspace activity', path: '/workspace' },
    { label: 'Analytics', path: '/analytics' },
    { label: 'Settings', path: '/settings' },
    ...(userRole === 'admin' ? [{ label: 'Users', path: '/users' }] : [])
  ];

  return (
    <aside className="sidebar">
      <div className="brand">PulseWorks <span>AI</span></div>
      <div className="side-label">WORKSPACE</div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {links.map(({ label, path }) => (
          <button
            key={path}
            type="button"
            className={`nav-item${currentPath === path ? ' active' : ''}`}
            aria-current={currentPath === path ? 'page' : undefined}
            onClick={() => navigate(path)}
          >
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
}

export default Sidebar;
