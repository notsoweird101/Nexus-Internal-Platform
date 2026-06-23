// /boards/_hooks/useRealTimeSync.ts
/**
 * PURPOSE: Real-time Firebase sync with TanStack Query + Zustand integration
 * FEATURES: Efficient subscriptions, automatic cache updates, error handling
 */

import { useCallback, useRef, useState } from 'react';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  Unsubscribe 
} from 'firebase/firestore';
import { db } from '../../utils/init-firebase';
import { useBoardsStore } from '../_stores/boards-store';
import { enhancedBoardService } from '../_services/boardService';
import { queryClient } from '../_utils/query-client';
import { queryKeys } from '../_utils/cache-keys';
import { setCache } from '../../utils/cacheManager';
import { Board } from '../_types/board.types';

interface SyncState {
  isActive: boolean;
  lastSync: Date | null;
  error: string | null;
  retryCount: number;
}

export function useRealTimeSync() {
  const [syncState, setSyncState] = useState<SyncState>({
    isActive: false,
    lastSync: null,
    error: null,
    retryCount: 0,
  });

  const subscriptionsRef = useRef<{
    boards?: Unsubscribe;
  }>({});

  const retryTimeoutRef = useRef<NodeJS.Timeout>();

  // Store actions with safe fallbacks
  const setBoardsInStore = useBoardsStore((state) => state.setBoards);
  const setError = useBoardsStore((state) => state.setError);
  const updateLastSyncTime = useBoardsStore((state) => 
    state.updateLastFetch || (() => {})
  );

  // Setup boards subscription with retry logic
  const setupBoardsSubscription = useCallback((userId: string) => {
    console.log('🔔 Setting up boards real-time subscription for:', userId);

    try {
      // Cleanup existing subscription
      if (subscriptionsRef.current.boards) {
        subscriptionsRef.current.boards();
        subscriptionsRef.current.boards = undefined;
      }

      // Create boards query
      const boardsQuery = query(
        collection(db, 'boards'),
        where('members', 'array-contains', userId),
        orderBy('createdAt', 'desc')
      );

      // Setup snapshot listener
      const unsubscribe = onSnapshot(
        boardsQuery,
        {
          includeMetadataChanges: false, // Only get actual data changes
        },
        (snapshot) => {
          try {
            console.log('📡 Boards snapshot received:', snapshot.size, 'documents');

            // Convert Firestore documents to Board objects
            const boards = snapshot.docs.map(doc => {
              const data = doc.data();
              return enhancedBoardService.convertTimestamps({
                id: doc.id,
                ...data
              });
            }) as Board[];

            // Filter out archived boards
            const activeBoards = boards.filter(board => !board.archivedAt);

            // Update store
            setBoardsInStore(activeBoards);

            // Update TanStack Query cache
            const queryKey = queryKeys.boards.all(userId);
            queryClient.setQueryData(queryKey, activeBoards);

            // Update IndexedDB cache
            const cacheKey = queryKeys.boards.cachePath(userId);
            setCache(cacheKey, activeBoards);

            // Update sync state
            setSyncState(prev => ({
              ...prev,
              isActive: true,
              lastSync: new Date(),
              error: null,
              retryCount: 0,
            }));

            updateLastSyncTime();
            setError(null);

            console.log('✅ Boards sync successful:', activeBoards.length, 'active boards');
          } catch (error) {
            console.error('❌ Error processing boards snapshot:', error);
            handleSyncError(error as Error, userId);
          }
        },
        (error) => {
          console.error('❌ Boards subscription error:', error);
          handleSyncError(error, userId);
        }
      );

      subscriptionsRef.current.boards = unsubscribe;

      console.log('✅ Boards subscription active');
      return unsubscribe;

    } catch (error) {
      console.error('❌ Failed to setup boards subscription:', error);
      handleSyncError(error as Error, userId);
      return undefined;
    }
  }, [setBoardsInStore, setError, updateLastSyncTime]);

  // Handle sync errors with exponential backoff
  const handleSyncError = useCallback((error: Error, userId: string) => {
    setSyncState(prev => {
      const newRetryCount = prev.retryCount + 1;
      const maxRetries = 5;

      if (newRetryCount <= maxRetries) {
        // Exponential backoff: 2^retryCount seconds (max 30 seconds)
        const retryDelay = Math.min(1000 * Math.pow(2, newRetryCount), 30000);
        
        console.log(`⚠️ Sync error, retrying in ${retryDelay/1000}s (attempt ${newRetryCount}/${maxRetries}):`, error.message);

        // Clear existing retry timeout
        if (retryTimeoutRef.current) {
          clearTimeout(retryTimeoutRef.current);
        }

        // Schedule retry
        retryTimeoutRef.current = setTimeout(() => {
          console.log(`🔄 Retrying sync (attempt ${newRetryCount}/${maxRetries})`);
          setupBoardsSubscription(userId);
        }, retryDelay);

        return {
          ...prev,
          error: error.message,
          retryCount: newRetryCount,
          isActive: false,
        };
      } else {
        // Max retries exceeded
        console.error('❌ Max sync retries exceeded:', error.message);
        setError(`Connection lost: ${error.message}`);
        
        return {
          ...prev,
          error: error.message,
          retryCount: newRetryCount,
          isActive: false,
        };
      }
    });
  }, [setupBoardsSubscription, setError]);

  // Start real-time sync
  const startSync = useCallback((userId: string) => {
    console.log('🚀 Starting real-time sync for user:', userId);

    // Reset state
    setSyncState({
      isActive: false,
      lastSync: null,
      error: null,
      retryCount: 0,
    });

    // Clear any existing retry timeout
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }

    // Setup subscriptions
    setupBoardsSubscription(userId);

  }, [setupBoardsSubscription]);

  // Stop real-time sync
  const stopSync = useCallback(() => {
    console.log('🛑 Stopping real-time sync');

    // Clear retry timeout
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = undefined;
    }

    // Cleanup subscriptions
    Object.values(subscriptionsRef.current).forEach(unsubscribe => {
      if (unsubscribe) {
        unsubscribe();
      }
    });

    subscriptionsRef.current = {};

    // Reset state
    setSyncState({
      isActive: false,
      lastSync: null,
      error: null,
      retryCount: 0,
    });

    console.log('✅ Real-time sync stopped');
  }, []);

  // Force refresh sync
  const refreshSync = useCallback((userId: string) => {
    console.log('🔄 Refreshing real-time sync');
    stopSync();
    setTimeout(() => startSync(userId), 1000);
  }, [startSync, stopSync]);

  // Check connection status
  const checkConnection = useCallback(() => {
    const isOnline = navigator.onLine;
    const hasActiveSubscription = Object.keys(subscriptionsRef.current).length > 0;
    const isRecent = syncState.lastSync ? 
      Date.now() - syncState.lastSync.getTime() < 60000 : false; // Within last minute

    return {
      isOnline,
      hasActiveSubscription,
      isRecent,
      isHealthy: isOnline && hasActiveSubscription && isRecent && !syncState.error,
    };
  }, [syncState]);

  // Get sync statistics
  const getSyncStats = useCallback(() => {
    const connection = checkConnection();
    
    return {
      ...syncState,
      connection,
      uptime: syncState.lastSync ? Date.now() - syncState.lastSync.getTime() : 0,
      subscriptionCount: Object.keys(subscriptionsRef.current).length,
    };
  }, [syncState, checkConnection]);

  return {
    // State
    isActive: syncState.isActive,
    lastSync: syncState.lastSync,
    error: syncState.error,
    retryCount: syncState.retryCount,

    // Actions
    startSync,
    stopSync,
    refreshSync,

    // Utilities
    checkConnection,
    getSyncStats,
  };
}

// Hook for monitoring real-time sync health
export function useSyncHealth() {
  const { getSyncStats, checkConnection } = useRealTimeSync();
  const [health, setHealth] = useState({
    status: 'unknown' as 'healthy' | 'degraded' | 'down' | 'unknown',
    lastCheck: null as Date | null,
  });

  const checkHealth = useCallback(() => {
    const stats = getSyncStats();
    const connection = checkConnection();
    
    let status: 'healthy' | 'degraded' | 'down' = 'down';
    
    if (connection.isHealthy) {
      status = 'healthy';
    } else if (connection.isOnline && connection.hasActiveSubscription) {
      status = 'degraded';
    }

    setHealth({
      status,
      lastCheck: new Date(),
    });

    return { status, stats, connection };
  }, [getSyncStats, checkConnection]);

  return {
    health,
    checkHealth,
  };
}

export default useRealTimeSync;