'use client';
import { useEffect, useRef } from 'react';
import { useUserDataStore } from '../stores/user-data-store';
import { useRBACStore } from '../stores/rbac-store';
import { useServerSession } from './SessionClientProvider';
import { canonicalRole } from '../lib/auth-policy';
import type { UserType } from '../types/user.types';

export function GlobalProviders({ children }: { children: React.ReactNode }) {
  const { session, isAuthenticated, refreshSession } = useServerSession();
  const profileType = useUserDataStore(state => session?.userId ? state.userProfiles[session.userId]?.type : null);
  const refreshing = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !session?.userId) return;
    const role = canonicalRole(session.userType);
    if (!role) return; // never default missing roles to ADMIN
    // Permissions need the authoritative session, not the entire user directory.
    // Initializing synchronously avoids permission-loading deadlocks on reload.
    useRBACStore.getState().initializeRBAC(session.userId, role as UserType, [], []);
    let active = true;
    const store = useUserDataStore.getState();
    void store.ensureUserDataInitialized().then(() => {
      if (active) store.initializePresenceTracking(session.userId);
    });
    return () => {
      active = false;
      store.stopPresenceTracking();
      store.stopUserDataSubscription();
    };
  }, [isAuthenticated, session?.userId, session?.userType]);

  useEffect(() => {
    if (!session?.userId || !profileType || refreshing.current
      || canonicalRole(profileType) === canonicalRole(session.userType)) return;
    refreshing.current = true;
    // An observed change is only a refresh hint. The server rereads its own
    // invitation and never trusts the role supplied by a client event or store.
    void fetch('/api/session/update', { method: 'POST' })
      .then(() => refreshSession())
      .finally(() => { refreshing.current = false; });
  }, [profileType, session?.userId, session?.userType, refreshSession]);

  return <>{children}</>;
}
export default GlobalProviders;
