// /boards/_queries/boards-queries.ts
/**
 * PURPOSE: TanStack Query hooks for boards data fetching ONLY
 * STRATEGY: NO subscription management - that's handled by store
 * PHILOSOPHY: Query layer only handles advanced caching, store handles subscriptions
 */

import { 
  useQuery, 
  useMutation, 
  useQueryClient,
  UseMutationResult, 
  Query
} from '@tanstack/react-query';
import { queryKeys } from '../_utils/cache-keys';
import { enhancedBoardService } from '../_services/boardService';
import { getCache, setCache, invalidateCache } from '../../utils/cacheManager';
import { 
  Board,  
  UpdateBoardData,
  BoardError,
  DEFAULT_BOARD_SETTINGS
} from '../_types/board.types';
import {
  BoardsQueryResult,
  CreateBoardMutationResult,
  UpdateBoardMutationResult,
  CreateBoardMutationVariables,
  UpdateBoardMutationVariables,
  BoardMutationContext,
  SimplifiedQueryResult
} from '../_types/infrastructure.types';

// ========================================================================
// ✅ SIMPLIFIED BOARDS QUERY (NO SUBSCRIPTION LOGIC)
// ========================================================================

export function useBoardsQuery(
  userId: string | undefined, 
  options?: {
    staleTime?: number;
    gcTime?: number;
    refetchOnWindowFocus?: boolean;
    refetchOnMount?: boolean;
    refetchOnReconnect?: boolean | 'always';
    refetchInterval?: number | false | ((query: Query<Board[], BoardError, Board[], readonly unknown[]>) => number | false | undefined);
    refetchIntervalInBackground?: boolean;
    retry?: (failureCount: number, error: any) => boolean;
    retryDelay?: (attemptIndex: number) => number;
  }
): BoardsQueryResult {
  const queryKey = queryKeys.boards.all(userId || '');
  const cacheKey = queryKeys.boards.cachePath(userId || '');

  return useQuery<Board[], BoardError, Board[], readonly unknown[]>({
    queryKey,
    
    // ✅ ONLY DATA FETCHING - no subscription management
    queryFn: async (): Promise<Board[]> => {
      if (!userId) throw new BoardError('User ID required', 'MISSING_USER_ID');
      
      console.log('🔍 Query: Fetching boards for user:', userId.slice(-4));
      
      // Check cache first
      const cachedBoards = await getCache(cacheKey);
      if (cachedBoards) {
        console.log('📦 Query: Using cached boards data');
        return cachedBoards;
      }

      // Fetch fresh data
      console.log('🔍 Query: No cache, fetching fresh boards from Firebase');
      const boards = await enhancedBoardService.getBoardsForUser(userId);
      
      // Cache the data
      await setCache(cacheKey, boards);
      
      console.log('✅ Query: Fresh boards fetched and cached:', boards.length);
      return boards;
    },
    enabled: !!userId,
    
    // ✅ INFINITE CACHE - store handles real-time updates
    staleTime: options?.staleTime ?? Infinity,
    gcTime: options?.gcTime ?? 30 * 60 * 1000, // 30 minutes
    refetchOnWindowFocus: options?.refetchOnWindowFocus ?? false,
    refetchOnMount: options?.refetchOnMount ?? false,
    refetchOnReconnect: options?.refetchOnReconnect ?? false,
    refetchInterval: options?.refetchInterval ?? false,
    refetchIntervalInBackground: options?.refetchIntervalInBackground ?? false,
    
    retry: options?.retry ?? ((failureCount, error: any) => {
      if (error?.code === 'permission-denied') return false;
      return failureCount < 2;
    }),
    
    retryDelay: options?.retryDelay ?? ((attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000)),
    
    meta: {
      persist: false,
      priority: 'high',
    },
  });
}

// ========================================================================
// ✅ ALL EXISTING MUTATIONS REMAIN EXACTLY THE SAME
// ========================================================================

export function useCreateBoardMutation(userId: string | null): CreateBoardMutationResult {
  const queryClient = useQueryClient();

  return useMutation<Board, BoardError, CreateBoardMutationVariables, BoardMutationContext>({
    mutationFn: async ({ data }: CreateBoardMutationVariables): Promise<Board> => {
      if (!userId) throw new BoardError('User ID required', 'MISSING_USER_ID');
      
      console.log('🔥 MUTATION: Creating board in Firebase...', data.name);
      const boardId = await enhancedBoardService.createBoard(data);
      
      const createdBoard = await enhancedBoardService.getBoardById(boardId);
      if (!createdBoard) throw new BoardError('Failed to fetch created board', 'BOARD_NOT_FOUND');
      
      console.log('✅ MUTATION: Board created in Firebase:', createdBoard.name);
      return createdBoard;
    },

    onMutate: async ({ data }): Promise<BoardMutationContext> => {
      if (!userId) throw new BoardError('User ID required', 'MISSING_USER_ID');

      const queryKey = queryKeys.boards.all(userId);
      await queryClient.cancelQueries({ queryKey });

      const previousBoards = queryClient.getQueryData<Board[]>(queryKey);

      if (previousBoards) {
        const optimisticBoard: Board = {
          id: `temp-${Date.now()}`,
          name: data.name,
          description: data.description || '',
          members: data.members,
          createdBy: data.createdBy,
          createdAt: new Date(),
          updatedAt: new Date(),
          isDefault: data.isDefault || false,
          settings: { ...DEFAULT_BOARD_SETTINGS, ...data.settings },
          evalConfigs: [],
        };

        const optimisticBoards = [optimisticBoard, ...previousBoards];
        queryClient.setQueryData<Board[]>(queryKey, optimisticBoards);

        const cacheKey = queryKeys.boards.cachePath(userId);
        await setCache(cacheKey, optimisticBoards);

        console.log('⚡ OPTIMISTIC: Board added optimistically');
        return { previousBoards, optimisticBoard };
      }

      return { previousBoards: previousBoards || [] };
    },

    onError: async (error, { data }, context) => {
      if (!userId || !context) return;

      const queryKey = queryKeys.boards.all(userId);
      const cacheKey = queryKeys.boards.cachePath(userId);

      if (context.previousBoards) {
        queryClient.setQueryData<Board[]>(queryKey, context.previousBoards);
        await setCache(cacheKey, context.previousBoards);
        console.log('🔄 REVERT: Optimistic board creation reverted');
      }

      console.error('❌ MUTATION: Board creation failed:', error.message);
    },

    onSettled: () => {
      console.log('🎯 MUTATION: Board creation settled, subscription will sync real data');
    },
  });
}

export function useUpdateBoardMutation(userId: string | null): UpdateBoardMutationResult {
  const queryClient = useQueryClient();

  return useMutation<Board, BoardError, UpdateBoardMutationVariables, BoardMutationContext>({
    mutationFn: async ({ boardId, updates }: UpdateBoardMutationVariables): Promise<Board> => {
      console.log('🔄 MUTATION: Updating board in Firebase...', boardId.slice(-4), updates);
      await enhancedBoardService.updateBoard(boardId, updates);
      
      const updatedBoard = await enhancedBoardService.getBoardById(boardId);
      if (!updatedBoard) throw new BoardError('Failed to fetch updated board', 'BOARD_NOT_FOUND');
      
      console.log('✅ MUTATION: Board updated in Firebase:', updatedBoard.name);
      return updatedBoard;
    },

    onMutate: async ({ boardId, updates }): Promise<BoardMutationContext> => {
      if (!userId) throw new BoardError('User ID required', 'MISSING_USER_ID');

      const queryKey = queryKeys.boards.all(userId);
      await queryClient.cancelQueries({ queryKey });

      const previousBoards = queryClient.getQueryData<Board[]>(queryKey);
      const previousBoard = previousBoards?.find(board => board.id === boardId);

      if (previousBoards && previousBoard) {
        const optimisticBoard: Board = { 
          ...previousBoard, 
          ...updates, 
          updatedAt: new Date(),
          settings: { ...previousBoard.settings, ...updates.settings }
        };
        
        const updatedBoards = previousBoards.map(board => 
          board.id === boardId ? optimisticBoard : board
        );

        queryClient.setQueryData<Board[]>(queryKey, updatedBoards);

        const cacheKey = queryKeys.boards.cachePath(userId);
        await setCache(cacheKey, updatedBoards);

        console.log('⚡ OPTIMISTIC: Board updated optimistically');
        return { previousBoards, previousBoard: previousBoard || undefined };
      }

      return { 
        previousBoards: previousBoards || [],
        previousBoard: undefined
      };
    },

    onError: async (error, { boardId }, context) => {
      if (!userId || !context?.previousBoards) return;

      const queryKey = queryKeys.boards.all(userId);
      const cacheKey = queryKeys.boards.cachePath(userId);

      queryClient.setQueryData<Board[]>(queryKey, context.previousBoards);
      await setCache(cacheKey, context.previousBoards);

      console.log('🔄 REVERT: Optimistic board update reverted');
      console.error('❌ MUTATION: Board update failed:', error.message);
    },

    onSettled: () => {
      console.log('🎯 MUTATION: Board update settled, subscription will sync real data');
    },
  });
}

export function useDeleteBoardMutation(userId: string | null): UseMutationResult<void, BoardError, string, BoardMutationContext> {
  const queryClient = useQueryClient();

  return useMutation<void, BoardError, string, BoardMutationContext>({
    mutationFn: async (boardId: string): Promise<void> => {
      console.log('🗑️ MUTATION: Deleting board in Firebase...', boardId.slice(-4));
      await enhancedBoardService.deleteBoard(boardId);
      console.log('✅ MUTATION: Board deleted in Firebase');
    },

    onMutate: async (boardId: string): Promise<BoardMutationContext> => {
      if (!userId) throw new BoardError('User ID required', 'MISSING_USER_ID');

      const queryKey = queryKeys.boards.all(userId);
      await queryClient.cancelQueries({ queryKey });

      const previousBoards = queryClient.getQueryData<Board[]>(queryKey);

      if (previousBoards) {
        const updatedBoards = previousBoards.filter(board => board.id !== boardId);
        queryClient.setQueryData<Board[]>(queryKey, updatedBoards);

        const cacheKey = queryKeys.boards.cachePath(userId);
        await setCache(cacheKey, updatedBoards);

        console.log('⚡ OPTIMISTIC: Board deleted optimistically');
      }

      return { previousBoards: previousBoards || [] };
    },

    onSuccess: async (data, boardId) => {
      if (!userId) return;

      const cacheInvalidationPromises = [
        invalidateCache(`board-${boardId}`),
        invalidateCache(`board-${boardId}-lists`),
        invalidateCache(`${boardId}-*-tasks`),
        invalidateCache(`${boardId}-*-comments`),
      ];

      await Promise.allSettled(cacheInvalidationPromises);
      console.log('✅ MUTATION: Board deleted and caches cleared');
    },

    onError: async (error, boardId, context) => {
      if (!userId || !context?.previousBoards) return;

      const queryKey = queryKeys.boards.all(userId);
      const cacheKey = queryKeys.boards.cachePath(userId);

      queryClient.setQueryData<Board[]>(queryKey, context.previousBoards);
      await setCache(cacheKey, context.previousBoards);

      console.log('🔄 REVERT: Optimistic board deletion reverted');
      console.error('❌ MUTATION: Board deletion failed:', error.message);
    },
  });
}

export function useArchiveBoardMutation(userId: string | null): UseMutationResult<Board, BoardError, string, BoardMutationContext> {
  const queryClient = useQueryClient();

  return useMutation<Board, BoardError, string, BoardMutationContext>({
    mutationFn: async (boardId: string): Promise<Board> => {
      console.log('📦 MUTATION: Archiving board in Firebase...', boardId.slice(-4));
      
      const updates: UpdateBoardData = { archivedAt: new Date() };
      await enhancedBoardService.updateBoard(boardId, updates);
      
      const archivedBoard = await enhancedBoardService.getBoardById(boardId);
      if (!archivedBoard) throw new BoardError('Failed to fetch archived board', 'BOARD_NOT_FOUND');
      
      console.log('✅ MUTATION: Board archived in Firebase:', archivedBoard.name);
      return archivedBoard;
    },

    onMutate: async (boardId: string): Promise<BoardMutationContext> => {
      if (!userId) {
        return { previousBoards: [] };
      }

      const queryKey = queryKeys.boards.all(userId);
      await queryClient.cancelQueries({ queryKey });

      const previousBoards = queryClient.getQueryData<Board[]>(queryKey);
      
      if (previousBoards) {
        const optimisticBoards = previousBoards.map(board =>
          board.id === boardId 
            ? { ...board, archivedAt: new Date(), updatedAt: new Date() }
            : board
        );

        queryClient.setQueryData<Board[]>(queryKey, optimisticBoards);

        const cacheKey = queryKeys.boards.cachePath(userId);
        await setCache(cacheKey, optimisticBoards);

        console.log('⚡ OPTIMISTIC: Board archived optimistically');
      }

      return { 
        previousBoards: previousBoards || [] 
      };
    },

    onError: async (error, boardId, context) => {
      if (!userId || !context?.previousBoards) return;

      const queryKey = queryKeys.boards.all(userId);
      const cacheKey = queryKeys.boards.cachePath(userId);

      queryClient.setQueryData<Board[]>(queryKey, context.previousBoards);
      await setCache(cacheKey, context.previousBoards);

      console.log('🔄 REVERT: Optimistic board archive reverted');
      console.error('❌ MUTATION: Board archive failed:', error.message);
    },

    onSuccess: (archivedBoard) => {
      console.log('✅ MUTATION: Board archived successfully:', archivedBoard.name);
    },

    onSettled: () => {
      console.log('🎯 MUTATION: Board archive settled, subscription will sync real data');
    },
  });
}

// ========================================================================
// ✅ ALL OTHER EXISTING UTILITIES REMAIN THE SAME
// ========================================================================

export function useBoardsData(userId: string | undefined): SimplifiedQueryResult<Board[]> {
  const queryResult = useBoardsQuery(userId);
  
  return {
    data: queryResult.data,
    loading: queryResult.isLoading,
    error: queryResult.error || null,
    isStale: queryResult.isStale,
    isFetching: queryResult.isFetching,
    isRefetching: queryResult.isRefetching,
    refetch: queryResult.refetch,
  };
}

export function useBoardsWithAnalytics(userId: string | undefined): Board[] {
  const { data: boards = [] } = useBoardsQuery(userId);
  
  return boards.filter(board => 
    board.evalConfigs && board.evalConfigs.length > 0
  );
}

export function useHasAnalyticsAccess(userId: string | undefined): boolean {
  const boardsWithAnalytics = useBoardsWithAnalytics(userId);
  return boardsWithAnalytics.length > 0;
}

export function useCanAccessAnalyticsFor(
  userId: string | undefined,
  evalType: string,
  evalCategory?: string,
  evalProvider?: string
): boolean {
  const boardsWithAnalytics = useBoardsWithAnalytics(userId);

  return boardsWithAnalytics.some(board => 
    board.evalConfigs?.some(config => {
      if (evalProvider && config.evalProvider) {
        return config.evalType === evalType &&
               config.evalCategory === evalCategory &&
               config.evalProvider === evalProvider;
      }
      
      if (evalCategory && !evalProvider) {
        if (config.evalCategory) {
          return config.evalType === evalType && config.evalCategory === evalCategory;
        }
        if (!config.evalCategory && config.includeAllSubItems) {
          return config.evalType === evalType;
        }
      }
      
      if (!evalCategory && !evalProvider) {
        return config.evalType === evalType;
      }
      
      if (config.includeAllSubItems && !config.evalCategory) {
        return config.evalType === evalType;
      }
      
      return false;
    })
  );
}

// ========================================================================
// ✅ ALL EXISTING CACHE MANAGEMENT UTILITIES REMAIN THE SAME
// ========================================================================

export function useClearBoardsCache() {
  const queryClient = useQueryClient();
  
  return async (userId: string) => {
    console.log('🧹 Clearing all boards cache for user:', userId.slice(-4));
    
    queryClient.removeQueries({ queryKey: queryKeys.boards.all(userId) });
    
    const cacheKey = queryKeys.boards.cachePath(userId);
    await invalidateCache(cacheKey);
    
    console.log('🧹 Boards cache cleared for user:', userId.slice(-4));
  };
}

export function useForceRefreshBoards() {
  const queryClient = useQueryClient();
  
  return async (userId: string) => {
    console.log('💪 Force refreshing boards for user:', userId.slice(-4));
    
    const cacheKey = queryKeys.boards.cachePath(userId);
    await invalidateCache(cacheKey);
    
    const queryKey = queryKeys.boards.all(userId);
    await queryClient.invalidateQueries({ 
      queryKey,
      exact: true,
      refetchType: 'active'
    });
    
    console.log('💪 Force refresh completed for user:', userId.slice(-4));
  };
}

export function usePrefetchBoards() {
  const queryClient = useQueryClient();

  return async (userId: string) => {
    if (!userId) return;

    const queryKey = queryKeys.boards.all(userId);
    const cacheKey = queryKeys.boards.cachePath(userId);

    const cached = await getCache(cacheKey);
    if (cached) {
      console.log('📦 Boards already cached, skipping prefetch');
      return;
    }

    await queryClient.prefetchQuery({
      queryKey,
      queryFn: async () => {
        const boards = await enhancedBoardService.getBoardsForUser(userId);
        await setCache(cacheKey, boards);
        return boards;
      },
      staleTime: Infinity,
    });

    console.log('🚀 Boards prefetched successfully');
  };
}

export function useBoardsQueryMetrics() {
  const queryClient = useQueryClient();

  return {
    getCacheStats: () => {
      const queryCache = queryClient.getQueryCache();
      const boardsQueries = queryCache.getAll().filter(query => 
        query.queryKey[0] === 'boards'
      );

      return {
        totalBoardsQueries: boardsQueries.length,
        freshQueries: boardsQueries.filter(q => q.state.status === 'success' && !q.isStale()).length,
        staleQueries: boardsQueries.filter(q => q.isStale()).length,
        loadingQueries: boardsQueries.filter(q => q.state.fetchStatus === 'fetching').length,
        errorQueries: boardsQueries.filter(q => q.state.status === 'error').length,
      };
    },

    clearBoardsCache: (userId: string) => {
      const clearCache = useClearBoardsCache();
      return clearCache(userId);
    },

    prefetchUserBoards: async (userId: string) => {
      const prefetch = usePrefetchBoards();
      await prefetch(userId);
    },

    forceRefresh: async (userId: string) => {
      const forceRefresh = useForceRefreshBoards();
      await forceRefresh(userId);
    },
  };
}

export default {
  useBoardsQuery,
  useBoardsData,
  useBoardsWithAnalytics,
  useHasAnalyticsAccess,
  useCanAccessAnalyticsFor,
  useCreateBoardMutation,
  useUpdateBoardMutation,
  useDeleteBoardMutation,
  useArchiveBoardMutation,
  usePrefetchBoards,
  useBoardsQueryMetrics,
  useClearBoardsCache,
  useForceRefreshBoards,
};
