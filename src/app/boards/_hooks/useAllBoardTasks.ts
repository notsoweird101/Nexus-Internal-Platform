// /hooks/useAllBoardTasks.ts - FIXED VERSION
import { useEffect } from 'react';
import { tasksStore } from '../_stores/tasksStore';

import { useBoards } from './useBoards';
import { useCurrentUserId } from '@/app/hooks/usePermissions';
import { useGlobalUserData } from '@/app/hooks/useGlobalUserData';

export function useAllBoardTasks(limitCount: number = 500) {

    const userId = useCurrentUserId();
    const { loading: userDataLoading } = useGlobalUserData();
  const { boards, loading: boardsLoading } = useBoards();
  
  const {
    allBoardTasks,
    allBoardTasksLoading,
    allBoardTasksError,
    isAllBoardTasksSubscriptionActive,
    ensureAllBoardTasksInitialized,
    refreshAllBoardTasks,
    updateBoardNames
  } = tasksStore();

  // ✅ FIXED: Include boards.length to trigger when boards load
  useEffect(() => {
    if (!userId || userDataLoading || boardsLoading || boards.length === 0) return;
    
    console.log('🚀 Attempting to initialize all board tasks for:', userId, 'with', boards.length, 'boards');
    ensureAllBoardTasksInitialized(userId, boards, limitCount);
  }, [userId, userDataLoading, boardsLoading, boards.length, ensureAllBoardTasksInitialized, limitCount]);

  // ✅ Board name updates (separate effect)
  useEffect(() => {
    if (!boardsLoading && boards.length > 0 && allBoardTasks.length > 0 && isAllBoardTasksSubscriptionActive) {
      updateBoardNames(boards);
    }
  }, [boards, boardsLoading, allBoardTasks.length, isAllBoardTasksSubscriptionActive, updateBoardNames]);

  return {
    allBoardTasks: allBoardTasks,
    isLoading: allBoardTasksLoading || userDataLoading || boardsLoading,
    error: allBoardTasksError
  };
}
