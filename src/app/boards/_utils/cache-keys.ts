// /boards/_utils/cache-keys.ts
/**
 * PURPOSE: Centralized cache key management for TanStack Query + IndexedDB
 * PERFORMANCE: Optimized for minimal query time with hierarchical invalidation
 */

import { getCache, setCache } from '../../utils/cacheManager';

export const CACHE_DURATION = {
  // Instant data (frequent access)
  BOARDS_LIST: 30 * 1000,        // 30 seconds (users switch frequently)
  BOARD_DETAILS: 2 * 60 * 1000,  // 2 minutes (moderate changes)
  
  // Active editing data (real-time critical)
  BOARD_LISTS: 10 * 1000,        // 10 seconds (active editing)
  BOARD_TASKS: 10 * 1000,        // 10 seconds (active editing)
  
  // Heavy computation data (cache aggressively)
  ANALYTICS: 10 * 60 * 1000,     // 10 minutes (expensive to compute)
  EVAL_STRUCTURE: 60 * 60 * 1000, // 1 hour (rarely changes)
  
  // User-specific data
  USER_PERMISSIONS: 5 * 60 * 1000, // 5 minutes
} as const;

/**
 * Centralized query keys with IndexedDB path mapping
 */
export const queryKeys = {
  // ===================================================================
  // BOARDS (Global) - Optimized for frequent switching
  // ===================================================================
  
  boards: {
    // Query key for TanStack Query
    all: (userId: string) => ['boards', userId] as const,
    
    // IndexedDB cache path
    cachePath: (userId: string) => `boards_${userId}`,
    
    // Cache invalidation helper
    invalidate: () => ['boards'] as const,
  },

  // ===================================================================
  // SINGLE BOARD - Real-time critical data
  // ===================================================================
  
  board: {
    // Board details
    details: (boardId: string) => ['board', boardId, 'details'] as const,
    detailsCachePath: (boardId: string) => `board_details_${boardId}`,
    
    // Board lists (frequent updates during editing)
    lists: (boardId: string) => ['board', boardId, 'lists'] as const,
    listsCachePath: (boardId: string) => `board_lists_${boardId}`,
    
    // Board tasks (most frequently updated)
    tasks: (boardId: string) => ['board', boardId, 'tasks'] as const,
    tasksCachePath: (boardId: string) => `board_tasks_${boardId}`,
    
    // Single task (for optimistic updates)
    task: (boardId: string, taskId: string) => ['board', boardId, 'task', taskId] as const,
    taskCachePath: (boardId: string, taskId: string) => `task_${boardId}_${taskId}`,
    
    // Invalidate entire board
    invalidate: (boardId: string) => ['board', boardId] as const,
    invalidateDetails: (boardId: string) => ['board', boardId, 'details'] as const,
    invalidateLists: (boardId: string) => ['board', boardId, 'lists'] as const,
    invalidateTasks: (boardId: string) => ['board', boardId, 'tasks'] as const,
  },

  // ===================================================================
  // ANALYTICS - Heavy caching (expensive to compute)
  // ===================================================================
  
  analytics: {
    board: (boardId: string) => ['analytics', 'board', boardId] as const,
    boardCachePath: (boardId: string) => `analytics_board_${boardId}`,
    
    // Global analytics across all boards
    global: (userId: string) => ['analytics', 'global', userId] as const,
    globalCachePath: (userId: string) => `analytics_global_${userId}`,
    
    // Invalidate analytics
    invalidate: () => ['analytics'] as const,
    invalidateBoard: (boardId: string) => ['analytics', 'board', boardId] as const,
  },

  // ===================================================================
  // EVAL STRUCTURE - Long-term caching (rarely changes)
  // ===================================================================
  
  eval: {
    types: () => ['eval', 'types'] as const,
    typesCachePath: () => 'eval_types',
    
    categories: (evalType: string) => ['eval', 'categories', evalType] as const,
    categoriesCachePath: (evalType: string) => `eval_categories_${evalType}`,
    
    providers: (evalType: string, category: string) => ['eval', 'providers', evalType, category] as const,
    providersCachePath: (evalType: string, category: string) => `eval_providers_${evalType}_${category}`,
    
    // Complete structure (for initial load)
    structure: () => ['eval', 'structure'] as const,
    structureCachePath: () => 'eval_structure_complete',
    
    invalidate: () => ['eval'] as const,
  },

  // ===================================================================
  // USER DATA - Moderate caching
  // ===================================================================
  
  user: {
    permissions: (userId: string, boardId: string) => ['user', userId, 'permissions', boardId] as const,
    permissionsCachePath: (userId: string, boardId: string) => `user_permissions_${userId}_${boardId}`,
    
    profile: (userId: string) => ['user', userId, 'profile'] as const,
    profileCachePath: (userId: string) => `user_profile_${userId}`,
    
    invalidate: (userId: string) => ['user', userId] as const,
  },

  // ===================================================================
  // UTILITY FUNCTIONS - Performance helpers
  // ===================================================================
  
  /**
   * Get cache duration for different data types
   */
  getCacheDuration: (keyType: 'boards' | 'board-details' | 'board-lists' | 'board-tasks' | 'analytics' | 'eval' | 'user') => {
    switch (keyType) {
      case 'boards': return CACHE_DURATION.BOARDS_LIST;
      case 'board-details': return CACHE_DURATION.BOARD_DETAILS;
      case 'board-lists': return CACHE_DURATION.BOARD_LISTS;
      case 'board-tasks': return CACHE_DURATION.BOARD_TASKS;
      case 'analytics': return CACHE_DURATION.ANALYTICS;
      case 'eval': return CACHE_DURATION.EVAL_STRUCTURE;
      case 'user': return CACHE_DURATION.USER_PERMISSIONS;
      default: return CACHE_DURATION.BOARD_DETAILS;
    }
  },

  /**
   * Generate cache path from query key (for IndexedDB integration)
   */
  getCachePathFromKey: (queryKey: readonly unknown[]): string => {
    return queryKey.join('_').replace(/[^a-zA-Z0-9_]/g, '_');
  },

  /**
   * Check if query key should use real-time subscriptions
   */
  shouldUseRealTime: (queryKey: readonly unknown[]): boolean => {
    const [category, id, type] = queryKey;
    
    // Real-time for active board editing
    if (category === 'board' && (type === 'lists' || type === 'tasks')) {
      return true;
    }
    
    // Background refresh for everything else
    return false;
  },

  /**
   * Get prefetch priority (for performance optimization)
   */
  getPrefetchPriority: (queryKey: readonly unknown[]): 'high' | 'medium' | 'low' => {
    const [category, id, type] = queryKey;
    
    // High priority: User's boards list
    if (category === 'boards') return 'high';
    
    // Medium priority: Active board data
    if (category === 'board' && type === 'details') return 'medium';
    if (category === 'board' && type === 'lists') return 'medium';
    
    // Low priority: Analytics, eval structure
    if (category === 'analytics' || category === 'eval') return 'low';
    
    return 'medium';
  },
} as const;

/**
 * Performance helper: Batch invalidation for related data
 */
export const batchInvalidation = {
  /**
   * Invalidate all data for a board (when board is deleted/archived)
   */
  invalidateBoard: (boardId: string) => [
    queryKeys.board.invalidate(boardId),
    queryKeys.analytics.invalidateBoard(boardId),
  ],

  /**
   * Invalidate task-related data (when tasks change)
   */
  invalidateTasks: (boardId: string) => [
    queryKeys.board.invalidateTasks(boardId),
    queryKeys.analytics.invalidateBoard(boardId), // Analytics depend on tasks
  ],

  /**
   * Invalidate all user data (when user permissions change)
   */
  invalidateUser: (userId: string) => [
    queryKeys.boards.invalidate(),
    queryKeys.user.invalidate(userId),
  ],
} as const;

/**
 * Type-safe query key utilities
 */
export type QueryKeys = typeof queryKeys;
export type BoardQueryKey = ReturnType<typeof queryKeys.board.details>;
export type BoardsQueryKey = ReturnType<typeof queryKeys.boards.all>;
export type AnalyticsQueryKey = ReturnType<typeof queryKeys.analytics.board>;

/**
 * Custom query functions that integrate with IndexedDB
 */
export const createCachedQueryFn = <TData>(
  originalQueryFn: () => Promise<TData>,
  cacheKey: string,
  cacheDuration?: number
) => {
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
        
        return cachedData;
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
        return staleData;
      }
      
      throw error;
    }
  };
};

export default queryKeys;