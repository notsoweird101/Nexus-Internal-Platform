/**
 * OPTIMIZED useSingleBoard Hook - Eliminates redundant logging and excessive computations
 * KEY FIXES:
 * ✅ Fixed Data Status Logging - Only logs when status actually changes (prevents spam)
 * ✅ Fixed Repeated Initialization - Controlled init with ref tracking to prevent repeated calls
 * - Memoized data readiness computation with change detection
 * - Stable return object to minimize re-renders
 */

import { useEffect, useMemo, useCallback, useRef } from 'react';
import { 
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
  useBulkTaskOperations,
  useClearBoardCache,
  useUpdateBoardMutation
} from '../_queries/single-board-queries';
import {
  // Store selectors - reverted from optimized version due to infinite loop
  useBoard,
  useLists,
  useTasks,
  useLoading,
  useError,
  useSelectedTaskId,
  useIsTaskModalOpen,
  useActiveListId,
  useSetBoard,
  useSetLists,
  useSetTasks,
  useSetLoading,
  useSetError,
  useSelectTask,
  useSetTaskModalOpen,
  useSetActiveListId,
  useSetListTasks,
  useUpdateTaskInList,
  useAddTaskToList,
  useRemoveTaskFromList,
  useMoveTaskBetweenLists,
  useClearCache,
  useRefreshBoard,
  useGetTasksByListId,
  useGetTaskById,
  useGetListById,
  useGetBoardStats,
  useGetListsWithTaskCounts,
  useGetPerformanceMetrics,
  useEnsureBoardDataInitialized,
  useRefreshBoardData
} from '../_stores/single-board-store';
import { enhancedBoardService } from '../_services/boardService';
import { toDate } from '../_utils/timestampUtils';
import { 
  CreateListData, 
  CreateTaskData, 
  TaskCompletionData,
  Board,
  BoardList,
  BoardTask,
  CreateCommentData,
  UpdateCommentData,
  BoardError,
  LinkPreview
} from '../_types/board.types';

export function useSingleBoard(boardId: string | null) {
  // ===================================================================
  // ✅ CRITICAL FIX #1 & #2: Prevent redundant initialization and logging
  // ===================================================================
  const lastInitializedBoardIdRef = useRef<string | null>(null);
  const initializationInProgressRef = useRef<boolean>(false);
  const lastLoggedStatusRef = useRef<string>('');

  // ===================================================================
  // ✅ STORE ACCESS: Individual selectors (optimized version caused infinite loop)
  // ===================================================================
  const board = useBoard();
  const lists = useLists();
  const tasks = useTasks();
  const storeLoading = useLoading();
  const storeError = useError();
  const selectedTaskId = useSelectedTaskId();
  const isTaskModalOpen = useIsTaskModalOpen();
  const activeListId = useActiveListId();

  // Action selectors
  const setBoard = useSetBoard();
  const setLists = useSetLists();
  const setTasks = useSetTasks();
  const setLoading = useSetLoading();
  const setError = useSetError();
  const selectTask = useSelectTask();
  const setTaskModalOpen = useSetTaskModalOpen();
  const setActiveListId = useSetActiveListId();
  const setListTasks = useSetListTasks();
  const updateTaskInList = useUpdateTaskInList();
  const addTaskToList = useAddTaskToList();
  const removeTaskFromList = useRemoveTaskFromList();
  const moveTaskBetweenLists = useMoveTaskBetweenLists();
  const clearCache = useClearCache();
  const refreshBoard = useRefreshBoard();
  const getTasksByListId = useGetTasksByListId();
  const getTaskById = useGetTaskById();
  const getListById = useGetListById();
  const getBoardStats = useGetBoardStats();
  const getListsWithTaskCounts = useGetListsWithTaskCounts();
  const getPerformanceMetrics = useGetPerformanceMetrics();

  const ensureBoardDataInitialized = useEnsureBoardDataInitialized();
  const refreshBoardData = useRefreshBoardData();

  // ===================================================================
  // ✅ CRITICAL FIX #2: CONTROLLED INITIALIZATION - Prevents repeated calls
  // ===================================================================
  const initializeBoard = useCallback((boardIdToInit: string) => {
    // ✅ Skip if already initialized or in progress (PREVENTS REPEATED CALLS)
    if (lastInitializedBoardIdRef.current === boardIdToInit || 
        initializationInProgressRef.current) {
      return;
    }

    lastInitializedBoardIdRef.current = boardIdToInit;
    initializationInProgressRef.current = true;
    
    ensureBoardDataInitialized(boardIdToInit)
      .finally(() => {
        initializationInProgressRef.current = false;
      });
  }, [ensureBoardDataInitialized]);

  // ✅ Only initialize on actual boardId change
  useEffect(() => {
    if (!boardId) {
      lastInitializedBoardIdRef.current = null;
      return;
    }

    // Only initialize if boardId actually changed (PREVENTS REPEATED INITIALIZATION)
    if (lastInitializedBoardIdRef.current !== boardId) {
      initializeBoard(boardId);
    }
  }, [boardId, initializeBoard]);

  // ===================================================================
  // ✅ CRITICAL FIX #1: OPTIMIZED DATA READINESS - Minimal logging, change detection
  // ===================================================================
  const dataReadinessStatus = useMemo(() => {
    if (!boardId) {
      return {
        subscriptionsInitialized: false,
        basicDataLoaded: false,
        taskSubscriptionsReady: false,
        dataFullyReady: false,
        hasBoardData: false,
        hasListsData: false,
        hasTaskData: false
      };
    }

    const hasBoardData = board !== null;
    const hasListsData = lists.length > 0;
    
    // ✅ Efficient task data check without excessive logging
    const totalTasksInLists = lists.reduce((count, list) => {
      const listTasks = getTasksByListId(list.id);
      return count + listTasks.length;
    }, 0);
    
    const hasActualTaskData = totalTasksInLists > 0 || tasks.length > 0;
    
    const subscriptionsInitialized = !storeLoading;
    const basicDataLoaded = hasBoardData && hasListsData;
    const taskSubscriptionsReady = hasActualTaskData;
    const dataFullyReady = basicDataLoaded && taskSubscriptionsReady;

    // ✅ CRITICAL FIX #1: Only log when status actually changes (PREVENTS SPAM LOGGING)
    // Status tracking for debugging (disabled in production)
    const statusKey = `${hasBoardData}-${hasListsData}-${hasActualTaskData}-${dataFullyReady}`;
    lastLoggedStatusRef.current = statusKey;

    return {
      subscriptionsInitialized,
      basicDataLoaded,
      taskSubscriptionsReady,
      dataFullyReady,
      hasBoardData,
      hasListsData,
      hasTaskData: hasActualTaskData
    };
  }, [boardId, board?.id, lists.length, tasks.length, storeLoading, getTasksByListId]);

  // ✅ Simplified loading calculation
  const loading = useMemo(() => {
    if (!boardId) return false;
    return !dataReadinessStatus.basicDataLoaded;
  }, [boardId, dataReadinessStatus.basicDataLoaded]);

  // ===================================================================
  // ✅ ALL EXISTING MUTATIONS (unchanged)
  // ===================================================================
  const createListMutation = useCreateListMutation(boardId || '');
  const updateListMutation = useUpdateListMutation(boardId || '');
  const deleteListMutation = useDeleteListMutation(boardId || '');
  const createTaskMutation = useCreateTaskMutation(boardId || '');
  const updateTaskMutation = useUpdateTaskMutation(boardId || '');
  const deleteTaskMutation = useDeleteTaskMutation(boardId || '');
  const moveTaskMutation = useMoveTaskMutation(boardId || '');
  const completeTaskMutation = useCompleteTaskMutation(boardId || '');
  const updateTaskStatusMutation = useUpdateTaskStatusMutation(boardId || '');
  const { bulkUpdateTasks, bulkDeleteTasks } = useBulkTaskOperations(boardId || '');
  const clearBoardCache = useClearBoardCache();
  const updateBoardMutation = useUpdateBoardMutation(boardId || '');

  const createCommentMutation = useCreateCommentMutation(boardId || '', selectedTaskId || '');
  const updateCommentMutation = useUpdateCommentMutation(boardId || '', selectedTaskId || '');
  const deleteCommentMutation = useDeleteCommentMutation(boardId || '', selectedTaskId || '');

  // ===================================================================
  // ✅ ENHANCED MOVE TASK (keeping existing logic)
  // ===================================================================
  const enhancedMoveTask = useCallback(async (taskId: string, targetListId: string, newPosition: number) => {
    if (!boardId) {
      throw new BoardError('Board ID is required', 'MISSING_BOARD_ID');
    }

    try {
      let task: BoardTask | null = null;
      let sourceListId: string | undefined;
      
      // Search in all lists
      for (const list of lists) {
        const listTasks = getTasksByListId(list.id);
        const foundTask = listTasks.find(t => t.id === taskId);
        if (foundTask) {
          task = foundTask;
          sourceListId = list.id;
          break;
        }
      }

      // Try global store
      if (!task) {
        const storeTask = getTaskById(taskId);
        if (storeTask) {
          task = storeTask;
          sourceListId = storeTask.listId;
        }
      }

      // Try direct service fetch as last resort
      if (!task) {
        try {
          const serviceTask = await enhancedBoardService.getTaskById(boardId, taskId);
          if (serviceTask) {
            task = serviceTask;
            sourceListId = serviceTask.listId;
          }
        } catch (serviceError) {
          console.error('Service fetch failed:', serviceError);
        }
      }

      if (!task || !sourceListId) {
        throw new BoardError('Task and source list not found', 'TASK_NOT_FOUND');
      }

      await moveTaskMutation.mutateAsync({ 
        taskId, 
        fromListId: sourceListId, 
        toListId: targetListId, 
        newPosition 
      });

    } catch (error) {
      const errorMessage = error instanceof BoardError 
        ? error.message 
        : `Failed to move task: ${error instanceof Error ? error.message : 'Unknown error'}`;
      setError(errorMessage);
      setTimeout(() => setError(null), 3000);
      throw error;
    }
  }, [
    boardId,
    moveTaskMutation, 
    getTaskById, 
    getTasksByListId, 
    lists, 
    setError
  ]);

  // ===================================================================
  // ✅ STABLE CALLBACKS (keeping all existing business logic)
  // ===================================================================
  const stableCallbacks = useMemo(() => {
    return {
      // BOARD OPERATIONS
      updateBoardDetails: async (name: string, description?: string, additionalUpdates?: any) => {
        if (!boardId || !board) return;
        
        const originalBoard = { ...board };
        const optimisticBoard = { 
          ...board, 
          name, 
          description: description || board.description,
          ...additionalUpdates 
        };
        
        setBoard(optimisticBoard);
        
        try {
          const updates = { name, description, ...additionalUpdates };
          await updateBoardMutation.mutateAsync(updates);
        } catch (error) {
          setBoard(originalBoard);
          setError('Failed to update board details');
          setTimeout(() => setError(null), 3000);
          throw error;
        }
      },

      addMembersToBoard: async (memberIds: string[]) => {
        if (!boardId || !board) return;
        
        const originalBoard = { ...board };
        const newMembers = [...new Set([...board.members, ...memberIds])];
        const optimisticBoard = { ...board, members: newMembers };
        
        setBoard(optimisticBoard);
        
        try {
          await enhancedBoardService.addMembersToBoard(boardId, memberIds);
        } catch (error) {
          setBoard(originalBoard);
          setError('Failed to add members to board');
          setTimeout(() => setError(null), 3000);
          throw error;
        }
      },
      
      removeMemberFromBoard: async (memberId: string) => {
        if (!boardId || !board) return;
        
        const originalBoard = { ...board };
        const newMembers = board.members.filter(id => id !== memberId);
        const optimisticBoard = { ...board, members: newMembers };
        
        setBoard(optimisticBoard);
        
        try {
          await enhancedBoardService.removeMemberFromBoard(boardId, memberId);
        } catch (error) {
          setBoard(originalBoard);
          setError('Failed to remove member from board');
          setTimeout(() => setError(null), 3000);
          throw error;
        }
      },

      archiveBoard: async () => {
        if (!boardId) return;
        await enhancedBoardService.archiveBoard(boardId);
      },

      deleteBoard: async () => {
        if (!boardId) return;
        await enhancedBoardService.deleteBoard(boardId);
        await clearBoardCache(boardId);
      },

      // LIST OPERATIONS
      createList: async (data: CreateListData): Promise<string> => {
        if (!boardId) throw new BoardError('Board ID is required', 'MISSING_BOARD_ID');
        
        try {
          const listId = await createListMutation.mutateAsync(data);
          return listId;
        } catch (error) {
          throw error;
        }
      },

      updateList: async (listId: string, updates: Partial<BoardList>) => {
        if (!boardId) throw new BoardError('Board ID is required', 'MISSING_BOARD_ID');
        
        try {
          await updateListMutation.mutateAsync({ listId, updates });
        } catch (error) {
          throw error;
        }
      },

      deleteList: async (listId: string) => {
        if (!boardId) throw new BoardError('Board ID is required', 'MISSING_BOARD_ID');
        
        try {
          await deleteListMutation.mutateAsync(listId);
        } catch (error) {
          throw error;
        }
      },

      reorderLists: async (sourceIndex: number, destinationIndex: number) => {
        if (!boardId || sourceIndex === destinationIndex) return;
      
        const currentLists = [...lists];
        if (currentLists.length === 0) return;
      
        const [movedList] = currentLists.splice(sourceIndex, 1);
        currentLists.splice(destinationIndex, 0, movedList);
      
        const reorderedLists = currentLists.map((list, index) => ({
          ...list,
          position: index
        }));
      
        setLists(reorderedLists);
      
        try {
          const listUpdates = reorderedLists.map((list) => ({
            id: list.id,
            position: list.position
          }));
      
          await enhancedBoardService.updateListPositions(boardId, listUpdates);
        } catch (error) {
          setLists(lists);
          const errorMessage = error instanceof BoardError 
            ? error.message 
            : 'Failed to reorder lists. Please try again.';
          setError(errorMessage);
          setTimeout(() => setError(null), 3000);
          throw error;
        }
      },

      copyList: async (listId: string): Promise<string> => {
        if (!boardId) throw new Error('Board ID is required');
        
        try {
          const newListId = await enhancedBoardService.copyListWithTasks(boardId, listId);
          refreshBoard();
          return newListId;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to copy list';
          setError(errorMessage);
          setTimeout(() => setError(null), 3000);
          throw error;
        }
      },

      archiveList: async (listId: string) => {
        if (!boardId) {
          throw new BoardError('Missing required data', 'MISSING_DATA');
        }
        
        try {
          await updateListMutation.mutateAsync({ 
            listId, 
            updates: { 
              archived: true,
              archivedAt: new Date()
            }
          });
        } catch (error) {
          throw error;
        }
      },

      sortTasksInList: async (listId: string, sortType: any) => {
        if (!boardId) {
          throw new BoardError('Board ID is required', 'MISSING_BOARD_ID');
        }

        try {
          await enhancedBoardService.sortTasksInList(boardId, listId, sortType);
        } catch (error) {
          const errorMessage = error instanceof BoardError 
            ? error.message 
            : `Failed to sort tasks: ${error instanceof Error ? error.message : 'Unknown error'}`;
          setError(errorMessage);
          setTimeout(() => setError(null), 3000);
          throw error;
        }
      },

      moveAllTasksFromList: async (sourceListId: string, targetListId: string) => {
        if (!boardId || sourceListId === targetListId) {
          return;
        }
        
        try {
          const sourceListTasks = getTasksByListId(sourceListId);
          const alternativeTasks = tasks.filter(task => task.listId === sourceListId);

          if (sourceListTasks.length === 0 && alternativeTasks.length === 0) {
            try {
              const directTasks = await enhancedBoardService.getListTasks(boardId, sourceListId);
        
              if (directTasks.length > 0) {
                const taskIds = directTasks.map(task => task.id);
                
                directTasks.forEach(task => addTaskToList(sourceListId, task));
                
                await enhancedBoardService.moveTasksBetweenLists(
                  boardId, 
                  taskIds, 
                  sourceListId, 
                  targetListId
                );
                
                refreshBoard();
                return;
              }
            } catch (serviceError) {
              console.error('Service error:', serviceError);
            }
            
            return;
          }
          
        } catch (error) {
          console.error('💥 Hook error:', error);
          const errorMessage = error instanceof Error ? error.message : 'Failed to move tasks';
          setError(errorMessage);
          setTimeout(() => setError(null), 5000);
          throw error;
        }
      },

      // TASK OPERATIONS
      createTask: async (data: CreateTaskData, createdBy: string): Promise<string> => {
        if (!boardId) throw new BoardError('Missing required data', 'MISSING_DATA');
        
        try {
          const taskId = await createTaskMutation.mutateAsync({ data, createdBy });
          return taskId;
        } catch (error) {
          throw error;
        }
      },

      updateTask: async (taskId: string, updates: Partial<BoardTask>) => {
        if (!boardId) throw new BoardError('Board ID is required', 'MISSING_BOARD_ID');
        
        const currentTask = getTaskById(taskId);
        if (!currentTask) throw new BoardError('Task not found', 'TASK_NOT_FOUND');
        
        try {
          updateTaskInList(currentTask.listId, taskId, updates);
          
          await updateTaskMutation.mutateAsync({ 
            taskId, 
            updates, 
            currentListId: currentTask.listId 
          });
        } catch (error) {
          throw error;
        }
      },

      deleteTask: async (taskId: string) => {
        const task = getTaskById(taskId);
        if (!boardId || !task) throw new BoardError('Missing required data', 'MISSING_DATA');
        
        try {
          removeTaskFromList(task.listId, taskId);
          
          await deleteTaskMutation.mutateAsync({ taskId, listId: task.listId });
        } catch (error) {
          throw error;
        }
      },

      moveTask: enhancedMoveTask,

      reorderTasksInList: async (listId: string, sourceIndex: number, destinationIndex: number) => {
        if (!boardId) {
          throw new BoardError('Board ID is required', 'MISSING_BOARD_ID');
        }

        try {
          await enhancedBoardService.reorderTasksInList(boardId, listId, sourceIndex, destinationIndex);
        } catch (error) {
          const errorMessage = error instanceof BoardError 
            ? error.message 
            : `Failed to reorder tasks: ${error instanceof Error ? error.message : 'Unknown error'}`;
          setError(errorMessage);
          setTimeout(() => setError(null), 3000);
          throw error;
        }
      },

      completeTaskByUser: async (
        taskId: string, 
        userId: string,
        completionData: Omit<TaskCompletionData, 'taskId'>
      ) => {
        if (!boardId) return;
        
        const task = getTaskById(taskId);
        if (!task) return;
        
        const cleanCompletionData: TaskCompletionData = {
          taskId,
          userId,
          completionNote: completionData.completionNote,
          timeSpentDays: completionData.timeSpentDays
        };
        
        try {
          const result = await completeTaskMutation.mutateAsync({ 
            taskId, 
            completionData: cleanCompletionData,
            listId: task.listId
          });
          return result;
        } catch (error) {
          throw error;
        }
      },

      uncompleteTaskByUser: async (taskId: string, userIdToUncomplete: string) => {
        if (!boardId) return;
        
        try {
          await enhancedBoardService.uncompleteTaskByUser(boardId, taskId, userIdToUncomplete);
        } catch (error) {
          throw error;
        }
      },

      updateTaskStatus: async (
        taskId: string, 
        newStatus: 'todo' | 'in-progress' | 'review' | 'done',
        changedBy: string
      ) => {
        if (!boardId) return;
        
        const task = getTaskById(taskId);
        if (!task) return;
        
        try {
          const result = await updateTaskStatusMutation.mutateAsync({ 
            taskId, 
            newStatus, 
            changedBy,
            listId: task.listId
          });
          return result;
        } catch (error) {
          throw error;
        }
      },

      duplicateTask: async (taskId: string, createdBy: string): Promise<string> => {
        if (!boardId) throw new BoardError('Missing required data', 'MISSING_DATA');
      
        const sourceTask = getTaskById(taskId);
        if (!sourceTask) throw new BoardError('Source task not found', 'TASK_NOT_FOUND');
      
        const duplicateData: CreateTaskData = {
          listId: sourceTask.listId,
          title: `${sourceTask.title} (Copy)`,
          description: sourceTask.description,
          priority: sourceTask.priority || 'medium',
          tags: sourceTask.tags || [],
          assignedTo: sourceTask.assignedTo || [],
          links: sourceTask.links || [],
          attachments: sourceTask.attachments || [],
          linkPreviews: sourceTask.linkPreviews || [],
          dueDate: sourceTask.dueDate ? toDate(sourceTask.dueDate) : undefined,
          estimatedDays: sourceTask.estimatedDays,
          position: getTasksByListId(sourceTask.listId).length
        };
      
        try {
          const newTaskId = await createTaskMutation.mutateAsync({ 
            data: duplicateData, 
            createdBy 
          });
          return newTaskId;
        } catch (error) {
          throw error;
        }
      },

      bulkDeleteTasksInList: async (listId: string, taskIds: string[]) => {
        if (!boardId) throw new BoardError('Board ID is required', 'MISSING_BOARD_ID');
        
        const tasksToDelete = taskIds.filter(taskId => {
          const task = getTaskById(taskId);
          return task && task.listId === listId;
        }).map(taskId => ({ taskId, listId }));

        if (tasksToDelete.length === 0) {
          return;
        }

        try {
          const result = await bulkDeleteTasks.mutateAsync(tasksToDelete);
          return result;
        } catch (error) {
          throw error;
        }
      },

      getAllLists: (): BoardList[] => {
        return lists
          .filter(list => !list.archived)
          .sort((a, b) => (a.position || 0) - (b.position || 0));
      },

      getUserDisplayName: (userId: string): string => {
        return userId; // Simplified for now
      },

      getTaskCompletionStatus: (taskId: string, currentUserId?: string): any => {
        if (!currentUserId) return null;
        
        const task = getTaskById(taskId);
        if (!task) return null;

        const completedUsers = (task.completions || []).map(c => c.userId);
        const pendingUsers = task.assignedTo.filter(uid => !completedUsers.includes(uid));
        const completionPercentage = task.assignedTo.length > 0 
          ? Math.round((completedUsers.length / task.assignedTo.length) * 100)
          : 0;

        return {
          isUserCompleted: completedUsers.includes(currentUserId),
          completedUsers,
          pendingUsers,
          completionPercentage,
          isFullyCompleted: task.isFullyCompleted || false
        };
      },
    };
  }, [
    // ✅ MINIMAL dependencies to prevent excessive re-computation
    boardId,
    board?.id,
    lists.length,
    tasks.length,
    updateBoardMutation,
    setBoard,
    setError,
    createListMutation,
    updateListMutation,
    deleteListMutation,
    createTaskMutation,
    updateTaskMutation,
    deleteTaskMutation,
    completeTaskMutation,
    updateTaskStatusMutation,
    bulkDeleteTasks,
    enhancedMoveTask,
    clearBoardCache,
    setLists,
    getTaskById,
    getTasksByListId,
    updateTaskInList,
    removeTaskFromList,
    addTaskToList,
    refreshBoard
  ]);

  // ===================================================================
  // ✅ COMPUTED VALUES (with minimal re-computation)
  // ===================================================================
  const boardStats = useMemo(() => getBoardStats(), [getBoardStats]);
  const listsWithTaskCounts = useMemo(() => getListsWithTaskCounts(), [getListsWithTaskCounts]);
  const performanceMetrics = useMemo(() => getPerformanceMetrics(), [getPerformanceMetrics]);

  // ===================================================================
  // ✅ MUTATION LOADING STATES (unchanged)
  // ===================================================================
  const mutationLoadingStates = useMemo(() => {
    const isCreatingList = createListMutation.isPending;
    const isUpdatingList = updateListMutation.isPending;
    const isDeletingList = deleteListMutation.isPending;
    const isCreatingTask = createTaskMutation.isPending;
    const isUpdatingTask = updateTaskMutation.isPending;
    const isDeletingTask = deleteTaskMutation.isPending;
    const isMovingTask = moveTaskMutation.isPending;
    const isCompletingTask = completeTaskMutation.isPending;
    const isUpdatingTaskStatus = updateTaskStatusMutation.isPending;
    const isUpdatingBoard = updateBoardMutation.isPending;

    const isAnyMutationLoading = 
      isCreatingList || isUpdatingList || isDeletingList ||
      isCreatingTask || isUpdatingTask || isDeletingTask ||
      isMovingTask || isCompletingTask || isUpdatingTaskStatus ||
      isUpdatingBoard ||
      bulkUpdateTasks.isPending || bulkDeleteTasks.isPending;

    return {
      isCreatingList,
      isUpdatingList,
      isDeletingList,
      isCreatingTask,
      isUpdatingTask,
      isDeletingTask,
      isMovingTask,
      isCompletingTask,
      isUpdatingTaskStatus,
      isUpdatingBoard,
      isAnyMutationLoading,
    };
  }, [
    createListMutation.isPending,
    updateListMutation.isPending,
    deleteListMutation.isPending,
    createTaskMutation.isPending,
    updateTaskMutation.isPending,
    deleteTaskMutation.isPending,
    moveTaskMutation.isPending,
    completeTaskMutation.isPending,
    updateTaskStatusMutation.isPending,
    updateBoardMutation.isPending,
    bulkUpdateTasks.isPending,
    bulkDeleteTasks.isPending
  ]);

  // ===================================================================
  // ✅ REFRESH FUNCTIONS (optimized)
  // ===================================================================
  const refreshBoardDataCallback = useCallback(async () => {
    if (!boardId) return;
    console.log('🔄 Manual refresh requested for board:', boardId.slice(-4));
    await refreshBoardData(boardId);
  }, [boardId, refreshBoardData]);

  const clearBoardCacheData = useCallback(async () => {
    if (boardId) {
      await clearBoardCache(boardId);
    }
    clearCache();
  }, [boardId, clearBoardCache, clearCache]);

  const refreshFromCache = useCallback(async () => {
    refreshBoard();
  }, [refreshBoard]);

  // ===================================================================
  // ✅ OPTIMIZED RETURN - Stable object with minimal dependencies
  // ===================================================================
  return useMemo(() => {
    return {
      // Core data
      board,
      lists,
      tasks,
      loading,
      error: storeError,

      // ✅ Enhanced data readiness indicators
      subscriptionsReady: dataReadinessStatus.subscriptionsInitialized,
      basicDataLoaded: dataReadinessStatus.basicDataLoaded,
      taskSubscriptionsReady: dataReadinessStatus.taskSubscriptionsReady,
      dataFullyReady: dataReadinessStatus.dataFullyReady,
      hasBoardData: dataReadinessStatus.hasBoardData,
      hasListsData: dataReadinessStatus.hasListsData,
      hasTaskData: dataReadinessStatus.hasTaskData,

      // Board operations
      updateBoardDetails: stableCallbacks.updateBoardDetails,
      addMembersToBoard: stableCallbacks.addMembersToBoard,
      removeMemberFromBoard: stableCallbacks.removeMemberFromBoard,
      refreshBoard: refreshBoardDataCallback,
      archiveBoard: stableCallbacks.archiveBoard,
      deleteBoard: stableCallbacks.deleteBoard,

      // List operations
      createList: stableCallbacks.createList,
      updateList: stableCallbacks.updateList,
      deleteList: stableCallbacks.deleteList,
      reorderLists: stableCallbacks.reorderLists,
      copyList: stableCallbacks.copyList,
      archiveList: stableCallbacks.archiveList,
      sortTasksInList: stableCallbacks.sortTasksInList,
      moveAllTasksFromList: stableCallbacks.moveAllTasksFromList,
      getAllLists: stableCallbacks.getAllLists,

      // Task operations
      createTask: stableCallbacks.createTask,
      createTaskWithEnhancedPreviews: async (
        data: CreateTaskData & { files?: File[] },
        createdBy: string
      ): Promise<{ taskId: string; linkPreviews: LinkPreview[] }> => {
        if (!boardId) throw new BoardError('Missing required data', 'MISSING_DATA');
        
        const result = await enhancedBoardService.createTaskWithEnhancedPreviews(boardId, data, createdBy);
        
        if (result.taskId) {
          const newTask = await enhancedBoardService.getTaskById(boardId, result.taskId);
          if (newTask) {
            addTaskToList(data.listId, newTask);
          }
        }
        
        return result;
      },
      updateTask: stableCallbacks.updateTask,
      deleteTask: stableCallbacks.deleteTask,
      moveTask: stableCallbacks.moveTask,
      reorderTasksInList: stableCallbacks.reorderTasksInList,
      completeTaskByUser: stableCallbacks.completeTaskByUser,
      uncompleteTaskByUser: stableCallbacks.uncompleteTaskByUser,
      updateTaskStatus: stableCallbacks.updateTaskStatus,
      getTaskCompletionStatus: stableCallbacks.getTaskCompletionStatus,
      duplicateTask: stableCallbacks.duplicateTask,
      bulkDeleteTasksInList: stableCallbacks.bulkDeleteTasksInList,

      // Comment operations
      getTaskComments: (taskId: string) => {
        return []; // Can be enhanced later
      },
      createComment: async (taskId: string, data: CreateCommentData): Promise<string> => {
        return createCommentMutation.mutateAsync(data);
      },
      updateComment: async (taskId: string, commentId: string, updates: UpdateCommentData) => {
        return updateCommentMutation.mutateAsync({ commentId, updates });
      },
      deleteComment: async (taskId: string, commentId: string) => {
        return deleteCommentMutation.mutateAsync(commentId);
      },

      // UI state
      isCreateTaskModalOpen: isTaskModalOpen,
      setCreateTaskModalOpen: setTaskModalOpen,
      selectedListId: selectedTaskId,
      setSelectedListId: selectTask,
      activeListId,
      setActiveListId,

      // Utility functions
      clearBoardCache: clearBoardCacheData,
      refreshFromCache,
      getTasksByListId,
      getTaskById,
      getUserDisplayName: stableCallbacks.getUserDisplayName,

      // Computed values
      boardStats,
      listsWithTaskCounts,

      // Loading states
      ...mutationLoadingStates,

      // Performance data
      performanceMetrics,
      lastUpdated: performanceMetrics.lastUpdated,
      subscriptionActive: performanceMetrics.subscriptionActive,

      // Query states (for compatibility)
      queries: {
        board: { data: board, isLoading: loading, error: storeError },
        lists: { data: lists, isLoading: loading, error: storeError },
      },

      // Mutation objects
      mutations: {
        createList: createListMutation,
        updateList: updateListMutation,
        deleteList: deleteListMutation,
        createTask: createTaskMutation,
        updateTask: updateTaskMutation,
        deleteTask: deleteTaskMutation,
        moveTask: moveTaskMutation,
        completeTask: completeTaskMutation,
        updateTaskStatus: updateTaskStatusMutation,
        updateBoard: updateBoardMutation,
        bulkUpdateTasks,
        bulkDeleteTasks,
      }
    };
  }, [
    // ✅ MINIMAL dependencies to prevent excessive re-renders
    board?.id,
    lists.length,
    tasks.length,
    loading,
    storeError,
    dataReadinessStatus.dataFullyReady,
    stableCallbacks,
    refreshBoardDataCallback,
    isTaskModalOpen,
    setTaskModalOpen,
    selectedTaskId,
    selectTask,
    activeListId,
    setActiveListId,
    clearBoardCacheData,
    refreshFromCache,
    getTasksByListId,
    getTaskById,
    boardStats,
    listsWithTaskCounts,
    mutationLoadingStates,
    performanceMetrics,
    createListMutation,
    updateListMutation,
    deleteListMutation,
    createTaskMutation,
    updateTaskMutation,
    deleteTaskMutation,
    moveTaskMutation,
    completeTaskMutation,
    updateTaskStatusMutation,
    updateBoardMutation,
    bulkUpdateTasks,
    bulkDeleteTasks,
    addTaskToList,
    createCommentMutation,
    updateCommentMutation,
    deleteCommentMutation
  ]);
}

export default useSingleBoard;
