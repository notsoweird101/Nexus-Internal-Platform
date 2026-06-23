// _providers/SessionClientProvider.tsx - Complete Enhanced Version
'use client';

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { usePathname } from 'next/navigation';

interface Session {
  userId: string;
  userType: string;
  email: string;
  name: string;
  photoURL?: string;
  access?: string;
  isLoggedIn?: boolean;
  expiresAt?: number;
  [key: string]: any;
}

interface SessionContextType {
  session: Session | null;
  isAuthenticated: boolean;
  loading: boolean;
  refreshSession: () => Promise<void>;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export function useServerSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useServerSession must be used within a SessionClientProvider');
  }
  return context;
}

interface SessionClientProviderProps {
  children: React.ReactNode;
  initialSession?: Session | null;
  hasCheckedServer?: boolean;
}

export function SessionClientProvider({ 
  children, 
  initialSession,
  hasCheckedServer = false 
}: SessionClientProviderProps) {
  // ✅ Detect auth pages to minimize unnecessary operations
  const pathname = usePathname();
  const isAuthPage = pathname === '/' || pathname.startsWith('/login') || pathname.startsWith('/signup') || pathname.startsWith('/auth');
  
  const [session, setSession] = useState<Session | null>(initialSession || null);
  const [loading, setLoading] = useState(!hasCheckedServer && !isAuthPage);
  const refreshTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastRefreshRef = useRef<number>(0);
  const isRefreshingRef = useRef<boolean>(false);
  const hasAttemptedInitialFetch = useRef<boolean>(hasCheckedServer || isAuthPage);
  const loggedAuthPageInit = useRef<Set<string>>(new Set());

  // ✅ Smart logging - reduced noise for auth pages
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      if (isAuthPage) {
        // Only log once per auth page
        if (!loggedAuthPageInit.current.has(pathname)) {
          console.log(`🔍 SessionClientProvider: On auth page (${pathname}), minimal initialization`);
          loggedAuthPageInit.current.add(pathname);
        }
      } else {
        // Full logging for non-auth pages, but only once per session
        const sessionKey = `${initialSession?.userId}-${hasCheckedServer}`;
        const logKey = `sessionclient-init-${sessionKey}`;
        if (!sessionStorage.getItem(logKey)) {
          console.log('🔍 SessionClientProvider: Initialized with:', {
            hasInitialSession: !!initialSession,
            initialUserId: initialSession?.userId,
            initialUserType: initialSession?.userType,
            hasCheckedServer,
            isAuthPage,
            pathname,
            willSkipInitialFetch: hasCheckedServer && !initialSession
          });
          sessionStorage.setItem(logKey, 'logged');
        }
      }
    }
  }, [pathname, initialSession?.userId, hasCheckedServer, isAuthPage]);

  // ✅ Enhanced session refresh with comprehensive guards
  const refreshSession = async (source: string = 'manual') => {
    const now = Date.now();
    
    // ✅ GUARD 1: Skip refresh on auth pages unless explicitly requested
    if (isAuthPage && source !== 'manual-call' && source !== 'force-refresh-event') {
      if (process.env.NODE_ENV === 'development') {
        console.log(`🔍 SessionClientProvider: Skipping refresh on auth page (${pathname})`);
      }
      setLoading(false);
      return;
    }
    
    // ✅ GUARD 2: If server already checked and found no session, don't retry on initial load
    if (hasCheckedServer && !initialSession && source === 'initial-load') {
      if (process.env.NODE_ENV === 'development') {
        console.log('🔍 SessionClientProvider: Server confirmed no session, skipping initial fetch');
      }
      setLoading(false);
      hasAttemptedInitialFetch.current = true;
      return;
    }
    
    // ✅ GUARD 3: Prevent concurrent refreshes
    if (isRefreshingRef.current) {
      if (process.env.NODE_ENV === 'development') {
        console.log('🔄 SessionClientProvider: Refresh already in progress, skipping');
      }
      return;
    }

    // ✅ GUARD 4: Debounce rapid refresh calls
    if (now - lastRefreshRef.current < 1000) {
      if (process.env.NODE_ENV === 'development') {
        console.log('🔄 SessionClientProvider: Refresh debounced, too soon since last refresh');
      }
      return;
    }

    isRefreshingRef.current = true;

    try {
      if (process.env.NODE_ENV === 'development') {
        console.log(`🔄 SessionClientProvider: Refreshing session (${source})...`);
      }
      setLoading(true);
      
      const response = await fetch('/api/session', {
        method: 'GET',
        cache: 'no-cache',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });

      if (response.ok) {
        const sessionData = await response.json();
        
        if (process.env.NODE_ENV === 'development') {
          console.log('🔍 SessionClientProvider: Received session data:', {
            authenticated: sessionData.authenticated,
            hasUser: !!sessionData.user,
            userType: sessionData.user?.userType
          });
        }

        if (sessionData.authenticated && sessionData.user) {
          const newSession: Session = {
            userId: sessionData.user.userId,
            userType: sessionData.user.userType,
            email: sessionData.user.email,
            name: sessionData.user.name,
            photoURL: sessionData.user.photoURL,
            access: sessionData.user.access,
            isLoggedIn: true,
            expiresAt: sessionData.user.expiresAt,
            ...sessionData.user
          };

          // ✅ Check if session actually changed
          const sessionChanged = !session || 
            session.userType !== newSession.userType ||
            session.userId !== newSession.userId ||
            session.email !== newSession.email ||
            session.name !== newSession.name;

          if (sessionChanged) {
            console.log('✅ SessionClientProvider: Session updated:', {
              oldType: session?.userType,
              newType: newSession.userType,
              source
            });
            setSession(newSession);
          } else if (process.env.NODE_ENV === 'development') {
            console.log('ℹ️ SessionClientProvider: Session unchanged after refresh');
          }
        } else {
          if (process.env.NODE_ENV === 'development') {
            console.log('⚠️ SessionClientProvider: No authenticated session found');
          }
          if (session) {
            setSession(null);
          }
        }
      } else if (response.status === 401) {
        // ✅ GUARD: Don't retry on 401, just clear session quietly
        if (process.env.NODE_ENV === 'development') {
          console.log('⚠️ SessionClientProvider: 401 Unauthorized - clearing session');
        }
        if (session) {
          setSession(null);
        }
      } else {
        console.error('❌ SessionClientProvider: Failed to fetch session, status:', response.status);
      }

      lastRefreshRef.current = now;
    } catch (error) {
      console.error('❌ SessionClientProvider: Session refresh error:', error);
    } finally {
      setLoading(false);
      isRefreshingRef.current = false;
    }
  };

  // ✅ Initial session load - with comprehensive guards
  useEffect(() => {
    // Clear session logs when pathname changes
    if (isAuthPage) {
      // Clear previous auth page logs for new auth pages
      const authLogKeys = Array.from(loggedAuthPageInit.current).filter(p => p !== pathname);
      authLogKeys.forEach(key => loggedAuthPageInit.current.delete(key));
    }

    // Skip initialization on auth pages
    if (isAuthPage) {
      setLoading(false);
      hasAttemptedInitialFetch.current = true;
      return;
    }

    // Skip if server already checked and no need to fetch
    if (!hasCheckedServer && !hasAttemptedInitialFetch.current) {
      if (process.env.NODE_ENV === 'development') {
        console.log('🔄 SessionClientProvider: Server did not check session, fetching from client...');
      }
      hasAttemptedInitialFetch.current = true;
      refreshSession('initial-load');
    } else if (hasCheckedServer && !initialSession) {
      if (process.env.NODE_ENV === 'development') {
        console.log('✅ SessionClientProvider: Server confirmed no session, skipping client fetch');
      }
      setLoading(false);
      hasAttemptedInitialFetch.current = true;
    } else if (initialSession) {
      if (process.env.NODE_ENV === 'development') {
        console.log('✅ SessionClientProvider: Using provided initial session');
      }
      setLoading(false);
    }
  }, [pathname, hasCheckedServer, initialSession]);

  // ✅ Listen for session update events - ONLY when authenticated
  useEffect(() => {
    // Only listen to events if we have a session and not on auth pages
    if (!session?.userId || isAuthPage) {
      return;
    }

    const handleSessionUpdated = (event: Event) => {
      const customEvent = event as CustomEvent;
      console.log('🔄 SessionClientProvider: Session updated event received:', customEvent.detail);
      
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
      
      refreshTimeoutRef.current = setTimeout(() => {
        refreshSession('session-updated-event');
      }, 300);
    };

    const handleUserTypeChanged = (event: Event) => {
      const customEvent = event as CustomEvent;
      console.log('🔄 SessionClientProvider: User type changed event received:', customEvent.detail);
      
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
      
      refreshTimeoutRef.current = setTimeout(() => {
        refreshSession('user-type-changed-event');
      }, 200);
    };

    const handleForceRefresh = () => {
      console.log('🔄 SessionClientProvider: Force refresh event received');
      refreshSession('force-refresh-event');
    };

    // Add event listeners
    window.addEventListener('sessionUpdated', handleSessionUpdated);
    window.addEventListener('userTypeChanged', handleUserTypeChanged);
    window.addEventListener('forceAuthRefresh', handleForceRefresh);
    
    return () => {
      window.removeEventListener('sessionUpdated', handleSessionUpdated);
      window.removeEventListener('userTypeChanged', handleUserTypeChanged);
      window.removeEventListener('forceAuthRefresh', handleForceRefresh);
      
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, [session?.userId, isAuthPage]);

  // ✅ Cleanup sessionStorage on unmount
  useEffect(() => {
    return () => {
      // Clear session-specific logs on unmount
      if (typeof window !== 'undefined') {
        const keysToRemove: string[] = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const key = sessionStorage.key(i);
          if (key?.startsWith('sessionclient-')) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(key => sessionStorage.removeItem(key));
      }
    };
  }, []);

  const contextValue: SessionContextType = {
    session,
    isAuthenticated: !!session?.userId && !!session?.isLoggedIn,
    loading: loading && !isAuthPage, // Never loading on auth pages
    refreshSession: () => refreshSession('manual-call')
  };

  return (
    <SessionContext.Provider value={contextValue}>
      {children}
    </SessionContext.Provider>
  );
}

export default SessionClientProvider;
