
import { Navigate, Outlet } from 'react-router-dom';

function ProtectedRoute({ isAuthenticated }) {
  const hasSession = sessionStorage.getItem('pulseworks_authenticated') === 'true' &&
    Boolean(localStorage.getItem('pulseworks_user'));

  if (!isAuthenticated || !hasSession) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;


