import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/shared/store/hooks';
import { LoadingScreen } from '@/shared/components/ui';

/**
 * Route guard for the platform Super Admin panel. Only `superadmin` sessions
 * pass; signed-in company users bounce to their dashboard, anonymous visitors
 * to the login screen. Real enforcement lives on the server
 * (requireSuperadmin on every /api/superadmin route).
 */
export function RequireSuperadmin({ children }: { children: ReactNode }) {
  const status = useAppSelector((s) => s.auth.status);
  const role = useAppSelector((s) => s.auth.user?.role);
  const location = useLocation();

  if (status === 'checking') {
    return <LoadingScreen />;
  }
  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (role !== 'superadmin') return <Navigate to="/" replace />;
  return <>{children}</>;
}
