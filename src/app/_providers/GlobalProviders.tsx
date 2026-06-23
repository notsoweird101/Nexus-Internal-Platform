// _providers/GlobalProviders.tsx - Clean Production Version
'use client';

import { useEffect, useRef } from 'react';
import { useUserDataStore } from '../stores/user-data-store';
import { useRBACStore } from '../stores/rbac-store';
import { useServerSession } from '@/app/_providers/SessionClientProvider';

interface GlobalProvidersProps {
  children: React.ReactNode;
}

// ✅ Session update helper function
const updateUserSession = async (userId: string, updates: { userType: string }) => {
  try {
    const response = await fetch('/api/session/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, updates }),
    });

    if (response.ok) {
      // ✅ Update RBAC immediately after session update
      const { useRBACStore } = await import('../stores/rbac-store');
      const rbacStore = useRBACStore.getState();
      rbacStore.updateUserPermissions(updates.userType as any, [], []);
      
      // ✅ Dispatch events for real-time updates
      window.dispatchEvent(new CustomEvent('userTypeChanged', {
        detail: { 
          userId, 
          oldType: 'previous', 
          newType: updates.userType,
          timestamp: Date.now()
        }
      }));

      window.dispatchEvent(new CustomEvent('sessionUpdated', {
        detail: { 
          userId, 
          updates, 
          timestamp: Date.now() 
        }
      }));

      return true;
    }
    return false;
  } catch (error) {
    console.error('GlobalProviders: Session update error:', error);
    return false;
  }
};

export function GlobalProviders({ children }: GlobalProvidersProps) {
  // ✅ ALL HOOKS CALLED AT TOP LEVEL
  const { session, isAuthenticated } = useServerSession();
  const loading = useUserDataStore(state => state.loading);
  const ensureUserDataInitialized = useUserDataStore(state => state.ensureUserDataInitialized);
  const initializePresenceTracking = useUserDataStore(state => state.initializePresenceTracking);
  const userProfiles = useUserDataStore(state => state.userProfiles);
  const initialized = useUserDataStore(state => state.initialized);
  const initializeRBAC = useRBACStore(state => state.initializeRBAC);
  
  // ✅ Initialization tracking
  const initRef = useRef({ 
    initialized: false,
    lastUserId: null as string | null,
    lastUserType: null as string | null
  });

  // ✅ System initialization
  useEffect(() => {
    if (!isAuthenticated || !session?.userId) {
      initRef.current = { 
        initialized: false, 
        lastUserId: null, 
        lastUserType: null 
      };
      return;
    }

    // Skip if already initialized for this user
    if (initRef.current.initialized && initRef.current.lastUserId === session.userId) {
      return;
    }

    const initializeSystems = async () => {
      try {
        // ✅ Initialize user data store
        await ensureUserDataInitialized();

        // ✅ Initialize RBAC with session data
        console.log('🔐 GlobalProviders: Initializing RBAC with:', {
          userId: session.userId,
          userType: session.userType,
          isAuthenticated,
          sessionData: session
        });

        // ✅ SIMPLIFIED: Rely on server session with minimal fallback
        let effectiveUserType = session.userType;

        // Only fallback if server session is completely invalid
        if (!effectiveUserType || effectiveUserType === 'undefined' || effectiveUserType === 'null' || effectiveUserType === '') {
          // Fallback to General Agents (admin level) - server should have this data
          effectiveUserType = 'General Agents';
          console.warn('🔐 GlobalProviders: Server session userType missing, using fallback:', effectiveUserType);
        } else {
          console.log('🔐 GlobalProviders: Using server session userType:', effectiveUserType);
        }

        // ✅ NORMALIZE: Ensure consistent formatting
        const normalizeUserType = (type: string): string => {
          const typeStr = String(type).trim();
          const typeMap: Record<string, string> = {
            'admin': 'General Agents',
            'Admin': 'General Agents',
            'ADMIN': 'General Agents',
            'general agents': 'General Agents',
            'General Agents': 'General Agents',
            'GENERAL AGENTS': 'General Agents',
            'General agents': 'General Agents',
            'generalagents': 'General Agents',
            'domain expert tl': 'Domain Expert TL',
            'Domain Expert TL': 'Domain Expert TL',
            'DOMAIN EXPERT TL': 'Domain Expert TL',
            'in-house team tl': 'In-House Team TL',
            'In-House Team TL': 'In-House Team TL',
            'IN-HOUSE TEAM TL': 'In-House Team TL',
            'agent trainer tl': 'Agent Trainer TL',
            'Agent Trainer TL': 'Agent Trainer TL',
            'AGENT TRAINER TL': 'Agent Trainer TL',
          };
          return typeMap[typeStr] || typeStr;
        };

        effectiveUserType = normalizeUserType(effectiveUserType);

        initializeRBAC(session.userId, effectiveUserType as any, [], []);

        // ✅ Initialize presence tracking
        initializePresenceTracking(session.userId);
        
        // ✅ Track initialization
        initRef.current = {
          initialized: true,
          lastUserId: session.userId,
          lastUserType: session.userType
        };
      } catch (error) {
        console.error('GlobalProviders: Initialization error:', error);
      }
    };

    initializeSystems();
  }, [isAuthenticated, session?.userId, ensureUserDataInitialized, initializeRBAC, initializePresenceTracking]);

  // ✅ User type change detection
  useEffect(() => {
    if (!isAuthenticated || !session?.userId || !initialized || loading) {
      return;
    }

    const currentUserData = userProfiles[session.userId];
    if (!currentUserData) {
      return;
    }

    const sessionUserType = session.userType;
    const storeUserType = currentUserData.type;

    // ✅ Normalize for comparison
    const normalizeType = (type: string) => String(type || '').trim();
    const normalizedSessionType = normalizeType(sessionUserType);
    const normalizedStoreType = normalizeType(storeUserType);

    // ✅ Detect mismatch between store and session
    if (normalizedStoreType && normalizedSessionType !== normalizedStoreType) {
      // ✅ Update session to match store data (store is source of truth)
      updateUserSession(session.userId, { userType: normalizedStoreType });
    }
  }, [
    userProfiles, 
    session?.userId, 
    session?.userType, 
    isAuthenticated, 
    initialized, 
    loading
  ]);

  // ✅ Conditional rendering - no authentication required
  if (!isAuthenticated || !session?.userId) {
    return <>{children}</>;
  }

  return <>{children}</>;
}

export default GlobalProviders;
