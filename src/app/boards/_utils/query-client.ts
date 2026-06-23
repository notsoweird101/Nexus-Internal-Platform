// /boards/_utils/query-client.ts
/**
 * PURPOSE: TanStack Query client configuration optimized for performance
 * STRATEGY: IndexedDB primary cache + background refresh + real-time updates
 */

import { QueryClient, DefaultOptions } from '@tanstack/react-query';
import { getCache, setCache, invalidateCache } from '../../utils/cacheManager';
import { queryKeys } from './cache-keys';

/**
 * External timing tracker to avoid modifying readonly meta property
 */
const queryTimings = new Map<string, number>();

/**
 * Performance-optimized defaults for TanStack Query
 */
const queryDefaults: DefaultOptions = {
  queries: {
    // ===================================================================
    // CACHE STRATEGY: IndexedDB first, then background refresh
    // ===================================================================
    
    staleTime: 30 * 1000,          // 30 seconds - data considered fresh
    gcTime: 20 * 60 * 1000,        // 20 minutes - keep in memory (increased from 5min)
    
    // ===================================================================
    // PERFORMANCE: Reduce unnecessary network requests
    // ===================================================================
    
    refetchOnWindowFocus: false,    // Don't refetch on window focus (too aggressive)
    refetchOnReconnect: true,       // Do refetch on network reconnect
    refetchOnMount: false,          // Don't refetch on mount if we have cache
    
    // ===================================================================
    // ERROR HANDLING: Balanced retry strategy
    // ===================================================================
    
    retry: (failureCount, error: any) => {
      // Don't retry on auth errors
      if (error?.code === 'permission-denied') return false;
      
      // Retry up to 2 times for network errors
      return failureCount < 2;
    },
    
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // Exponential backoff
    
    // ===================================================================
    // CACHE INTEGRATION: Use IndexedDB as primary cache
    // ===================================================================
    
    // Custom initialData function to load from IndexedDB
    meta: {
      // Mark queries that should persist to IndexedDB
      persist: true,
    },
  },

  mutations: {
    // ===================================================================
    // OPTIMISTIC UPDATES: Fast UI updates
    // ===================================================================
    
    retry: 1, // Only retry mutations once
    retryDelay: 2000, // Wait 2 seconds before retry
    
    // Global mutation error handling
    onError: (error: any, variables: any, context: any) => {
      console.error('❌ Mutation failed:', error, { variables, context });
      
      // TODO: Show user-friendly error notification
      // You can integrate with your notification system here
    },
  },
};

/**
 * Custom query functions that integrate with IndexedDB
 */
// /boards/_utils/query-client.ts
// Update your createCachedQueryFn to ensure proper typing:

export const createCachedQueryFn = <TData extends any[]>(
    originalQueryFn: () => Promise<TData>,
    cacheKey: string,
    cacheDuration?: number
  ): (() => Promise<TData>) => {
    return async (): Promise<TData> => {
      try {
        // 1. Try IndexedDB first (instant load)
        const cachedData = await getCache(cacheKey);
        
        if (cachedData) {
          console.log(`📦 Cache hit for ${cacheKey}`);
          
          // Return cached data immediately, but trigger background refresh
          setTimeout(async () => {
            try {
              const freshData = await originalQueryFn();
              await setCache(cacheKey, freshData);
              console.log(`🔄 Background refresh completed for ${cacheKey}`);
            } catch (error) {
              console.warn(`⚠️ Background refresh failed for ${cacheKey}:`, error);
            }
          }, 100); // Small delay to not block UI
          
          return cachedData as TData;
        }
        
        // 2. No cache - fetch fresh data
        console.log(`🌐 Cache miss, fetching fresh data for ${cacheKey}`);
        const freshData = await originalQueryFn();
        
        // 3. Cache the fresh data
        await setCache(cacheKey, freshData);
        
        return freshData;
        
      } catch (error) {
        console.error(`❌ Query failed for ${cacheKey}:`, error);
        
        // 4. On error, try to return stale cache as fallback
        const staleData = await getCache(cacheKey);
        if (staleData) {
          console.log(`📦 Returning stale cache for ${cacheKey} due to error`);
          return staleData as TData;
        }
        
        throw error;
      }
    };
  };
  
/**
 * Create the optimized query client
 */
export const createQueryClient = () => {
  const queryClient = new QueryClient({
    defaultOptions: queryDefaults,
  });

  // ===================================================================
  // PERFORMANCE MONITORING: Track slow queries using external Map
  // ===================================================================
  
  queryClient.getQueryCache().subscribe((event) => {
    if (event?.type === 'observerResultsUpdated') {
      const query = event.query;
      const queryKey = JSON.stringify(query.queryKey);
      
      if (query.state.fetchStatus === 'fetching') {
        // Store start time in external Map instead of modifying readonly meta
        queryTimings.set(queryKey, Date.now());
      }
      
      if (query.state.fetchStatus === 'idle' && queryTimings.has(queryKey)) {
        const startTime = queryTimings.get(queryKey)!;
        const duration = Date.now() - startTime;
        
        // Clean up timing data
        queryTimings.delete(queryKey);
        
        // Log slow queries for optimization
        if (duration > 2000) {
          console.warn(`🐌 Slow query detected (${duration}ms):`, query.queryKey);
        } else if (duration > 500) {
          console.log(`⚡ Query completed (${duration}ms):`, query.queryKey);
        }
      }
    }
  });

  // ===================================================================
  // CUSTOM CACHE INVALIDATION: Integrate with IndexedDB
  // ===================================================================
  
  const originalInvalidateQueries = queryClient.invalidateQueries.bind(queryClient);
  
  queryClient.invalidateQueries = async (filters?: any, options?: any) => {
    // Also invalidate IndexedDB cache for matching patterns
    if (filters?.queryKey) {
      const cacheKey = queryKeys.getCachePathFromKey(filters.queryKey);
      await invalidateCache(cacheKey);
      console.log(`🗑️ Invalidated IndexedDB cache: ${cacheKey}`);
    }
    
    return originalInvalidateQueries(filters, options);
  };

  return queryClient;
};

/**
 * Query client instance (singleton)
 */
export const queryClient = createQueryClient();

/**
 * Cache management utilities
 */
export const cacheManagement = {
  /**
   * Clear all board-related cache (useful for logout)
   */
  clearBoardCache: async () => {
    try {
      // Clear TanStack Query cache
      queryClient.clear();
      
      // Clear IndexedDB cache
      const { clearAllCache } = await import('../../utils/cacheManager');
      await clearAllCache();
      
      // Clear timing data
      queryTimings.clear();
      
      console.log('🧹 All cache cleared');
    } catch (error) {
      console.error('❌ Error clearing cache:', error);
    }
  },

  /**
   * Clear cache for specific user (useful for user switching)
   */
  clearUserCache: async (userId: string) => {
    try {
      // Clear user-specific TanStack Query cache
      queryClient.removeQueries({ queryKey: ['boards', userId] });
      queryClient.removeQueries({ queryKey: ['user', userId] });
      
      // Clear user-specific IndexedDB cache
      await invalidateCache(queryKeys.boards.cachePath(userId));
      
      console.log(`🧹 Cache cleared for user: ${userId}`);
    } catch (error) {
      console.error('❌ Error clearing user cache:', error);
    }
  },

  /**
   * Get cache statistics for debugging
   */
  getCacheStats: () => {
    const queryCache = queryClient.getQueryCache();
    const queries = queryCache.getAll();
    
    return {
      totalQueries: queries.length,
      freshQueries: queries.filter(q => q.state.status === 'success' && !q.isStale()).length,
      staleQueries: queries.filter(q => q.isStale()).length,
      loadingQueries: queries.filter(q => q.state.fetchStatus === 'fetching').length,
      errorQueries: queries.filter(q => q.state.status === 'error').length,
      activeTimings: queryTimings.size,
    };
  },
};

/**
 * Cache warming utilities for performance optimization
 */
export const cacheWarming = {
  /**
   * Warm user boards cache
   */
  warmUserBoards: async (userId: string): Promise<boolean> => {
    const cacheKey = queryKeys.boards.cachePath(userId);
    const hasCache = await getCache(cacheKey);
    
    if (hasCache) {
      console.log('📦 User boards cache already warm');
      return true; // Cache hit
    }
    
    console.log('🔥 Warming user boards cache...');
    return false; // Cache miss - will be warmed by query
  },

  /**
   * Warm eval data cache
   */
  warmEvalData: async (): Promise<boolean> => {
    const cacheKey = queryKeys.eval.structureCachePath();
    const hasCache = await getCache(cacheKey);
    
    if (hasCache) {
      console.log('📦 Eval data cache already warm');
      return true; // Cache hit
    }
    
    console.log('🔥 Warming eval data cache...');
    return false; // Cache miss - will be warmed by query
  },
};

/**
 * Setup persistence (called by provider)
 */
export const setupPersistence = () => {
  console.log('🔧 Query client persistence setup complete');
};

export default queryClient;
