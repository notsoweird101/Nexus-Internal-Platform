'use client';

import { useEffect, useState, memo, useRef, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSectionAccess, useCurrentUserType } from '../hooks/usePermissions';
import { useRBACStore } from '../stores/rbac-store';
import { SectionType } from '../types/rbac.types';

interface ProtectedRouteProps {
  section: SectionType;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

// ✅ MEMOIZED to prevent unnecessary re-renders
export const ProtectedRoute = memo(({ section, children, fallback }: ProtectedRouteProps) => {
  const { userType: authUserType, loading: authLoading } = useAuth();

  const sectionAccess = useSectionAccess();
  const userType = useCurrentUserType();
  const isRBACInitialized = useRBACStore(state => state.initialized);

  const [initTimeout, setInitTimeout] = useState(false);
  const lastLogRef = useRef<string>('');

  // Derived (non-hook) value — must be before useMemo that uses it
  const finalUserType = userType || authUserType;

  // All useMemo/useEffect hooks BEFORE any early returns (Rules of Hooks)
  const canAccess = useMemo(() => {
    switch (section) {
      case 'users':           return sectionAccess.users;
      case 'reports':         return sectionAccess.reports;
      case 'team-allocation': return sectionAccess.teamAllocation;
      case 'analytics':       return sectionAccess.analytics;
      case 'forums':          return sectionAccess.forums;
      case 'training':        return sectionAccess.training;
      case 'home':            return sectionAccess.home;
      case 'Data Progression':return sectionAccess.DataProgression;
      case 'attendance':      return sectionAccess.attendance;
      case 'teams':           return sectionAccess.teams;
      default:                return false;
    }
  }, [sectionAccess, section]);

  const hasAccess = useMemo(() => {
    if (isRBACInitialized) return canAccess;

    if (initTimeout && !isRBACInitialized) {
      const up = finalUserType?.toUpperCase();
      switch (section) {
        case 'users':
        case 'Data Progression':
        case 'analytics':
          return up === 'ADMIN' || up === 'GENERAL AGENTS';
        case 'reports':
          return up === 'ADMIN' || up === 'GENERAL AGENTS' || !!up?.includes('TL');
        case 'attendance':
        default:
          return true;
      }
    }

    return true;
  }, [isRBACInitialized, canAccess, initTimeout, finalUserType, section]);

  useEffect(() => {
    const timer = setTimeout(() => setInitTimeout(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const currentState = `${section}-${finalUserType}-${authLoading}-${isRBACInitialized}-${canAccess}-${initTimeout}`;
    if (lastLogRef.current !== currentState && process.env.NODE_ENV === 'development') {
      console.log('🔍 ProtectedRoute state:', { section, userType: finalUserType, authLoading, isRBACInitialized, canAccess, initTimeout, sectionAccess });
      lastLogRef.current = currentState;
    }
  }, [section, finalUserType, authLoading, isRBACInitialized, canAccess, initTimeout, sectionAccess]);

  // ── Early returns (all hooks are above this line) ──────────────────────────

  if (authLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
          <p className="text-zinc-400 text-sm">Verifying authentication...</p>
        </div>
      </div>
    );
  }

  if (!finalUserType) return null;

  if (!isRBACInitialized && !initTimeout) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-zinc-600" />
          <p className="text-zinc-400 text-sm">Loading permissions...</p>
        </div>
      </div>
    );
  }


  if (!hasAccess) {
    return fallback || (
      <div className="flex items-center justify-center h-64">
        <div className="text-center max-w-md">
          <div className="mx-auto w-16 h-16 mb-4 text-red-400">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-full h-full">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.232 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-zinc-300 mb-2">Access Denied</h1>
          <p className="text-zinc-400 mb-4">
            You don't have permission to access the <span className="font-medium capitalize">{section.replace('-', ' ')}</span> section.
          </p>
          {process.env.NODE_ENV === 'development' && (
            <div className="mt-4 text-xs text-zinc-500 bg-zinc-800/50 rounded-lg p-3">
              <p>Debug Info:</p>
              <p>User Type: {finalUserType}</p>
              <p>RBAC Initialized: {isRBACInitialized ? 'Yes' : 'No'}</p>
              <p>Section Access: {JSON.stringify(sectionAccess)}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}, (prevProps, nextProps) => {
  // ✅ CUSTOM COMPARISON: Only re-render if section or children actually changed
  return prevProps.section === nextProps.section && 
         prevProps.children === nextProps.children &&
         prevProps.fallback === nextProps.fallback;
});

ProtectedRoute.displayName = 'ProtectedRoute';

export { ProtectedRoute as default };
