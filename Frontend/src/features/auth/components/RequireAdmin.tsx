import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAppSelector } from '@/shared/store/hooks';

/**
 * Route guard for admin-only areas (reference data, employee accounts,
 * settings). Staff users are redirected to the dashboard — the nav already
 * hides these links, this only covers direct URL access. Real enforcement
 * lives on the server (reference collections reject non-admin writes).
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const role = useAppSelector((s) => s.auth.user?.role);
  if (role !== 'admin') return <Navigate to="/" replace />;
  return <>{children}</>;
}
