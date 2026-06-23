// /hooks/useUserTasks.ts - UPDATED TO USE RBAC SYSTEM
import { useEffect } from 'react';
import { tasksStore } from '../_stores/tasksStore';
import { useCurrentUserId, useCurrentUserType } from '../../hooks/usePermissions';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { useBoards } from './useBoards';

export function useUserTasks(limitCount: number = 20) {
  // ✅ NEW: Use RBAC system for user data
  const userId = useCurrentUserId();
  const userType = useCurrentUserType();
  
  // ✅ NEW: Use global user data store
  const { getUser, loading: userDataLoading } = useGlobalUserData();
  const currentUser = userId ? getUser(userId) : null;
  
  // Keep existing boards hook
  const { boards, loading: boardsLoading } = useBoards();
  
  const {
    userTasks,
    userTasksLoading,
    userTasksError,
    hasMoreUserTasks,
    isUserTasksSubscriptionActive,
    ensureUserTasksInitialized,
    loadMoreUserTasks,
    refreshUserTasks,
    updateBoardNames,
    getPrioritizedUserTasks,
    getHighestPriorityUserTasks,
    getUpcomingUserTasks,
    getUserTasksByUrgency,
    getTaskUrgencyInfo,
    isTaskDueOrOverdue
  } = tasksStore();

  // Initialize user tasks when data is ready
  useEffect(() => {
    // Wait for all required data to be available
    if (!userId || !userType || userDataLoading || boardsLoading) {
      return;
    }

    // Handle empty boards case - don't initialize tasks if no boards exist
    if (boards.length === 0) {
      return;
    }

    ensureUserTasksInitialized(userId, boards, limitCount);
  }, [
    userId,
    userType,
    userDataLoading,
    boardsLoading,
    boards.length,
    currentUser?.name, // Include user name to ensure user data is loaded
    ensureUserTasksInitialized,
    limitCount
  ]);

  // Update board names for tasks
  useEffect(() => {
    if (!boardsLoading && boards.length > 0 && userTasks.length > 0 && isUserTasksSubscriptionActive) {
      updateBoardNames(boards);
    }
  }, [boards, boardsLoading, userTasks.length, isUserTasksSubscriptionActive, updateBoardNames]);

  // ✅ Enhanced loading state - considers both user data and boards
  // Loading is true only if data is still being fetched, NOT when boards are empty
  const isLoading = userDataLoading || boardsLoading || !userId || !userType;

  return {
    // Same interface as before - maintained for backward compatibility
    allTasks: getPrioritizedUserTasks(),
    highestPriorityTasks: getHighestPriorityUserTasks(),
    upcomingTasks: getUpcomingUserTasks(),
    isLoading,
    error: userTasksError,
    refetch: () => refreshUserTasks(),
    tasksCount: getPrioritizedUserTasks().length,
    upcomingTasksCount: getUpcomingUserTasks().length,
    hasMore: hasMoreUserTasks,
    loadMoreTasks: () => loadMoreUserTasks(),
    getTaskUrgencyInfo,
    isTaskDueOrOverdue,
    upcomingTasksByUrgency: getUserTasksByUrgency(),

    // ✅ NEW: Additional user context from RBAC system
    currentUser,
    userId,
    userType,
    
    // ✅ NEW: Debug info for development
    debugInfo: process.env.NODE_ENV === 'development' ? {
      hasUserId: !!userId,
      hasUserType: !!userType,
      hasCurrentUser: !!currentUser,
      userDataLoading,
      boardsLoading,
      userTasksLoading,
      boardsCount: boards.length,
      tasksCount: userTasks.length,
      isSubscriptionActive: isUserTasksSubscriptionActive
    } : undefined
  };
}
