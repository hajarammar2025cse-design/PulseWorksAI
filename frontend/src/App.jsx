import { useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import AppLayout from './layouts/AppLayout.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import SignUpPage from './pages/SignUpPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import UsersPage from './pages/UsersPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import WorkspacePage from './pages/WorkspacePage.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { connectSocket, disconnectSocket } from './services/socket.js';

const hasActiveSession = () => (
  sessionStorage.getItem('pulseworks_authenticated') === 'true' &&
  Boolean(localStorage.getItem('pulseworks_user'))
);
const isAdmin = () => {
  try { return JSON.parse(localStorage.getItem('pulseworks_user') || '{}').role === 'admin'; }
  catch { return false; }
};

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(hasActiveSession);
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = useMemo(() => location.pathname, [location.pathname]);

  useEffect(() => {
    const onUnauthorized = () => {
      disconnectSocket();
      localStorage.removeItem('pulseworks_token');
      localStorage.removeItem('pulseworks_user');
      sessionStorage.removeItem('pulseworks_authenticated');
      setIsAuthenticated(false);
      navigate('/login', { replace: true });
    };
    const onSignedOut = () => setIsAuthenticated(false);

    window.addEventListener('pulseworks:unauthorized', onUnauthorized);
    window.addEventListener('pulseworks:signed-out', onSignedOut);
    return () => {
      window.removeEventListener('pulseworks:unauthorized', onUnauthorized);
      window.removeEventListener('pulseworks:signed-out', onSignedOut);
    };
  }, [navigate]);

  useEffect(() => {
    if (isAuthenticated && hasActiveSession()) connectSocket();
    else disconnectSocket();
    return disconnectSocket;
  }, [isAuthenticated]);

  const completeSignIn = () => {
    setIsAuthenticated(hasActiveSession());
    navigate('/tasks', { replace: true });
  };
  const publicPage = (page) => (
    <PublicLayout>{page}</PublicLayout>
  );

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/tasks" replace /> : publicPage(<LoginPage navigate={navigate} onAuthenticated={completeSignIn} />)} />
      <Route path="/signin" element={<Navigate to="/login" replace />} />
      <Route path="/signup" element={isAuthenticated ? <Navigate to="/tasks" replace /> : publicPage(<SignUpPage navigate={navigate} />)} />
      <Route path="/register" element={<Navigate to="/signup" replace />} />
      <Route element={<ProtectedRoute isAuthenticated={isAuthenticated} />}>
        <Route element={<AppLayout navigate={navigate} currentPath={currentPath} />}>
          <Route index element={<Navigate to="/tasks" replace />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/workspace" element={<WorkspacePage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/users" element={isAdmin() ? <UsersPage /> : <Navigate to="/tasks" replace />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={isAuthenticated ? '/tasks' : '/login'} replace />} />
    </Routes>
  );
}

export default App;
