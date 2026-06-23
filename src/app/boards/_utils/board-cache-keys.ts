// /boards/_utils/board-cache-keys.ts
/**
 * PURPOSE: Board-specific cache key management for TanStack Query
 * STRATEGY: Hierarchical cache keys for granular invalidation
 */

export const boardCacheKeys = {
    // Board details
    board: (boardId: string) => ['board', boardId] as const,
    boardDetails: (boardId: string) => [...boardCacheKeys.board(boardId), 'details'] as const,
    boardMembers: (boardId: string) => [...boardCacheKeys.board(boardId), 'members'] as const,
    boardSettings: (boardId: string) => [...boardCacheKeys.board(boardId), 'settings'] as const,
    
    // Lists
    lists: (boardId: string) => ['board', boardId, 'lists'] as const,
    listDetails: (boardId: string, listId: string) => [...boardCacheKeys.lists(boardId), listId] as const,
    
    // Tasks
    tasks: (boardId: string) => ['board', boardId, 'tasks'] as const,
    taskDetails: (boardId: string, taskId: string) => [...boardCacheKeys.tasks(boardId), taskId] as const,
    tasksByList: (boardId: string, listId: string) => [...boardCacheKeys.tasks(boardId), 'list', listId] as const,
    taskCompletions: (boardId: string, taskId: string) => [...boardCacheKeys.taskDetails(boardId, taskId), 'completions'] as const,
    
    // Comments
    comments: (boardId: string, taskId: string) => ['board', boardId, 'tasks', taskId, 'comments'] as const,
    commentDetails: (boardId: string, taskId: string, commentId: string) => [...boardCacheKeys.comments(boardId, taskId), commentId] as const,
    
    // Analytics
    analytics: (boardId: string) => ['board', boardId, 'analytics'] as const,
    analyticsOverview: (boardId: string) => [...boardCacheKeys.analytics(boardId), 'overview'] as const,
    analyticsMembers: (boardId: string) => [...boardCacheKeys.analytics(boardId), 'members'] as const,
    
    // Real-time subscriptions
    realtime: (boardId: string) => ['board', boardId, 'realtime'] as const,
    realtimeLists: (boardId: string) => [...boardCacheKeys.realtime(boardId), 'lists'] as const,
    realtimeTasks: (boardId: string) => [...boardCacheKeys.realtime(boardId), 'tasks'] as const,
    
    // Cache utilities
    getBoardCacheDuration: (type: 'board' | 'lists' | 'tasks' | 'analytics' | 'comments') => {
      switch (type) {
        case 'board': return 10 * 60 * 1000; // 10 minutes
        case 'lists': return 5 * 60 * 1000;  // 5 minutes
        case 'tasks': return 2 * 60 * 1000;  // 2 minutes (most dynamic)
        case 'comments': return 30 * 1000;   // 30 seconds (real-time feel)
        case 'analytics': return 15 * 60 * 1000; // 15 minutes
        default: return 5 * 60 * 1000;
      }
    },
    
    // IndexedDB cache paths
    getIndexedDBPath: (boardId: string, type: 'board' | 'lists' | 'tasks' | 'comments', taskId?: string) => {
      if (type === 'comments' && taskId) {
        return `board-${boardId}-task-${taskId}-comments`;
      }
      return `board-${boardId}-${type}`;
    },
  };
  
  // Cache invalidation helpers
  export const boardCacheInvalidation = {
    // Invalidate all board data
    invalidateBoard: (boardId: string) => [
      boardCacheKeys.board(boardId),
      boardCacheKeys.lists(boardId),
      boardCacheKeys.tasks(boardId),
      boardCacheKeys.analytics(boardId),
    ],
    
    // Invalidate after list operations
    invalidateAfterListChange: (boardId: string) => [
      boardCacheKeys.lists(boardId),
      boardCacheKeys.analytics(boardId),
    ],
    
    // Invalidate after task operations
    invalidateAfterTaskChange: (boardId: string, listId?: string) => [
      boardCacheKeys.tasks(boardId),
      boardCacheKeys.analytics(boardId),
      ...(listId ? [boardCacheKeys.tasksByList(boardId, listId)] : []),
    ],
    
    // Invalidate after completion changes
    invalidateAfterCompletion: (boardId: string, taskId: string) => [
      boardCacheKeys.taskDetails(boardId, taskId),
      boardCacheKeys.taskCompletions(boardId, taskId),
      boardCacheKeys.tasks(boardId),
      boardCacheKeys.analytics(boardId),
    ],
    
    // Invalidate after comment changes
    invalidateAfterCommentChange: (boardId: string, taskId: string) => [
      boardCacheKeys.comments(boardId, taskId),
      boardCacheKeys.taskDetails(boardId, taskId),
    ],
  };
