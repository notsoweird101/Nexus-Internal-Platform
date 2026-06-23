// /boards/_queries/single-board-queries.ts
/**
 * PURPOSE: TanStack Query hooks for single board data fetching ONLY
 * STRATEGY: NO subscription management - that's handled by store
 * PHILOSOPHY: Query layer only handles advanced caching, store handles subscriptions
 */

import { 
  useQuery, 
  useMutation, 
  useQueryClient,
  UseQueryResult,
  UseMutationResult
} from '@tanstack/react-query';
import { enhancedBoardService } from '../_services/boardService';
import { getCache, setCache, invalidateCache } from '../../utils/cacheManager';
import { 
  Board, 
  BoardList, 
  BoardTask, 
  TaskComment,
  CreateListData, 
  CreateTaskData, 
  CreateCommentData,
  UpdateCommentData,
  TaskCompletionData,
  BoardError
} from '../_types/board.types';

// ========================================================================
// CACHE KEYS (Simple implementation)
// ========================================================================

const createBoardCacheKeys = (boardId: string) => ({
  boardDetails: ['board', boardId, 'details'],
  boardLists: ['board', boardId, 'lists'],
  listTasks: (listId: string) => ['board', boardId, 'list', listId, 'tasks'],
  taskComments: (taskId: string) => ['board', boardId, 'task', taskId, 'comments'],
  getIndexedDBPath: (type: string) => `board-${boardId}-${type}`
});

// ========================================================================
// ✅ FIXED QUERIES (matching your actual service methods)
// ========================================================================

export function useBoardQuery(boardId: string | null): UseQueryResult<Board, Error> {
  return useQuery<Board, Error>({
    queryKey: createBoardCacheKeys(boardId || '').boardDetails,
    
    queryFn: async (): Promise<Board> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('🔍 Query: Fetching board details for:', boardId.slice(-4));
      
      const cacheKey = createBoardCacheKeys(boardId).getIndexedDBPath('board');
      const cachedBoard = await getCache(cacheKey);
      
      if (cachedBoard) {
        console.log('📦 Query: Using cached board data');
        return cachedBoard;
      }

      console.log('🔍 Query: No cache, fetching fresh board from Firebase');
      const board = await enhancedBoardService.getBoardById(boardId);
      if (!board) throw new Error('Board not found');
      
      await setCache(cacheKey, board);
      console.log('✅ Query: Fresh board fetched and cached');
      return board;
    },
    enabled: Boolean(boardId),
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchInterval: false,
  });
}

export function useBoardListsQuery(boardId: string | null): UseQueryResult<BoardList[], Error> {
  return useQuery<BoardList[], Error>({
    queryKey: createBoardCacheKeys(boardId || '').boardLists,
    
    queryFn: async (): Promise<BoardList[]> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('🔍 Query: Fetching lists for board:', boardId.slice(-4));
      
      const cacheKey = createBoardCacheKeys(boardId).getIndexedDBPath('lists');
      const cachedLists = await getCache(cacheKey);
      
      if (cachedLists) {
        console.log('📦 Query: Using cached lists data');
        return cachedLists;
      }

      console.log('🔍 Query: No cache, fetching fresh lists from Firebase');
      const lists = await enhancedBoardService.getBoardLists(boardId);
      
      await setCache(cacheKey, lists);
      console.log('✅ Query: Fresh lists fetched and cached:', lists.length);
      return lists;
    },
    enabled: Boolean(boardId),
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchInterval: false,
  });
}

export function useListTasksQuery(
  boardId: string | null, 
  listId: string | null
): UseQueryResult<BoardTask[], Error> {
  return useQuery<BoardTask[], Error>({
    queryKey: createBoardCacheKeys(boardId || '').listTasks(listId || ''),
    
    queryFn: async (): Promise<BoardTask[]> => {
      if (!boardId || !listId) {
        throw new Error('Board ID and List ID are required');
      }
      
      console.log('🔍 Query: Fetching tasks for list:', listId.slice(-4));
      
      const cacheKey = createBoardCacheKeys(boardId).getIndexedDBPath(`tasks-${listId}`);
      const cachedTasks = await getCache(cacheKey);
      
      if (cachedTasks) {
        console.log('📦 Query: Using cached tasks data');
        return cachedTasks;
      }

      console.log('🔍 Query: No cache, fetching fresh tasks from Firebase');
      const tasks = await enhancedBoardService.getListTasks(boardId, listId);
      
      await setCache(cacheKey, tasks);
      console.log('✅ Query: Fresh tasks fetched and cached:', tasks.length);
      return tasks;
    },
    enabled: Boolean(boardId && listId),
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchInterval: false,
  });
}

export function useTaskCommentsQuery(
  boardId: string | null, 
  taskId: string | null
): UseQueryResult<TaskComment[], Error> {
  return useQuery<TaskComment[], Error>({
    queryKey: createBoardCacheKeys(boardId || '').taskComments(taskId || ''),
    
    queryFn: async (): Promise<TaskComment[]> => {
      if (!boardId || !taskId) return [];
      
      const comments = await enhancedBoardService.getTaskComments(boardId, taskId);
      return comments;
    },
    enabled: Boolean(boardId && taskId),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
}

// ========================================================================
// ✅ FIXED MUTATIONS (matching your actual service methods)
// ========================================================================

export function useCreateListMutation(boardId: string): UseMutationResult<string, Error, CreateListData> {
  const queryClient = useQueryClient();

  return useMutation<string, Error, CreateListData>({
    mutationFn: async (data: CreateListData): Promise<string> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('🔥 MUTATION: Creating list in board:', boardId.slice(-4));
      const listId = await enhancedBoardService.createList(boardId, data);
      console.log('✅ MUTATION: List created:', listId);
      return listId;
    },

    onSuccess: async () => {
      const listsQueryKey = createBoardCacheKeys(boardId).boardLists;
      await queryClient.invalidateQueries({ queryKey: listsQueryKey });
      console.log('✅ MUTATION: List creation completed, real-time will sync');
    },

    onError: (error) => {
      console.error('❌ MUTATION: List creation failed:', error.message);
    }
  });
}

export function useUpdateListMutation(boardId: string): UseMutationResult<void, Error, { listId: string; updates: Partial<BoardList> }> {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { listId: string; updates: Partial<BoardList> }>({
    mutationFn: async ({ listId, updates }): Promise<void> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('🔄 MUTATION: Updating list:', listId.slice(-4));
      await enhancedBoardService.updateList(boardId, listId, updates);
      console.log('✅ MUTATION: List updated');
    },

    onSuccess: async () => {
      const listsQueryKey = createBoardCacheKeys(boardId).boardLists;
      await queryClient.invalidateQueries({ queryKey: listsQueryKey });
    },

    onError: (error) => {
      console.error('❌ MUTATION: List update failed:', error.message);
    }
  });
}

// ✅ FIXED: Use the correct service method name
export function useDeleteListMutation(boardId: string): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: async (listId: string): Promise<void> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('🗑️ MUTATION: Deleting list:', listId.slice(-4));
      // ✅ FIXED: Use the actual method name from your service
      await enhancedBoardService.deleteListWithCompleteCleanup(boardId, listId);
      console.log('✅ MUTATION: List deleted');
    },

    onSuccess: async () => {
      const listsQueryKey = createBoardCacheKeys(boardId).boardLists;
      await queryClient.invalidateQueries({ queryKey: listsQueryKey });
    },

    onError: (error) => {
      console.error('❌ MUTATION: List deletion failed:', error.message);
    }
  });
}

export function useCreateTaskMutation(boardId: string): UseMutationResult<string, Error, { data: CreateTaskData; createdBy: string }> {
  const queryClient = useQueryClient();

  return useMutation<string, Error, { data: CreateTaskData; createdBy: string }>({
    mutationFn: async ({ data, createdBy }): Promise<string> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('🔥 MUTATION: Creating task in list:', data.listId.slice(-4));
      const taskId = await enhancedBoardService.createTask(boardId, data, createdBy);
      console.log('✅ MUTATION: Task created:', taskId);
      return taskId;
    },

    onSuccess: async (taskId, { data }) => {
      const tasksQueryKey = createBoardCacheKeys(boardId).listTasks(data.listId);
      await queryClient.invalidateQueries({ queryKey: tasksQueryKey });
    },

    onError: (error) => {
      console.error('❌ MUTATION: Task creation failed:', error.message);
    }
  });
}

export function useUpdateTaskMutation(boardId: string): UseMutationResult<void, Error, { taskId: string; updates: Partial<BoardTask>; currentListId?: string }> {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { taskId: string; updates: Partial<BoardTask>; currentListId?: string }>({
    mutationFn: async ({ taskId, updates }): Promise<void> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('🔄 MUTATION: Updating task:', taskId.slice(-4));
      await enhancedBoardService.updateTask(boardId, taskId, updates);
      console.log('✅ MUTATION: Task updated');
    },

    onSuccess: async (_, { currentListId, updates }) => {
      if (currentListId) {
        const tasksQueryKey = createBoardCacheKeys(boardId).listTasks(currentListId);
        await queryClient.invalidateQueries({ queryKey: tasksQueryKey });
      }
      
      if (updates.listId && updates.listId !== currentListId) {
        const newListTasksQueryKey = createBoardCacheKeys(boardId).listTasks(updates.listId);
        await queryClient.invalidateQueries({ queryKey: newListTasksQueryKey });
      }
    },

    onError: (error) => {
      console.error('❌ MUTATION: Task update failed:', error.message);
    }
  });
}

// ✅ FIXED: Use the correct service method name
export function useDeleteTaskMutation(boardId: string): UseMutationResult<void, Error, { taskId: string; listId: string }> {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { taskId: string; listId: string }>({
    mutationFn: async ({ taskId }): Promise<void> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('🗑️ MUTATION: Deleting task:', taskId.slice(-4));
      // ✅ FIXED: Use the actual method name from your service
      await enhancedBoardService.deleteTaskWithCleanup(boardId, taskId);
      console.log('✅ MUTATION: Task deleted');
    },

    onSuccess: async (_, { listId }) => {
      const tasksQueryKey = createBoardCacheKeys(boardId).listTasks(listId);
      await queryClient.invalidateQueries({ queryKey: tasksQueryKey });
    },

    onError: (error) => {
      console.error('❌ MUTATION: Task deletion failed:', error.message);
    }
  });
}

// ✅ FIXED: Use the correct service method with proper signature
export function useMoveTaskMutation(boardId: string): UseMutationResult<void, Error, { taskId: string; fromListId: string; toListId: string; newPosition: number }> {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { taskId: string; fromListId: string; toListId: string; newPosition: number }>({
    mutationFn: async ({ taskId, fromListId, toListId, newPosition }): Promise<void> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('🔀 MUTATION: Moving task:', taskId.slice(-4), 'from', fromListId.slice(-4), 'to', toListId.slice(-4));
      
      // ✅ FIXED: Use moveTaskToPosition which exists in your service
      await enhancedBoardService.moveTaskToPosition(boardId, taskId, fromListId, toListId, newPosition);
      console.log('✅ MUTATION: Task moved');
    },

    onSuccess: async (_, { fromListId, toListId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: createBoardCacheKeys(boardId).listTasks(fromListId) }),
        queryClient.invalidateQueries({ queryKey: createBoardCacheKeys(boardId).listTasks(toListId) })
      ]);
    },

    onError: (error) => {
      console.error('❌ MUTATION: Task move failed:', error.message);
    }
  });
}

export function useCompleteTaskMutation(boardId: string): UseMutationResult<void, Error, { taskId: string; completionData: TaskCompletionData; listId: string }> {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { taskId: string; completionData: TaskCompletionData; listId: string }>({
    mutationFn: async ({ taskId, completionData }): Promise<void> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('✅ MUTATION: Completing task:', taskId.slice(-4));
      await enhancedBoardService.completeTaskByUser(boardId, taskId, completionData);
      console.log('✅ MUTATION: Task completed');
    },

    onSuccess: async (_, { listId }) => {
      const tasksQueryKey = createBoardCacheKeys(boardId).listTasks(listId);
      await queryClient.invalidateQueries({ queryKey: tasksQueryKey });
    },

    onError: (error) => {
      console.error('❌ MUTATION: Task completion failed:', error.message);
    }
  });
}

export function useUpdateTaskStatusMutation(boardId: string): UseMutationResult<void, Error, { taskId: string; newStatus: string; changedBy: string; listId: string }> {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { taskId: string; newStatus: string; changedBy: string; listId: string }>({
    mutationFn: async ({ taskId, newStatus, changedBy }): Promise<void> => {
      if (!boardId) throw new Error('Board ID is required');
      
      console.log('🔄 MUTATION: Updating task status:', taskId.slice(-4), 'to', newStatus);
      await enhancedBoardService.updateTaskStatus(boardId, taskId, newStatus as any, changedBy);
      console.log('✅ MUTATION: Task status updated');
    },

    onSuccess: async (_, { listId }) => {
      const tasksQueryKey = createBoardCacheKeys(boardId).listTasks(listId);
      await queryClient.invalidateQueries({ queryKey: tasksQueryKey });
    },

    onError: (error) => {
      console.error('❌ MUTATION: Task status update failed:', error.message);
    }
  });
}

// ✅ FIXED: Use the correct service method name
export function useCreateCommentMutation(boardId: string, taskId: string): UseMutationResult<string, Error, CreateCommentData> {
  const queryClient = useQueryClient();

  return useMutation<string, Error, CreateCommentData>({
    mutationFn: async (data: CreateCommentData): Promise<string> => {
      if (!boardId || !taskId) throw new Error('Board ID and Task ID are required');
      
      // ✅ FIXED: The data already contains author info from component
      const commentId = await enhancedBoardService.createComment(boardId, taskId, data, data.authorId);
      return commentId;
    },

    onSuccess: async () => {
      const commentsQueryKey = createBoardCacheKeys(boardId).taskComments(taskId);
      await queryClient.invalidateQueries({ queryKey: commentsQueryKey });
    }
  });
}

export function useUpdateCommentMutation(boardId: string, taskId: string): UseMutationResult<void, Error, { commentId: string; updates: UpdateCommentData }> {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { commentId: string; updates: UpdateCommentData }>({
    mutationFn: async ({ commentId, updates }): Promise<void> => {
      if (!boardId || !taskId) throw new Error('Board ID and Task ID are required');
      
      await enhancedBoardService.updateComment(boardId, taskId, commentId, updates);
    },

    onSuccess: async () => {
      const commentsQueryKey = createBoardCacheKeys(boardId).taskComments(taskId);
      await queryClient.invalidateQueries({ queryKey: commentsQueryKey });
    }
  });
}

export function useDeleteCommentMutation(boardId: string, taskId: string): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: async (commentId: string): Promise<void> => {
      if (!boardId || !taskId) throw new Error('Board ID and Task ID are required');
      
      await enhancedBoardService.deleteComment(boardId, taskId, commentId);
    },

    onSuccess: async () => {
      const commentsQueryKey = createBoardCacheKeys(boardId).taskComments(taskId);
      await queryClient.invalidateQueries({ queryKey: commentsQueryKey });
    }
  });
}

export function useUpdateBoardMutation(boardId: string): UseMutationResult<void, Error, Partial<Board>> {
  const queryClient = useQueryClient();

  return useMutation<void, Error, Partial<Board>>({
    mutationFn: async (updates: Partial<Board>): Promise<void> => {
      if (!boardId) throw new Error('Board ID is required');
      
      await enhancedBoardService.updateBoard(boardId, updates);
    },

    onSuccess: async () => {
      const boardQueryKey = createBoardCacheKeys(boardId).boardDetails;
      await queryClient.invalidateQueries({ queryKey: boardQueryKey });
    }
  });
}


// ✅ FIXED: Remove isPending from mutation options
export function useBulkTaskOperations(boardId: string) {
  const bulkUpdateTasks = useMutation<void, Error, { taskId: string; listId: string; updates: Partial<BoardTask> }[]>({
    mutationFn: async (taskUpdates) => {
      if (!boardId) throw new Error('Board ID is required');
      
      // For now, throw error since bulk operations may not be implemented
      throw new Error('Bulk update tasks not implemented yet');
    },
    
    onError: (error) => {
      console.error('❌ BULK UPDATE: Failed:', error.message);
    }
  });

  const bulkDeleteTasks = useMutation<void, Error, { taskId: string; listId: string }[]>({
    mutationFn: async (tasksToDelete) => {
      if (!boardId) throw new Error('Board ID is required');
      
      // For now, throw error since bulk operations may not be implemented
      throw new Error('Bulk delete tasks not implemented yet');
    },
    
    onError: (error) => {
      console.error('❌ BULK DELETE: Failed:', error.message);
    }
  });

  return { 
    bulkUpdateTasks, 
    bulkDeleteTasks 
  };
}


export function useClearBoardCache() {
  const queryClient = useQueryClient();
  
  return async (boardId: string) => {
    console.log('🧹 Clearing board cache for:', boardId.slice(-4));
    
    queryClient.removeQueries({ 
      predicate: (query) => {
        const queryKey = query.queryKey;
        return queryKey.includes(boardId);
      }
    });
    
    console.log('🧹 Board cache cleared');
  };
}

export function usePrefetchBoardData() {
  const queryClient = useQueryClient();
  
  return async (boardId: string) => {
    if (!boardId) return;
    
    console.log('🚀 Prefetching board data for:', boardId.slice(-4));
    
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: createBoardCacheKeys(boardId).boardDetails,
        queryFn: () => enhancedBoardService.getBoardById(boardId),
        staleTime: Infinity,
      }),
      queryClient.prefetchQuery({
        queryKey: createBoardCacheKeys(boardId).boardLists,
        queryFn: () => enhancedBoardService.getBoardLists(boardId),
        staleTime: Infinity,
      })
    ]);
    
    console.log('🚀 Board data prefetched');
  };
}

export default {
  useBoardQuery,
  useBoardListsQuery,
  useListTasksQuery,
  useTaskCommentsQuery,
  useCreateListMutation,
  useUpdateListMutation,
  useDeleteListMutation,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useDeleteTaskMutation,
  useMoveTaskMutation,
  useCompleteTaskMutation,
  useUpdateTaskStatusMutation,
  useCreateCommentMutation,
  useUpdateCommentMutation,
  useDeleteCommentMutation,
  useUpdateBoardMutation,
  useBulkTaskOperations,
  useClearBoardCache,
  usePrefetchBoardData
};
