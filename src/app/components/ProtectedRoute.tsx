'use client';
import { useAuth } from '../context/AuthContext';
import { useRBACStore } from '../stores/rbac-store';
import type { SectionType } from '../types/rbac.types';

interface ProtectedRouteProps {
  section: SectionType;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function ProtectedRoute({ section, children, fallback }: ProtectedRouteProps) {
  const { loading, userType } = useAuth();
  const initialized = useRBACStore(state => state.initialized);
  const allowed = useRBACStore(state => state.canAccessSection(section));
  if (loading || !initialized) {
    return <div role="status" className="p-12 text-center text-sm text-zinc-400">Loading permissions…</div>;
  }
  // Never turn a slow permission load into permission granted. This gate is
  // only UX; Firebase rules and API guards remain the real security boundary.
  if (!userType || !allowed) {
    return fallback || <section className="p-12 text-center">
      <h1 className="text-2xl text-zinc-200">Access Denied</h1>
      <p className="mt-3 text-sm text-zinc-400">Your role does not allow access to this section.</p>
    </section>;
  }
  return <>{children}</>;
}
export default ProtectedRoute;
