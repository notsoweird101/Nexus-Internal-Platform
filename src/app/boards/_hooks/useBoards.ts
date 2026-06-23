// /boards/_hooks/useBoards.ts
/**
 * PURPOSE: Clean interface using store auto-initialization (like task store)
 * STRATEGY: Trigger store initialization, no direct subscription management
 * GUARANTEE: All existing functionalities preserved, no breaking changes
 */

import { useMemo, useEffect, useCallback } from 'react';
import { 
  useCreateBoardMutation, 
  useUpdateBoardMutation, 
  useDeleteBoardMutation,
  useArchiveBoardMutation 
} from '../_queries/boards-queries';
import {
  // ✅ ALL EXISTING STABLE INDIVIDUAL SELECTORS (unchanged)
  useBoardsList,
  useBoardsLoading,
  useBoardsError,
  useSelectedBoardId,
  useIsCreateModalOpen,
  useHasAnalyticsAccess,
  useBoardsWithAnalytics,
  useLastFetch,
  useSubscriptionActive,
  
  // ✅ ALL EXISTING STABLE ACTION SELECTORS (unchanged)
  useSetBoards,
  useSetLoading,
  useSetError,
  useSetSelectedBoardId,
  useSetCreateModalOpen,
  useUpdateLastFetch,
  
  // ✅ ALL EXISTING STABLE COMPUTED SELECTORS (unchanged)
  useGetBoardsWithAnalytics,
  useGetHasAnalyticsAccess,
  useCanAccessAnalyticsFor,
  useGetPerformanceMetrics,
  
  // ✅ NEW SELECTORS for auto-initialization
  useEnsureBoardsInitialized,
  useRefreshBoardsData
} from '../_stores/boards-store';
import { useCurrentUserId } from '../../hooks/usePermissions';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';

import { 
  Board, 
  CreateBoardData, 
  UpdateBoardData 
} from '../_types/board.types';

export function useBoards() {
const userId = useCurrentUserId();
const { loading: userLoading } = useGlobalUserData();
  
  // ===================================================================
  // ✅ ALL EXISTING STABLE SELECTORS (unchanged)
  // ===================================================================
  
  // Data selectors
  const boards = useBoardsList();
  const storeLoading = useBoardsLoading();
  const storeError = useBoardsError();
  const selectedBoardId = useSelectedBoardId();
  const isCreateModalOpen = useIsCreateModalOpen();
  const hasAnalyticsAccess = useHasAnalyticsAccess();
  const boardsWithAnalytics = useBoardsWithAnalytics();
  const lastFetch = useLastFetch();
  const subscriptionActive = useSubscriptionActive();
  
  // Action selectors
  const setBoards = useSetBoards();
  const setLoading = useSetLoading();
  const setError = useSetError();
  const setSelectedBoardId = useSetSelectedBoardId();
  const setCreateModalOpen = useSetCreateModalOpen();
  const updateLastFetch = useUpdateLastFetch();
  
  // Computed selectors
  const getBoardsWithAnalytics = useGetBoardsWithAnalytics();
  const getHasAnalyticsAccess = useGetHasAnalyticsAccess();
  const canAccessAnalyticsFor = useCanAccessAnalyticsFor();
  const getPerformanceMetrics = useGetPerformanceMetrics();
  
  // ✅ NEW: Auto-initialization selectors
  const ensureBoardsInitialized = useEnsureBoardsInitialized();
  const refreshBoardsData = useRefreshBoardsData();
  
  // ===================================================================
  // ✅ AUTO-INITIALIZATION (like task store - no query usage)
  // ===================================================================
  
  useEffect(() => {
    if (!userId || userLoading) return;
    
    // ✅ TRIGGER STORE AUTO-INITIALIZATION (store handles deduplication)
    ensureBoardsInitialized(userId);
  }, [userId, userLoading, ensureBoardsInitialized]);

  // ===================================================================
  // ✅ ALL EXISTING MUTATIONS (unchanged)
  // ===================================================================
  
  const createBoardMutation = useCreateBoardMutation(userId);
  const updateBoardMutation = useUpdateBoardMutation(userId);
  const deleteBoardMutation = useDeleteBoardMutation(userId);
  const archiveBoardMutation = useArchiveBoardMutation(userId);

  // ===================================================================
  // ✅ ALL EXISTING COMPUTED VALUES (unchanged)
  // ===================================================================
  
  const computedBoardsWithAnalytics = useMemo(() => {
    return getBoardsWithAnalytics();
  }, [boards, getBoardsWithAnalytics]);

  const computedHasAnalyticsAccess = useMemo(() => {
    return getHasAnalyticsAccess();
  }, [boards, getHasAnalyticsAccess]);

  // ===================================================================
  // ✅ ALL EXISTING LOADING & ERROR STATE (unchanged)
  // ===================================================================
  
  const loading = useMemo(() => {
    if (userLoading) return true;
    if (!userId) return false;
    return storeLoading;
  }, [userLoading, userId, storeLoading]);

  const error = storeError;

  // ===================================================================
  // ✅ ALL EXISTING ACTIONS (unchanged)
  // ===================================================================

  const createBoard = async (data: CreateBoardData): Promise<string> => {
    try {
      const board = await createBoardMutation.mutateAsync({ data });
      return board.id;
    } catch (error) {
      throw error;
    }
  };

  const updateBoard = async (boardId: string, updates: UpdateBoardData): Promise<void> => {
    try {
      await updateBoardMutation.mutateAsync({ boardId, updates });
    } catch (error) {
      throw error;
    }
  };

  const archiveBoard = async (boardId: string): Promise<void> => {
    try {
      await archiveBoardMutation.mutateAsync(boardId);
    } catch (error) {
      throw error;
    }
  };

  const deleteBoard = async (boardId: string): Promise<void> => {
    try {
      await deleteBoardMutation.mutateAsync(boardId);
    } catch (error) {
      throw error;
    }
  };

  const selectBoard = (boardId: string | null): void => {
    setSelectedBoardId(boardId);
  };

  // ✅ UPDATED: Use store refresh instead of query refetch
  const refreshBoards = useCallback((): void => {
    if (!userId) return;
    
    console.log('🔄 Manual refresh requested');
    refreshBoardsData(userId);
  }, [userId, refreshBoardsData]);

  // ===================================================================
  // ✅ RETURN EXACT SAME INTERFACE (unchanged)
  // ===================================================================

  return {
    // Core data
    boards,
    loading,
    error,
    selectedBoardId,

    // Actions
    createBoard,
    updateBoard,
    archiveBoard,
    deleteBoard,
    selectBoard,
    refreshBoards,

    // Analytics
    boardsWithAnalytics: computedBoardsWithAnalytics,
    hasAnalyticsAccess: computedHasAnalyticsAccess,
    canAccessAnalyticsFor,

    // UI state
    isCreateModalOpen,
    setCreateModalOpen,

    // Performance data
    performanceMetrics: getPerformanceMetrics(),
    isStale: false, // Store manages real-time data
    isFetched: boards.length > 0,
    isBackgroundRefreshing: false, // Store handles background updates
    
    // Mutation states
    isCreating: createBoardMutation.isPending,
    isUpdating: updateBoardMutation.isPending,
    isDeleting: deleteBoardMutation.isPending,
    isArchiving: archiveBoardMutation.isPending,
  };
}

// ========================================================================
// ✅ ALL EXISTING SIMPLIFIED HOOKS (unchanged API)
// ========================================================================

export function useBoardsData() {
  const { boards, loading, error } = useBoards();
  return { boards, loading, error };
}

export function useBoardAnalytics() {
  const { 
    boardsWithAnalytics, 
    hasAnalyticsAccess, 
    canAccessAnalyticsFor,
    selectedBoardId 
  } = useBoards();
  
  const selectedBoardWithAnalytics = boardsWithAnalytics.find(
    board => board.id === selectedBoardId
  );
  
  return {
    boardsWithAnalytics,
    hasAnalyticsAccess,
    canAccessAnalyticsFor,
    selectedBoardWithAnalytics
  };
}

export function useBoardsPerformance() {
  const { performanceMetrics, isStale, isFetched, isBackgroundRefreshing } = useBoards();
  
  return {
    ...performanceMetrics,
    isStale,
    isFetched,
    isBackgroundRefreshing,
    cacheStatus: isFetched ? (isStale ? 'stale' : 'fresh') : 'loading',
    refreshStatus: isBackgroundRefreshing ? 'refreshing' : 'idle',
  };
}

export function useBoardsMutations() {
  const { isCreating, isUpdating, isDeleting, isArchiving } = useBoards();
  
  return {
    isCreating,
    isUpdating,
    isDeleting,
    isArchiving,
    isAnyMutating: isCreating || isUpdating || isDeleting || isArchiving,
  };
}

export default useBoards;
