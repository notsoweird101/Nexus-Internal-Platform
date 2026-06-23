// /boards/_stores/single-board-store.ts - COMPLETE UPDATED VERSION WITH ALL FIXES
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { persist } from 'zustand/middleware';
import { DocumentSnapshot } from 'firebase/firestore';
import { enhancedBoardService } from '../_services/boardService';
import { getCache, setCache, invalidateCache } from '../../utils/cacheManager';
import { useRBACStore } from '../../stores/rbac-store';
import { 
  Board, 
  BoardList, 
  BoardTask, 
  SingleBoardStoreState,
  TaskCompletionStatus 
} from '../_types/board.types';

// ────────────────────────────────────────────────────────────
// ✅ FIXED INTERFACES WITH PROPER TYPING
// ────────────────────────────────────────────────────────────
interface ListPaginationState {
  lastDoc?: DocumentSnapshot; // ✅ Keep as optional DocumentSnapshot
  hasMore: boolean;
  loading: boolean;
  pageSize: number;
  initialized: boolean;
}

// ✅ NEW: List data status tracking
interface ListDataStatus {
  subscriptionActive: boolean;
  initialDataLoaded: boolean;
  taskCount: number;
}

interface SingleBoardStoreActions {
  // Core data setters
  setBoard: (board: Board | null) => void;
  setLists: (lists: BoardList[]) => void;
  setTasks: (tasks: BoardTask[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  
  // List-specific task management
  setListTasks: (listId: string, tasks: BoardTask[]) => void;
  updateTaskInList: (listId: string, taskId: string, updates: Partial<BoardTask>) => void;
  addTaskToList: (listId: string, task: BoardTask) => void;
  removeTaskFromList: (listId: string, taskId: string) => void;
  moveTaskBetweenLists: (taskId: string, fromListId: string, toListId: string) => void;
  
  // Pagination methods
  loadMoreTasks: (listId: string) => Promise<void>;
  resetPagination: (listId: string) => void;
  initializePagination: (listId: string) => void;
  getPaginationState: (listId: string) => ListPaginationState | undefined;
  
  // ✅ NEW: Enhanced loading state methods
  markListDataReady: (listId: string, taskCount: number) => void;
  getIsFullyReady: () => boolean;
  getIsListContentReady: (listId: string) => boolean;
  
  // UI state management
  selectTask: (taskId: string | null) => void;
  setTaskModalOpen: (open: boolean) => void;
  setDraggedTask: (task: BoardTask | null) => void;
  setActiveListId: (listId: string | null) => void;
  resetStuckLoadingState: () => void;
  debugTaskState: () => any;
  forceTaskRefresh: (boardId: string) => Promise<void>;
  
  // Board initialization and subscriptions
  ensureBoardDataInitialized: (boardId: string) => Promise<void>;
  startBoardSubscriptions: (boardId: string) => void;
  stopBoardSubscriptions: () => void;
  refreshBoardData: (boardId: string) => Promise<void>;
  updateTaskSubscriptions: (boardId: string, lists: BoardList[]) => void;
  
  // Cache management
  clearCache: () => void;
  refreshBoard: () => void;
  updateLastUpdated: () => void;
  setSubscriptionActive: (active: boolean) => void;
  invalidateListCache: (listId: string) => void;
  
  // Computed getters
  getTasksByListId: (listId: string) => BoardTask[];
  getTaskById: (taskId: string) => BoardTask | undefined;
  getListById: (listId: string) => BoardList | undefined;
  getBoardStats: () => {
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    todoTasks: number;
    overdueTasksCount: number;
  };
  getListsWithTaskCounts: () => (BoardList & { taskCount: number; completedTaskCount: number })[];
  getTaskCompletionStatus: (taskId: string, userId?: string) => TaskCompletionStatus | null;
  getListStats: (listId: string) => {
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    todoTasks: number;
    completionRate: number;
  };
  getPerformanceMetrics: () => {
    lastUpdated: Date | null;
    subscriptionActive: boolean;
    cacheSize: number;
    taskCount: number;
    listCount: number;
    activeListId: string | null;
  };
}

type EnhancedSingleBoardStore = SingleBoardStoreState & SingleBoardStoreActions & {
  activeListId: string | null;
  listCacheTimestamps: Record<string, Date>;
  currentBoardId: string | null;
  pagination: Record<string, ListPaginationState>;
  
  // ✅ NEW: Enhanced loading state properties
  isContentReady: boolean;
  isDataStabilized: boolean;
  listDataStatus: Record<string, ListDataStatus>;
};

// ────────────────────────────────────────────────────────────
// GLOBAL SUBSCRIPTION MANAGEMENT
// ────────────────────────────────────────────────────────────
let boardSubscription: (() => void) | null = null;
let listsSubscription: (() => void) | null = null;
let taskSubscriptions = new Map<string, () => void>();
let currentBoardId: string | null = null;
let lastInitCall: { boardId: string; timestamp: number } | null = null;
let isUpdatingSubscriptions = false;

export const useSingleBoardStore = create<EnhancedSingleBoardStore>()(
  subscribeWithSelector(
    immer(
      persist(
        (set, get) => {
          // ✅ CRITICAL FIX: Capture the set function for async operations
          const setStore = set;
          
          return {
            // ── INITIAL STATE ────────────────────────
            board: null,
            lists: [],
            tasks: [],
            loading: true,
            error: null,
            selectedTaskId: null,
            isTaskModalOpen: false,
            draggedTask: null,
            lastUpdated: null,
            subscriptionActive: false,
            activeListId: null,
            listCacheTimestamps: {},
            currentBoardId: null,
            pagination: {},
            
            // ✅ NEW: Enhanced loading state
            isContentReady: false,
            isDataStabilized: false,
            listDataStatus: {},

            // ✅ PRIORITY 1: Enhanced loading state methods
markListDataReady: (listId: string, taskCount: number) => {
  set(state => {
    if (!state.listDataStatus[listId]) {
      state.listDataStatus[listId] = {
        subscriptionActive: false,
        initialDataLoaded: false,
        taskCount: 0
      };
    }
    
    state.listDataStatus[listId].initialDataLoaded = true;
    state.listDataStatus[listId].taskCount = taskCount;
    
    // ✅ IMPROVED: More robust readiness detection
    const allListsReady = state.lists.every(list => {
      const status = state.listDataStatus[list.id];
      return status?.initialDataLoaded === true;
    });
    
    const wasContentReady = state.isContentReady;
    state.isContentReady = allListsReady && state.board !== null && !state.loading;
    
    // Add stabilization delay using captured setStore
// In markListDataReady method, replace the setTimeout section:
if (state.isContentReady && !wasContentReady && !state.isDataStabilized) {
  // ✅ Check if board is completely empty
  const totalTasks = state.lists.reduce((sum, list) => {
    const status = state.listDataStatus[list.id];
    return sum + (status?.taskCount || 0);
  }, 0);
  
  if (totalTasks === 0) {
    // ✅ No stabilization delay for empty boards
    console.log('⚡ Skipping stabilization delay - board is empty');
    state.isDataStabilized = true;
  } else {
    // ✅ Normal delay for boards with tasks
    setTimeout(() => {
      setStore(state => {
        state.isDataStabilized = true;
      });
    }, 500);
  }
}

    
    // ✅ ENHANCED LOGGING: Include empty list info
    console.log('🔍 LIST DATA READY:', {
      listId: listId.slice(-4),
      taskCount,
      isEmpty: taskCount === 0,
      allListsReady,
      isContentReady: state.isContentReady,
      isDataStabilized: state.isDataStabilized
    });
  });
},


            getIsFullyReady: () => {
              const { isContentReady, isDataStabilized } = get();
              return isContentReady && isDataStabilized;
            },

            getIsListContentReady: (listId: string) => {
              const { listDataStatus, isDataStabilized } = get();
              const status = listDataStatus[listId];
              return status?.initialDataLoaded === true && isDataStabilized;
            },

            // ✅ CACHE-INTEGRATED INITIALIZATION (keeping existing logic)
            ensureBoardDataInitialized: async (boardId: string) => {
              // Cooldown prevention
              const now = Date.now();
              if (lastInitCall && 
                  lastInitCall.boardId === boardId && 
                  (now - lastInitCall.timestamp) < 100) {
                console.log('⏳ INIT: Skipping rapid repeated call for:', boardId.slice(-4));
                return;
              }
              
              lastInitCall = { boardId, timestamp: now };
              
              console.log('🔍 INIT: Starting cache-integrated initialization', { 
                boardId: boardId.slice(-4)
              });
              
              const { 
                board, 
                lists, 
                subscriptionActive, 
                currentBoardId,
                loading 
              } = get();
              
              // Enhanced deduplication check
              if (board && 
                  lists.length >= 0 && 
                  currentBoardId === boardId && 
                  subscriptionActive &&
                  !loading) {
                console.log('♻️ INIT: Board data already initialized for:', boardId.slice(-4));
                return;
              }
              
              // Reset stuck loading state
              if (loading) {
                const now = Date.now();
                const lastUpdate = get().lastUpdated?.getTime() || 0;
                const timeSinceLastUpdate = now - lastUpdate;
                
                if (timeSinceLastUpdate > 5000) {
                  console.log('🚨 INIT: Resetting stuck loading state (stuck for', timeSinceLastUpdate, 'ms)');
                  set(state => {
                    state.loading = false;
                    state.error = null;
                  });
                } else {
                  console.log('⏳ INIT: Board initialization already in progress');
                  return;
                }
              }

              try {
                set(state => {
                  state.loading = true;
                  state.error = null;
                  state.currentBoardId = boardId;
                  state.lastUpdated = new Date();
                  // ✅ Reset enhanced loading states
                  state.isContentReady = false;
                  state.isDataStabilized = false;
                  state.listDataStatus = {};
                });

                // ✅ CACHE-FIRST STRATEGY: Load from cache immediately
                const [cachedBoard, cachedLists] = await Promise.all([
                  getCache(`board:${boardId}`),
                  getCache(`lists:${boardId}`)
                ]);

                if (cachedBoard && cachedLists) {
                  console.log('🎯 CACHE: Loading board from IndexedDB');
                  
                  set(state => {
                    state.board = cachedBoard;
                    state.lists = cachedLists;
                    state.loading = false;
                    state.lastUpdated = new Date();
                  });

                  // Start real-time subscriptions immediately
                  get().startBoardSubscriptions(boardId);

                  // Background refresh from server (non-blocking)
                  setTimeout(async () => {
                    try {
                      const [freshBoard, freshLists] = await Promise.all([
                        enhancedBoardService.getBoardById(boardId, { source: 'server' }),
                        enhancedBoardService.getBoardLists(boardId, { source: 'server' })
                      ]);

                      if (freshBoard) {
                        console.log('🔄 BACKGROUND: Refreshed data from server');
                        set(state => {
                          state.board = freshBoard;
                          state.lists = freshLists || [];
                          state.lastUpdated = new Date();
                        });
                      }
                    } catch (error) {
                      console.warn('⚠️ Background refresh failed:', error);
                    }
                  }, 500);

                  return; // Exit early with cached data
                }

                // Fallback: Fresh fetch if no cache
                console.log('📡 INIT: Cache miss, fetching from Firebase');
                
                const [boardData, listsData] = await Promise.all([
                  enhancedBoardService.getBoardById(boardId),
                  enhancedBoardService.getBoardLists(boardId)
                ]);

                if (!boardData) {
                  console.warn('⚠️ Board not found or access denied:', boardId.slice(-4));
                  set(state => {
                    state.board = null;
                    state.lists = [];
                    state.error = 'Board not found or you do not have access to it';
                    state.loading = false;
                    state.currentBoardId = null;
                  });
                  return; // Exit gracefully instead of throwing
                }

                console.log('💾 INIT: Setting board data in store...');
                set(state => {
                  state.board = boardData;
                  state.lists = listsData || [];
                  state.loading = false;
                  state.lastUpdated = new Date();
                  state.error = null;
                });

                get().startBoardSubscriptions(boardId);

              } catch (error) {
                console.error('❌ INIT: Board initialization failed:', error);
                
                set(state => {
                  state.error = error instanceof Error ? error.message : 'Failed to load board';
                  state.loading = false;
                  state.lastUpdated = new Date();
                });
              }
            },

            // ✅ UPDATED: Subscription management with server-side filtering
            startBoardSubscriptions: (boardId: string) => {
              console.log('🔔 SUB: Starting board subscriptions for:', boardId.slice(-4));
              
              if (boardSubscription && listsSubscription && currentBoardId === boardId) {
                console.log('♻️ SUB: Board subscriptions already exist');
                return;
              }

              // Clean up existing subscriptions
              get().stopBoardSubscriptions();

              console.log('🔔 SUB: Setting up Firebase listeners...');
              
              // Board subscription
              boardSubscription = enhancedBoardService.subscribeToBoardChanges(
                boardId,
                (updatedBoard: Board) => {
                  console.log('🔔 SUB: Board callback fired:', updatedBoard?.name || 'null');
                  if (!updatedBoard) return;
                  
                  set(state => {
                    state.board = updatedBoard;
                    state.lastUpdated = new Date();
                    state.error = null;
                  });
                }
              );

              // Lists subscription
              listsSubscription = enhancedBoardService.subscribeToBoardLists(
                boardId,
                (updatedLists: BoardList[]) => {
                  console.log('🔔 SUB: Lists callback fired:', updatedLists?.length || 0);
                  if (!updatedLists) return;
                  
                  set(state => {
                    state.lists = updatedLists;
                    state.lastUpdated = new Date();
                    state.error = null;
                  });
                  
                  console.log('✅ SUB: Lists state updated, setting up filtered task subscriptions...');
                  get().updateTaskSubscriptions(boardId, updatedLists);
                }
              );

              currentBoardId = boardId;
              set(state => {
                state.subscriptionActive = true;
              });

              // Initialize task subscriptions for current lists
              const currentLists = get().lists;
              if (currentLists.length > 0) {
                console.log('🔔 SUB: Setting up initial filtered task subscriptions for', currentLists.length, 'lists');
                get().updateTaskSubscriptions(boardId, currentLists);
              }

              console.log('✅ SUB: Board subscriptions started successfully');
            },

            // ✅ PRIORITY 2: UPDATED - Server-side filtered task subscriptions with list readiness tracking
// ✅ UPDATED: updateTaskSubscriptions with empty list handling
updateTaskSubscriptions: (boardId: string, lists: BoardList[]) => {
  if (isUpdatingSubscriptions) {
    console.log('⏳ TASK SUB: Already updating, skipping duplicate call');
    return;
  }

  isUpdatingSubscriptions = true;

  try {
    console.log('🔔 TASK SUB: Setting up server-filtered subscriptions for', lists.length, 'lists');
    
    // Clean up old task subscriptions
    taskSubscriptions.forEach((unsubscribe, listId) => {
      console.log('🔇 TASK SUB: Cleaning up subscription for list:', listId.slice(-4));
      try {
        unsubscribe();
      } catch (error) {
        console.warn('⚠️ TASK SUB: Error cleaning up subscription:', error);
      }
    });
    taskSubscriptions.clear();

    // Get RBAC permissions
    const rbacStore = useRBACStore.getState();
    const permissions = {
      canViewAll: rbacStore.canManageTask('view-all'),
      canViewOwn: rbacStore.canManageTask('view-own')
    };
    const userId = rbacStore.getCurrentUserId() ?? undefined;

    console.log('🔒 TASK SUB: Using permissions:', { 
      canViewAll: permissions.canViewAll, 
      canViewOwn: permissions.canViewOwn,
      userId: userId?.slice(-4) 
    });

    // Create server-filtered subscriptions for each list
    lists.forEach((list) => {
      console.log('🔔 TASK SUB: Creating filtered subscription for list:', list.name);
      
      // Initialize pagination for this list
      get().initializePagination(list.id);
      
      // ✅ NEW: Check if list is already empty and mark ready immediately
      const existingTasks = get().tasks.filter(task => task.listId === list.id);
      const isListCurrentlyEmpty = existingTasks.length === 0;
      
      // SERVER-SIDE FILTERED SUBSCRIPTION
      const taskUnsub = enhancedBoardService.subscribeToFilteredListTasks(
        boardId,
        list.id,
        userId || '',
        permissions,
        (filteredTasks: BoardTask[]) => {
          console.log('🔔 FILTERED SUB: Real-time update for list:', list.name, 'tasks:', filteredTasks.length);
          
          set(state => {
            console.log('💾 FILTERED SUB: Updating store state for list:', list.name);
            
            const otherTasks = state.tasks.filter(task => task.listId !== list.id);
            const allTasks = [...otherTasks, ...filteredTasks];
            
            state.tasks = allTasks;
            state.listCacheTimestamps[list.id] = new Date();
            state.lastUpdated = new Date();
            
            console.log('✅ FILTERED SUB: Store updated with server-filtered tasks');
          });
          
          // Mark list as ready with task count
          get().markListDataReady(list.id, filteredTasks.length);
        }
      );
      
      taskSubscriptions.set(list.id, taskUnsub);
      
      // ✅ CRITICAL FIX: Mark empty lists as ready immediately
      if (isListCurrentlyEmpty) {
        console.log('📝 EMPTY LIST: Marking empty list as ready immediately:', list.name);
        // Use setTimeout to ensure subscription is set up first
        setTimeout(() => {
          get().markListDataReady(list.id, 0);
        }, 100);
      }
    });
    
    console.log('✅ FILTERED SUB: All server-filtered subscriptions set up successfully');
    
  } catch (error) {
    console.error('❌ FILTERED SUB: Error setting up subscriptions:', error);
  } finally {
    isUpdatingSubscriptions = false;
  }
},


            // ✅ FIXED: Pagination methods with proper undefined handling
            initializePagination: (listId: string) => {
              set(state => {
                if (!state.pagination[listId]) {
                  state.pagination[listId] = {
                    hasMore: true,
                    loading: false,
                    pageSize: 10, // ✅ 10 tasks per batch
                    initialized: true
                  };
                  console.log('📄 PAGINATION: Initialized for list:', listId.slice(-4));
                }
              });
            },

            resetPagination: (listId: string) => {
              set(state => {
                if (state.pagination[listId]) {
                  state.pagination[listId] = {
                    hasMore: true,
                    loading: false,
                    pageSize: 10,
                    initialized: true
                  };
                  console.log('🔄 PAGINATION: Reset for list:', listId.slice(-4));
                }
              });
            },

            getPaginationState: (listId: string) => {
              return get().pagination[listId] || undefined; // ✅ Return undefined instead of null
            },

            // ✅ FIXED: Load more tasks with proper null/undefined handling
            loadMoreTasks: async (listId: string) => {
              const { pagination, currentBoardId } = get();
              const listPagination = pagination[listId];
              
              if (!listPagination?.hasMore || listPagination.loading || !currentBoardId) {
                console.log('⏭️ LOAD MORE: Skipping - no more tasks or already loading');
                return;
              }

              console.log('📄 LOAD MORE: Loading next batch for list:', listId.slice(-4));

              set(state => {
                if (state.pagination[listId]) {
                  state.pagination[listId].loading = true;
                }
              });

              try {
                // ✅ FIXED: Get RBAC permissions with null checks
                const rbacStore = useRBACStore.getState();
                const permissions = {
                  canViewAll: rbacStore.canManageTask('view-all'),
                  canViewOwn: rbacStore.canManageTask('view-own')
                };
                const userId = rbacStore.getCurrentUserId() ?? undefined; // ✅ Convert null to undefined

                // ✅ SERVER-SIDE FILTERED PAGINATION
                const result = await enhancedBoardService.getFilteredListTasks(
                  currentBoardId,
                  listId,
                  {
                    userId, // ✅ Already undefined, compatible with function signature
                    permissions,
                    limit: listPagination.pageSize,
                    startAfter: listPagination.lastDoc // ✅ Already undefined
                  }
                );

                set(state => {
                  // Remove old tasks for this list and append new ones
                  const otherTasks = state.tasks.filter(task => task.listId !== listId);
                  const existingTasks = state.tasks.filter(task => task.listId === listId);
                  
                  // Append new tasks to existing ones
                  state.tasks = [...otherTasks, ...existingTasks, ...result.tasks];
                  
                  // ✅ CRITICAL FIX: Handle nullable DocumentSnapshot properly
                  if (state.pagination[listId]) {
                    // Convert null to undefined for proper typing
                    const lastDocValue = result.lastDocument === null ? undefined : result.lastDocument;
                    
                    state.pagination[listId] = {
                      ...state.pagination[listId],
                      lastDoc: lastDocValue, // ✅ Now correctly typed as undefined
                      hasMore: result.hasMore,
                      loading: false
                    };
                  }

                  state.lastUpdated = new Date();
                });

                console.log('✅ LOAD MORE: Added', result.tasks.length, 'tasks, hasMore:', result.hasMore);

              } catch (error) {
                console.error('❌ LOAD MORE: Failed to load more tasks:', error);
                set(state => {
                  if (state.pagination[listId]) {
                    state.pagination[listId].loading = false;
                  }
                });
              }
            },

            // ── EXISTING METHODS (keeping all your existing logic) ─────────
            stopBoardSubscriptions: () => {
              if (boardSubscription) {
                console.log('🔇 Stopping board subscription');
                boardSubscription();
                boardSubscription = null;
              }

              if (listsSubscription) {
                console.log('🔇 Stopping lists subscription');
                listsSubscription();
                listsSubscription = null;
              }

              // Stop all task subscriptions
              taskSubscriptions.forEach((unsubscribe, listId) => {
                console.log('🔇 Stopping task subscription for list:', listId.slice(-4));
                unsubscribe();
              });
              taskSubscriptions.clear();

              currentBoardId = null;
              set(state => {
                state.subscriptionActive = false;
              });
            },

            refreshBoardData: async (boardId: string) => {
              // Clear cache first
              await Promise.all([
                invalidateCache(`board:${boardId}`),
                invalidateCache(`lists:${boardId}`)
              ]);
              
              set(state => {
                state.board = null;
                state.lists = [];
                state.tasks = [];
                state.subscriptionActive = false;
                state.currentBoardId = null;
                state.pagination = {}; // ✅ Reset pagination
                // ✅ Reset enhanced loading states
                state.isContentReady = false;
                state.isDataStabilized = false;
                state.listDataStatus = {};
              });
              
              get().stopBoardSubscriptions();
              await get().ensureBoardDataInitialized(boardId);
            },

            // ── ALL EXISTING DATA SETTERS (keeping exactly as you have them) ─────────
            setBoard: (board) => set((state) => {
              state.board = board;
              state.lastUpdated = new Date();
            }),

            setLists: (lists) => set((state) => {
              state.lists = lists;
              state.lastUpdated = new Date();
            }),

            setTasks: (tasks) => set((state) => {
              state.tasks = tasks;
              state.lastUpdated = new Date();
            }),

            setLoading: (loading) => set((state) => {
              state.loading = loading;
            }),

            setError: (error) => set((state) => {
              state.error = error;
            }),

            // ── LIST-SPECIFIC TASK MANAGEMENT (unchanged) ────
            setListTasks: (listId, newTasks) => set((state) => {
              state.tasks = state.tasks.filter(task => task.listId !== listId);
              state.tasks.push(...newTasks);
              state.listCacheTimestamps[listId] = new Date();
              state.lastUpdated = new Date();
            }),

            updateTaskInList: (listId, taskId, updates) => set((state) => {
              const updatedTasks = state.tasks.map(task => 
                task.id === taskId 
                  ? { ...task, ...updates }
                  : task
              );
              
              state.tasks = updatedTasks;
              state.listCacheTimestamps[listId] = new Date();
              state.lastUpdated = new Date();
            }),

            addTaskToList: (listId, task) => set((state) => {
              const updatedTasks = [...state.tasks, task];
              state.tasks = updatedTasks;
              state.listCacheTimestamps[listId] = new Date();
              state.lastUpdated = new Date();
            }),

            removeTaskFromList: (listId, taskId) => set((state) => {
              const updatedTasks = state.tasks.filter(task => task.id !== taskId);
              state.tasks = updatedTasks;
              state.listCacheTimestamps[listId] = new Date();
              state.lastUpdated = new Date();
            }),

            moveTaskBetweenLists: (taskId, fromListId, toListId) => set((state) => {
              const updatedTasks = state.tasks.map(task =>
                task.id === taskId
                  ? { ...task, listId: toListId }
                  : task
              );
              
              state.tasks = updatedTasks;
              state.listCacheTimestamps[fromListId] = new Date();
              state.listCacheTimestamps[toListId] = new Date();
              state.lastUpdated = new Date();
            }),

            // ── UI STATE MANAGEMENT (unchanged) ───────────
            selectTask: (taskId) => set((state) => {
              state.selectedTaskId = taskId;
            }),

            setTaskModalOpen: (open) => set((state) => {
              state.isTaskModalOpen = open;
              if (!open) {
                state.selectedTaskId = null;
              }
            }),

            setDraggedTask: (task) => set((state) => {
              state.draggedTask = task;
            }),

            setActiveListId: (listId) => set((state) => {
              state.activeListId = listId;
            }),

            resetStuckLoadingState: () => {
              console.log('🚨 EMERGENCY: Resetting stuck loading state');
              set(state => {
                state.loading = false;
                state.error = null;
                state.currentBoardId = null;
              });
            },

            debugTaskState: () => {
              const state = get();
              console.log('🔍 DEBUG: Store task state:', {
                totalTasks: state.tasks.length,
                tasksByList: state.lists.reduce((acc, list) => {
                  const listTasks = state.tasks.filter(t => t.listId === list.id);
                  acc[list.name] = listTasks.length;
                  return acc;
                }, {} as Record<string, number>),
                paginationStates: Object.keys(state.pagination).reduce((acc, listId) => {
                  const p = state.pagination[listId];
                  acc[listId.slice(-4)] = { hasMore: p.hasMore, loading: p.loading };
                  return acc;
                }, {} as Record<string, any>),
                lastUpdated: state.lastUpdated,
                subscriptionActive: state.subscriptionActive,
                // ✅ NEW: Enhanced state debugging
                isContentReady: state.isContentReady,
                isDataStabilized: state.isDataStabilized,
                listDataStatus: Object.keys(state.listDataStatus).reduce((acc, listId) => {
                  const status = state.listDataStatus[listId];
                  acc[listId.slice(-4)] = {
                    loaded: status.initialDataLoaded,
                    taskCount: status.taskCount
                  };
                  return acc;
                }, {} as Record<string, any>)
              });
              return state;
            },

            forceTaskRefresh: async (boardId: string) => {
              console.log('🔄 FORCE: Refreshing all task data for board:', boardId.slice(-4));
              
              const { lists } = get();
              
              for (const list of lists) {
                try {
                  // Reset pagination for this list
                  get().resetPagination(list.id);
                  
                  await invalidateCache(`tasks:${boardId}:${list.id}`);
                  
                  // Clear tasks for this list
                  set(state => {
                    state.tasks = state.tasks.filter(task => task.listId !== list.id);
                    state.listCacheTimestamps[list.id] = new Date();
                    state.lastUpdated = new Date();
                    // ✅ Reset list data status
                    if (state.listDataStatus[list.id]) {
                      state.listDataStatus[list.id].initialDataLoaded = false;
                      state.listDataStatus[list.id].taskCount = 0;
                    }
                  });
                } catch (error) {
                  console.error('❌ FORCE: Failed to refresh tasks for list:', list.name, error);
                }
              }
              
              console.log('✅ FORCE: Task refresh completed with pagination reset');
            },

            // ── CACHE MANAGEMENT (updated) ────────
            clearCache: () => set((state) => {
              state.board = null;
              state.lists = [];
              state.tasks = [];
              state.selectedTaskId = null;
              state.isTaskModalOpen = false;
              state.draggedTask = null;
              state.lastUpdated = null;
              state.subscriptionActive = false;
              state.error = null;
              state.activeListId = null;
              state.listCacheTimestamps = {};
              state.currentBoardId = null;
              state.pagination = {}; // ✅ Clear pagination
              // ✅ Clear enhanced loading states
              state.isContentReady = false;
              state.isDataStabilized = false;
              state.listDataStatus = {};
            }),

            refreshBoard: () => set((state) => {
              state.lastUpdated = new Date();
            }),

            updateLastUpdated: () => set((state) => {
              state.lastUpdated = new Date();
            }),

            setSubscriptionActive: (active) => set((state) => {
              state.subscriptionActive = active;
            }),

            invalidateListCache: (listId) => set((state) => {
              delete state.listCacheTimestamps[listId];
            }),

            // ── COMPUTED GETTERS (unchanged) ─────────
            getTasksByListId: (listId: string) => {
              const { tasks } = get();
              return tasks
                .filter(task => task.listId === listId)
                .sort((a, b) => (a.position || 0) - (b.position || 0));
            },

            getTaskById: (taskId: string) => {
              const { tasks } = get();
              return tasks.find(task => task.id === taskId);
            },

            getListById: (listId: string) => {
              const { lists } = get();
              return lists.find(list => list.id === listId);
            },

            getBoardStats: () => {
              const { tasks } = get();
              const now = new Date();
              
              return {
                totalTasks: tasks.length,
                completedTasks: tasks.filter(task => task.status === 'done').length,
                inProgressTasks: tasks.filter(task => task.status === 'in-progress').length,
                todoTasks: tasks.filter(task => task.status === 'todo').length,
                overdueTasksCount: tasks.filter(task => {
                  if (!task.dueDate) return false;
                  const dueDate = task.dueDate instanceof Date ? task.dueDate : task.dueDate.toDate();
                  return dueDate < now && task.status !== 'done';
                }).length,
              };
            },

            getListsWithTaskCounts: () => {
              const { lists, tasks } = get();
              return lists.map(list => ({
                ...list,
                taskCount: tasks.filter(task => task.listId === list.id).length,
                completedTaskCount: tasks.filter(task => task.listId === list.id && task.status === 'done').length,
              }));
            },

            getTaskCompletionStatus: (taskId: string, userId?: string) => {
              const { tasks } = get();
              const task = tasks.find(t => t.id === taskId);
              if (!task) return null;

              const completedUsers = (task.completions || []).map(c => c.userId);
              const pendingUsers = task.assignedTo.filter(uid => !completedUsers.includes(uid));
              const completionPercentage = task.assignedTo.length > 0 
                ? Math.round((completedUsers.length / task.assignedTo.length) * 100)
                : 0;

              return {
                isUserCompleted: userId ? completedUsers.includes(userId) : false,
                completedUsers,
                pendingUsers,
                completionPercentage,
                isFullyCompleted: task.isFullyCompleted || false
              };
            },

            getListStats: (listId: string) => {
              const { tasks } = get();
              const listTasks = tasks.filter(task => task.listId === listId);
              const completedTasks = listTasks.filter(task => task.status === 'done').length;
              
              return {
                totalTasks: listTasks.length,
                completedTasks,
                inProgressTasks: listTasks.filter(task => task.status === 'in-progress').length,
                todoTasks: listTasks.filter(task => task.status === 'todo').length,
                completionRate: listTasks.length > 0 ? Math.round((completedTasks / listTasks.length) * 100) : 0,
              };
            },

            getPerformanceMetrics: () => {
              const { lastUpdated, subscriptionActive, tasks, lists, activeListId, pagination } = get();
              return {
                lastUpdated,
                subscriptionActive,
                cacheSize: JSON.stringify({ tasks, lists }).length,
                taskCount: tasks.length,
                listCount: lists.length,
                activeListId,
                paginationCount: Object.keys(pagination).length
              };
            },
          };
        },
        {
          name: 'single-board-store',
          partialize: (state) => ({
            selectedTaskId: state.selectedTaskId,
            isTaskModalOpen: state.isTaskModalOpen,
            activeListId: state.activeListId,
            // ✅ Don't persist enhanced loading states - reset on reload
          }),
        }
      )
    )
  )
);

// ────────────────────────────────────────────────────────────
// ✅ UPDATED SELECTORS (with new enhanced loading states)
// ────────────────────────────────────────────────────────────

export const useBoard = () => useSingleBoardStore(state => state.board);
export const useLists = () => useSingleBoardStore(state => state.lists);
export const useTasks = () => useSingleBoardStore(state => state.tasks);
export const useLoading = () => useSingleBoardStore(state => state.loading);
export const useError = () => useSingleBoardStore(state => state.error);
export const useSelectedTaskId = () => useSingleBoardStore(state => state.selectedTaskId);
export const useIsTaskModalOpen = () => useSingleBoardStore(state => state.isTaskModalOpen);
export const useActiveListId = () => useSingleBoardStore(state => state.activeListId);

// ✅ NEW: Enhanced loading selectors
export const useIsContentReady = () => useSingleBoardStore(state => state.isContentReady);
export const useIsDataStabilized = () => useSingleBoardStore(state => state.isDataStabilized);
export const useGetIsFullyReady = () => useSingleBoardStore(state => state.getIsFullyReady);
export const useGetIsListContentReady = () => useSingleBoardStore(state => state.getIsListContentReady);

// Pagination selectors
export const usePagination = () => useSingleBoardStore(state => state.pagination);
export const useLoadMoreTasks = () => useSingleBoardStore(state => state.loadMoreTasks);
export const useResetPagination = () => useSingleBoardStore(state => state.resetPagination);
export const useGetPaginationState = () => useSingleBoardStore(state => state.getPaginationState);

// Action selectors (keeping all existing ones)
export const useSetBoard = () => useSingleBoardStore(state => state.setBoard);
export const useSetLists = () => useSingleBoardStore(state => state.setLists);
export const useSetTasks = () => useSingleBoardStore(state => state.setTasks);
export const useSetLoading = () => useSingleBoardStore(state => state.setLoading);
export const useSetError = () => useSingleBoardStore(state => state.setError);
export const useSelectTask = () => useSingleBoardStore(state => state.selectTask);
export const useSetTaskModalOpen = () => useSingleBoardStore(state => state.setTaskModalOpen);
export const useSetActiveListId = () => useSingleBoardStore(state => state.setActiveListId);

// List-specific action selectors
export const useSetListTasks = () => useSingleBoardStore(state => state.setListTasks);
export const useUpdateTaskInList = () => useSingleBoardStore(state => state.updateTaskInList);
export const useAddTaskToList = () => useSingleBoardStore(state => state.addTaskToList);
export const useRemoveTaskFromList = () => useSingleBoardStore(state => state.removeTaskFromList);
export const useMoveTaskBetweenLists = () => useSingleBoardStore(state => state.moveTaskBetweenLists);

// Cache management selectors
export const useClearCache = () => useSingleBoardStore(state => state.clearCache);
export const useRefreshBoard = () => useSingleBoardStore(state => state.refreshBoard);
export const useSetSubscriptionActive = () => useSingleBoardStore(state => state.setSubscriptionActive);

// Computed selectors
export const useGetTasksByListId = () => useSingleBoardStore(state => state.getTasksByListId);
export const useGetTaskById = () => useSingleBoardStore(state => state.getTaskById);
export const useGetListById = () => useSingleBoardStore(state => state.getListById);
export const useGetBoardStats = () => useSingleBoardStore(state => state.getBoardStats);
export const useGetListStats = () => useSingleBoardStore(state => state.getListStats);
export const useGetPerformanceMetrics = () => useSingleBoardStore(state => state.getPerformanceMetrics);
export const useGetListsWithTaskCounts = () => useSingleBoardStore(state => state.getListsWithTaskCounts);

// Auto-initialization selectors
export const useEnsureBoardDataInitialized = () => useSingleBoardStore(state => state.ensureBoardDataInitialized);
export const useRefreshBoardData = () => useSingleBoardStore(state => state.refreshBoardData);

// Debug selectors
export const useDebugTaskState = () => useSingleBoardStore(state => state.debugTaskState);
export const useForceTaskRefresh = () => useSingleBoardStore(state => state.forceTaskRefresh);
export const useResetStuckLoadingState = () => useSingleBoardStore(state => state.resetStuckLoadingState);

// ===================================================================
// ✅ REVERTED: Use individual selectors to avoid infinite loop
// The optimized single selector caused getSnapshot caching issues
// ===================================================================
