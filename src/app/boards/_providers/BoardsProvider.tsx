// /boards/_providers/BoardsProvider.tsx
'use client';

import React, { ReactNode, useEffect, useRef, useCallback } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { queryClient, cacheWarming, setupPersistence } from '../_utils/query-client';
import { useBoardsStore } from '../_stores/boards-store';

import { useRealTimeSync } from '../_hooks/useRealTimeSync';
import { useCurrentUserId } from '@/app/hooks/usePermissions';
import { useGlobalUserData } from '@/app/hooks/useGlobalUserData';

// ========================================================================
// CORE QUERY PROVIDER
// ========================================================================

function QueryProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    setupPersistence();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}

// ========================================================================
// CACHE WARMER COMPONENT - FIXED CACHING ISSUES
// ========================================================================

function CacheWarmer({ children }: { children: ReactNode }) {
      const userId = useCurrentUserId();
      const { loading: userDataLoading } = useGlobalUserData();

  
  // FIXED: Use stable selectors to prevent infinite loops
  const hasPerformanceMetrics = useBoardsStore(
    useCallback((state) => typeof state.getPerformanceMetrics === 'function', [])
  );
  
  // FIXED: Memoize tracking functions to prevent re-creation on every render
  const trackCacheHit = useCallback(() => {
    if (hasPerformanceMetrics) {
      console.log('Cache hit tracked');
    }
  }, [hasPerformanceMetrics]);
  
  const trackNetworkRequest = useCallback(() => {
    if (hasPerformanceMetrics) {
      console.log('Network request tracked');
    }
  }, [hasPerformanceMetrics]);
  
  // FIXED: Only warm cache once per user session
  const cacheWarmedRef = useRef(false);
  
  useEffect(() => {
    if (!userDataLoading && userId && !cacheWarmedRef.current) {
      cacheWarmedRef.current = true;
      
      // Warm caches with performance tracking
      Promise.allSettled([
        cacheWarming.warmUserBoards(userId).then(wasHit => {
          if (wasHit) {
            trackCacheHit();
          } else {
            trackNetworkRequest();
          }
        }),
        cacheWarming.warmEvalData().then(wasHit => {
          if (wasHit) {
            trackCacheHit();
          } else {
            trackNetworkRequest();
          }
        }),
      ]);
    }
    
    // Reset cache warmed flag when user changes
    if (!userId) {
      cacheWarmedRef.current = false;
    }
  }, [userId, userDataLoading, trackCacheHit, trackNetworkRequest]);

  return <>{children}</>;
}

// ========================================================================
// REAL-TIME SYNC COMPONENT - FIXED REFERENCE ISSUES
// ========================================================================

function BoardsRealTimeSync({ children }: { children: ReactNode }) {
      const userId = useCurrentUserId();
      const { loading: userDataLoading } = useGlobalUserData();
  const { startSync, stopSync, isActive } = useRealTimeSync();
  
  // FIXED: Use stable selectors with proper memoization
  const setSubscriptionActive = useBoardsStore(
    useCallback((state) => state.setSubscriptionActive || (() => {}), [])
  );
  
  const updateLastSyncTime = useBoardsStore(
    useCallback((state) => state.updateLastFetch || (() => {}), [])
  );
  
  const syncStartedRef = useRef(false);
  
  useEffect(() => {
    if (!userDataLoading && userId && !syncStartedRef.current) {
      startSync(userId);
      syncStartedRef.current = true;
      updateLastSyncTime();
    }
    
    return () => {
      if (syncStartedRef.current) {
        stopSync();
        syncStartedRef.current = false;
      }
    };
  }, [userId, userDataLoading, startSync, stopSync, updateLastSyncTime]);

  // FIXED: Separate effect for subscription status to prevent loops
  useEffect(() => {
    setSubscriptionActive(isActive);
    if (isActive) {
      updateLastSyncTime();
    }
  }, [isActive, setSubscriptionActive, updateLastSyncTime]);

  return <>{children}</>;
}

// ========================================================================
// ERROR BOUNDARY - ENHANCED ERROR HANDLING
// ========================================================================

class QueryErrorBoundary extends React.Component<
  { children: ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Query Error:', error, errorInfo);
    
    // FIXED: Safe error state update
    try {
      const store = useBoardsStore.getState();
      if (store.setError) {
        store.setError(error.message);
      }
    } catch (e) {
      console.warn('Could not update store error state:', e);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-zinc-900">
          <div className="max-w-md mx-auto text-center p-6">
            <div className="w-16 h-16 mx-auto bg-red-100/10 rounded-full flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-zinc-100 mb-2">Something went wrong</h3>
            <p className="text-zinc-400 mb-4">
              {this.state.error?.message || 'An unexpected error occurred'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              Refresh Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// ========================================================================
// MAIN BOARDS PROVIDER - OPTIMIZED COMPOSITION
// ========================================================================

export function BoardsProvider({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <QueryErrorBoundary>
        <CacheWarmer>
          <BoardsRealTimeSync>
            {children}
          </BoardsRealTimeSync>
        </CacheWarmer>
      </QueryErrorBoundary>
    </QueryProvider>
  );
}

export default BoardsProvider;
