import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/shared/store/hooks';
import { LoadingScreen } from '@/shared/components/ui';

/**
 * Blocks every app route until the persisted session has been restored at
 * boot, then requires a signed-in user. Signed-in users are redirected to the
 * login screen via the LoginScreen component when signed out. Platform
 * superadmins never see the tenant app — they are routed to their panel.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const status = useAppSelector((s) => s.auth.status);
  const role = useAppSelector((s) => s.auth.user?.role);
  const location = useLocation();

  if (status === 'checking') {
    return <LoadingScreen />;
  }
  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (role === 'superadmin') {
    return <Navigate to="/superadmin" replace />;
  }
  return <>{children}</>;
}
