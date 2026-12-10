'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { signInWithEmailAndPassword, signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { auth, googleProvider } from '@/app/utils/init-firebase';
import { useLoading } from './LoadingContext';
import { useServerSession } from '@/app/_providers/SessionClientProvider';
import { clearAllCache } from '@/app/utils/cacheManager';

export { auth, googleProvider };
interface AuthContextType {
  currentUser: User | null;
  login: (email: string, password: string) => Promise<any>;
  loginWithGoogle: () => Promise<any>;
  logout: () => Promise<void>;
  loading: boolean;
  userType: string | null;
  userData: any;
  updateAuthState: () => void;
  setUserType: (type: string) => void;
  setUserData: (data: any) => void;
}
const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function clearUserCaches() {
  await clearAllCache();
  for (const key of Object.keys(localStorage)) {
    if (/^(nexus-|boards|tasks|rbac|user-data|team|eval|data-progression)/i.test(key)) localStorage.removeItem(key);
  }
  sessionStorage.clear();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { session, isAuthenticated, refreshSession } = useServerSession();
  const { setAuthLoading } = useLoading();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setAuthLoading(true);
    const unsubscribe = onAuthStateChanged(auth, async user => {
      try {
        if (isAuthenticated) {
          if (!user || user.email?.toLowerCase() !== session?.email?.toLowerCase()) {
            await fetch('/api/session', { method: 'DELETE' });
            window.location.replace('/login');
            return;
          }
          // Wait for trusted claims before mounting ANY Firebase data provider.
          const token = await user.getIdTokenResult(true);
          if (token.claims.nexusEnabled !== true || token.claims.nexusUserId !== session?.userId) {
            await fetch('/api/session', { method: 'DELETE' });
            await signOut(auth);
            window.location.replace('/login');
            return;
          }
        }
        if (active) setCurrentUser(user);
      } finally {
        if (active) { setLoading(false); setAuthLoading(false); }
      }
    });
    return () => { active = false; unsubscribe(); };
  }, [isAuthenticated, session?.userId, session?.email, session?.userType, setAuthLoading]);

  const establishSession = async (user: User) => {
    try {
      const response = await fetch('/api/session', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: await user.getIdToken() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to sign in.');
      await user.getIdToken(true);
      await clearUserCaches();
      window.location.assign('/home');
      return result;
    } catch (error) {
      await signOut(auth);
      throw error;
    }
  };

  const login = async (email: string, password: string) => {
    const result = await signInWithEmailAndPassword(auth, email, password);
    await establishSession(result.user);
    return result;
  };
  const loginWithGoogle = async () => {
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, googleProvider);
    await establishSession(result.user);
    return result;
  };
  const logout = async () => {
    const response = await fetch('/api/session', { method: 'DELETE' });
    if (!response.ok) throw new Error('Logout failed. Please try again.');
    const { useUserDataStore } = await import('../stores/user-data-store');
    const { useRBACStore } = await import('../stores/rbac-store');
    useUserDataStore.getState().stopPresenceTracking();
    useUserDataStore.getState().stopUserDataSubscription();
    useRBACStore.getState().resetRBAC();
    await signOut(auth);
    await clearUserCaches();
    window.location.assign('/login');
  };

  const userData = useMemo(() => session ? {
    id: session.userId, type: session.userType, email: session.email,
    name: session.name, displayName: session.name, photoURL: session.photoURL,
    profileImage: session.photoURL, access: session.access,
  } : null, [session]);

  return <AuthContext.Provider value={{
    currentUser, login, loginWithGoogle, logout, loading,
    userType: session?.userType || null, userData,
    updateAuthState: refreshSession,
    // Legacy UI callbacks request a server refresh; they cannot set authority.
    setUserType: () => { void refreshSession(); },
    setUserData: () => { void refreshSession(); },
  }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
