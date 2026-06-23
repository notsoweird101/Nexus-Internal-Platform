// /stores/tasks-store.ts - COMPLETE CACHE-INTEGRATED TASK STORE
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { devtools, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { enhancedBoardService } from '../_services/boardService';
import { getCache, setCache, invalidateCache } from '../../utils/cacheManager';
import { BoardTask } from '../_types/board.types';
import { toDate } from '../_utils/timestampUtils';
import { collection, getDocs, query, Timestamp } from 'firebase/firestore';
import { db } from '../../utils/init-firebase';

interface TaskWithBoard extends BoardTask {
  boardName: string;
  boardId: string;
}

interface TasksStoreState {
  // State - User Tasks
  userTasks: TaskWithBoard[];
  userTasksLoading: boolean;
  userTasksError: string | null;
  hasMoreUserTasks: boolean;
  lastUserTasksDoc: any;
  isUserTasksSubscriptionActive: boolean;
  
  // State - All Board Tasks
  allBoardTasks: TaskWithBoard[];
  allBoardTasksLoading: boolean;
  allBoardTasksError: string | null;
  isAllBoardTasksSubscriptionActive: boolean;
  
  // Current context
  currentUserId: string | null;
  currentBoards: any[];
  lastUpdated: Date | null;
}

// /stores/tasks-store.ts - INTERFACE FIX

interface TasksStore extends TasksStoreState {
  // ✅ CACHE-INTEGRATED AUTO-INITIALIZATION ACTIONS
  ensureUserTasksInitialized: (userId: string, boards: any[], limitCount?: number) => Promise<void>;
  ensureAllBoardTasksInitialized: (userId: string, boards: any[], limitCount?: number) => Promise<void>;
  
  // Enhanced actions
  loadMoreUserTasks: () => Promise<void>;
  refreshUserTasks: () => Promise<void>;
  refreshAllBoardTasks: () => Promise<void>;
  updateBoardNames: (boards: any[]) => void;
  stopAllSubscriptions: () => void;
  
  // ✅ CACHE MANAGEMENT
  clearTasksCache: () => Promise<void>;
  invalidateUserTasksCache: (userId: string) => Promise<void>;
  invalidateAllBoardTasksCache: (userId: string) => Promise<void>;
  forceRefreshUserTasks: (userId: string, boards: any[]) => Promise<void>;
  forceRefreshAllBoardTasks: (userId: string, boards: any[]) => Promise<void>;
  
  // ✅ MISSING METHOD: Add this line
  fetchAllBoardTasksFromServer: (userId: string, boards: any[], limitCount?: number) => Promise<TaskWithBoard[]>;
  
  // ✅ DEBUG HELPERS
  debugTasksState: () => any;
  resetStuckLoadingState: () => void;
  
  // Computed selectors - User Tasks
  getPrioritizedUserTasks: () => TaskWithBoard[];
  getHighestPriorityUserTasks: () => TaskWithBoard[];
  getUpcomingUserTasks: () => TaskWithBoard[];
  getUserTasksByUrgency: () => {
    overdue: TaskWithBoard[];
    today: TaskWithBoard[];
    tomorrow: TaskWithBoard[];
    dayAfterTomorrow: TaskWithBoard[];
  };
  getTaskUrgencyInfo: (task: TaskWithBoard) => { text: string; urgency: string };
  isTaskDueOrOverdue: (task: TaskWithBoard) => boolean;
  
  // Performance metrics
  getPerformanceMetrics: () => {
    userTasksCount: number;
    allBoardTasksCount: number;
    subscriptionsActive: number;
    lastUpdated: Date | null;
    memoryUsage: number;
    cacheStatus: string;
  };
  
  // Internal methods
  startUserTasksSubscription: (userId: string, boards: any[]) => void;
  startAllBoardTasksSubscription: (userId: string, boards: any[]) => void;
}


// ────────────────────────────────────────────────────────────
// GLOBAL SUBSCRIPTION MANAGEMENT (with deduplication)
// ────────────────────────────────────────────────────────────
let userTasksSubscription: (() => void) | null = null;
let allBoardTasksSubscription: (() => void) | null = null;
let currentTasksUserId: string | null = null;
let lastUserTasksInitCall: { userId: string; timestamp: number } | null = null;
let lastAllBoardTasksInitCall: { userId: string; timestamp: number } | null = null;

// ────────────────────────────────────────────────────────────
// ENHANCED INITIAL STATE
// ────────────────────────────────────────────────────────────
const initialState: TasksStoreState = {
  userTasks: [],
  userTasksLoading: true,
  userTasksError: null,
  hasMoreUserTasks: false,
  lastUserTasksDoc: null,
  isUserTasksSubscriptionActive: false,
  
  allBoardTasks: [],
  allBoardTasksLoading: true,
  allBoardTasksError: null,
  isAllBoardTasksSubscriptionActive: false,
  
  currentUserId: null,
  currentBoards: [],
  lastUpdated: null,
};

export const tasksStore = create<TasksStore>()(
  devtools(
    persist(
      subscribeWithSelector(
        immer((set, get) => ({
          // ── INITIAL STATE ────────────────────────────────────
          ...initialState,

          // ✅ CACHE-INTEGRATED SMART AUTO-INITIALIZATION FOR USER TASKS
          ensureUserTasksInitialized: async (userId: string, boards: any[], limitCount = 20) => {
            // Cooldown prevention
            const now = Date.now();
            if (lastUserTasksInitCall && 
                lastUserTasksInitCall.userId === userId && 
                (now - lastUserTasksInitCall.timestamp) < 100) {
              console.log('⏳ INIT: Skipping rapid repeated user tasks call for:', userId.slice(-4));
              return;
            }
            
            lastUserTasksInitCall = { userId, timestamp: now };
            
            console.log('🔍 INIT: Starting cache-integrated user tasks initialization', { 
              userId: userId.slice(-4),
              boardsCount: boards.length
            });
            
            const { 
              userTasks, 
              isUserTasksSubscriptionActive, 
              currentUserId, 
              userTasksLoading 
            } = get();
            
            // Enhanced deduplication check
            if (userTasks.length >= 0 && 
                currentUserId === userId && 
                isUserTasksSubscriptionActive &&
                !userTasksLoading) {
              console.log('♻️ INIT: User tasks already initialized for:', userId.slice(-4));
              return;
            }
            
            // Reset stuck loading state
            if (userTasksLoading) {
              const now = Date.now();
              const lastUpdate = get().lastUpdated?.getTime() || 0;
              const timeSinceLastUpdate = now - lastUpdate;
              
              if (timeSinceLastUpdate > 5000) {
                console.log('🚨 INIT: Resetting stuck user tasks loading state (stuck for', timeSinceLastUpdate, 'ms)');
                set(state => {
                  state.userTasksLoading = false;
                  state.userTasksError = null;
                });
              } else {
                console.log('⏳ INIT: User tasks initialization already in progress');
                return;
              }
            }

            try {
              set(state => {
                state.userTasksLoading = true;
                state.userTasksError = null;
                state.currentUserId = userId;
                state.currentBoards = boards;
                state.lastUpdated = new Date();
              });

              // ✅ CACHE-FIRST STRATEGY: Load from cache immediately
              const cacheKey = `userTasks:${userId}`;
              const cachedUserTasks = await getCache(cacheKey);

              if (cachedUserTasks && Array.isArray(cachedUserTasks)) {
                console.log('🎯 CACHE: Loading user tasks from IndexedDB');
                
                set(state => {
                  state.userTasks = cachedUserTasks;
                  state.userTasksLoading = false;
                  state.lastUpdated = new Date();
                });

                // Start real-time subscriptions immediately
                get().startUserTasksSubscription(userId, boards);

                // ✅ Background refresh from server (non-blocking)
                setTimeout(async () => {
                  try {
                    console.log('🔄 BACKGROUND: Refreshing user tasks from server');
                    const result = await enhancedBoardService.getUserTasksAcrossBoards(userId, limitCount);
                    
                    const tasksWithBoard: TaskWithBoard[] = result.tasks.map(task => {
                      const board = boards.find(b => b.id === task.boardId);
                      return {
                        ...task,
                        boardName: board?.name || `Board ${task.boardId}`,
                        boardId: task.boardId
                      };
                    });

                    if (tasksWithBoard.length >= 0) {
                      set(state => {
                        state.userTasks = tasksWithBoard;
                        state.hasMoreUserTasks = result.hasMore;
                        state.lastUserTasksDoc = result.lastDoc;
                        state.lastUpdated = new Date();
                      });
                      
                      // Update cache with fresh data
                      await setCache(cacheKey, tasksWithBoard, 8 * 60 * 1000); // 8 minutes TTL
                      console.log('🔄 BACKGROUND: User tasks refreshed and cached');
                    }
                  } catch (error) {
                    console.warn('⚠️ Background user tasks refresh failed:', error);
                  }
                }, 500);

                return; // Exit early with cached data
              }

              // ✅ Fallback: Fresh fetch if no cache
              console.log('📡 INIT: Cache miss, fetching user tasks from Firebase');
              
              const result = await enhancedBoardService.getUserTasksAcrossBoards(userId, limitCount);
              
              const tasksWithBoard: TaskWithBoard[] = result.tasks.map(task => {
                const board = boards.find(b => b.id === task.boardId);
                return {
                  ...task,
                  boardName: board?.name || `Board ${task.boardId}`,
                  boardId: task.boardId
                };
              });

              set(state => {
                state.userTasks = tasksWithBoard;
                state.hasMoreUserTasks = result.hasMore;
                state.lastUserTasksDoc = result.lastDoc;
                state.userTasksLoading = false;
                state.lastUpdated = new Date();
              });

              console.log('✅ INIT: User tasks auto-initialized:', tasksWithBoard.length);

              // Cache the fresh data
              await setCache(cacheKey, tasksWithBoard, 8 * 60 * 1000);

              // Start subscription ONCE
              get().startUserTasksSubscription(userId, boards);

            } catch (error) {
              console.error('❌ INIT: User tasks initialization failed:', error);
              
              set(state => {
                state.userTasksError = error instanceof Error ? error.message : 'Failed to load user tasks';
                state.userTasksLoading = false;
                state.lastUpdated = new Date();
              });
            }
          },

          // ✅ CACHE-INTEGRATED SMART AUTO-INITIALIZATION FOR ALL BOARD TASKS
          ensureAllBoardTasksInitialized: async (userId: string, boards: any[], limitCount = 500) => {
            // Cooldown prevention
            const now = Date.now();
            if (lastAllBoardTasksInitCall && 
                lastAllBoardTasksInitCall.userId === userId && 
                (now - lastAllBoardTasksInitCall.timestamp) < 100) {
              console.log('⏳ INIT: Skipping rapid repeated all board tasks call for:', userId.slice(-4));
              return;
            }
            
            lastAllBoardTasksInitCall = { userId, timestamp: now };
            
            console.log('🔍 INIT: Starting cache-integrated all board tasks initialization', { 
              userId: userId.slice(-4),
              boardsCount: boards.length
            });
            
            const { 
              allBoardTasks, 
              isAllBoardTasksSubscriptionActive, 
              currentUserId,
              allBoardTasksLoading 
            } = get();
            
            // Enhanced deduplication check
            if (allBoardTasks.length >= 0 && 
                currentUserId === userId && 
                isAllBoardTasksSubscriptionActive &&
                !allBoardTasksLoading) {
              console.log('♻️ INIT: All board tasks already initialized for:', userId.slice(-4));
              return;
            }
            
            // Reset stuck loading state
            if (allBoardTasksLoading) {
              const now = Date.now();
              const lastUpdate = get().lastUpdated?.getTime() || 0;
              const timeSinceLastUpdate = now - lastUpdate;
              
              if (timeSinceLastUpdate > 5000) {
                console.log('🚨 INIT: Resetting stuck all board tasks loading state (stuck for', timeSinceLastUpdate, 'ms)');
                set(state => {
                  state.allBoardTasksLoading = false;
                  state.allBoardTasksError = null;
                });
              } else {
                console.log('⏳ INIT: All board tasks initialization already in progress');
                return;
              }
            }

            try {
              set(state => {
                state.allBoardTasksLoading = true;
                state.allBoardTasksError = null;
                state.currentUserId = userId;
                state.currentBoards = boards;
                state.lastUpdated = new Date();
              });

              // ✅ CACHE-FIRST STRATEGY: Load from cache immediately
              const cacheKey = `allBoardTasks:${userId}`;
              const cachedAllBoardTasks = await getCache(cacheKey);

              if (cachedAllBoardTasks && Array.isArray(cachedAllBoardTasks)) {
                console.log('🎯 CACHE: Loading all board tasks from IndexedDB');
                
                set(state => {
                  state.allBoardTasks = cachedAllBoardTasks;
                  state.allBoardTasksLoading = false;
                  state.lastUpdated = new Date();
                });

                // Start real-time subscriptions immediately
                get().startAllBoardTasksSubscription(userId, boards);

                // ✅ Background refresh from server (non-blocking)
                setTimeout(async () => {
                  try {
                    console.log('🔄 BACKGROUND: Refreshing all board tasks from server');
                    const freshTasks = await get().fetchAllBoardTasksFromServer(userId, boards, limitCount);
                    
                    if (freshTasks.length >= 0) {
                      set(state => {
                        state.allBoardTasks = freshTasks;
                        state.lastUpdated = new Date();
                      });
                      
                      // Update cache with fresh data
                      await setCache(cacheKey, freshTasks, 10 * 60 * 1000); // 10 minutes TTL
                      console.log('🔄 BACKGROUND: All board tasks refreshed and cached');
                    }
                  } catch (error) {
                    console.warn('⚠️ Background all board tasks refresh failed:', error);
                  }
                }, 750);

                return; // Exit early with cached data
              }

              // ✅ Fallback: Fresh fetch if no cache
              console.log('📡 INIT: Cache miss, fetching all board tasks from Firebase');
              
              const freshTasks = await get().fetchAllBoardTasksFromServer(userId, boards, limitCount);

              set(state => {
                state.allBoardTasks = freshTasks;
                state.allBoardTasksLoading = false;
                state.allBoardTasksError = null;
                state.lastUpdated = new Date();
              });

              console.log('✅ INIT: All board tasks auto-initialized:', freshTasks.length);

              // Cache the fresh data
              await setCache(cacheKey, freshTasks, 10 * 60 * 1000);

              // Start subscription ONCE
              get().startAllBoardTasksSubscription(userId, boards);

            } catch (error) {
              console.error('❌ INIT: All board tasks initialization failed:', error);
              
              set(state => {
                state.allBoardTasksError = error instanceof Error ? error.message : 'Unknown error';
                state.allBoardTasksLoading = false;
                state.lastUpdated = new Date();
              });
            }
          },

          // ✅ HELPER METHOD: Fetch all board tasks from server (extracted for reuse)
          fetchAllBoardTasksFromServer: async (userId: string, boards: any[], limitCount = 500): Promise<TaskWithBoard[]> => {
            const userAccessibleBoards = boards.filter(board => 
              board.members?.includes(userId) || board.createdBy === userId
            );

            console.log('📋 User has access to', userAccessibleBoards.length, 'boards');

            if (userAccessibleBoards.length === 0) {
              return [];
            }

            // ✅ EXACT SAME LOGIC as useAllBoardTasks
            const taskPromises = userAccessibleBoards.map(async (board) => {
              try {
                const tasksQuery = query(collection(db, 'boards', board.id, 'tasks'));
                const tasksSnapshot = await getDocs(tasksQuery);
                
                return tasksSnapshot.docs.map(doc => {
                  const data = doc.data();
                  
                  // ✅ EXACT SAME TIMESTAMP CONVERSION as useAllBoardTasks
                  const convertTimestamp = (timestamp: any): Date => {
                    if (!timestamp) return new Date();
                    if (timestamp instanceof Date) return timestamp;
                    if (timestamp instanceof Timestamp) return timestamp.toDate();
                    if (timestamp && typeof timestamp === 'object' && 'toDate' in timestamp) {
                      return timestamp.toDate();
                    }
                    if (timestamp && typeof timestamp === 'object' && timestamp.seconds) {
                      return new Date(timestamp.seconds * 1000);
                    }
                    return new Date(timestamp);
                  };

                  return {
                    id: doc.id,
                    boardId: board.id,
                    boardName: board.name,
                    listId: data.listId || '',
                    title: data.title || 'Untitled Task',
                    description: data.description || '',
                    status: data.status || 'todo',
                    priority: data.priority || 'medium',
                    position: data.position || 0,
                    assignedTo: data.assignedTo || [],
                    tags: data.tags || [],
                    links: data.links || [],
                    linkPreviews: data.linkPreviews || [],
                    attachments: data.attachments || [],
                    completions: data.completions || [],
                    statusHistory: data.statusHistory || [],
                    assignmentHistory: data.assignmentHistory || [],
                    isFullyCompleted: data.isFullyCompleted || false,
                    dueDate: data.dueDate ? convertTimestamp(data.dueDate) : undefined,
                    createdAt: convertTimestamp(data.createdAt),
                    updatedAt: convertTimestamp(data.updatedAt),
                    createdBy: data.createdBy || 'unknown',
                    totalTimeSpentDays: data.totalTimeSpentDays,
                    estimatedDays: data.estimatedDays,
                    actualDays: data.actualDays,
                    startedAt: data.startedAt ? convertTimestamp(data.startedAt) : undefined,
                    firstCompletedAt: data.firstCompletedAt ? convertTimestamp(data.firstCompletedAt) : undefined,
                    fullyCompletedAt: data.fullyCompletedAt ? convertTimestamp(data.fullyCompletedAt) : undefined,
                    cycleTimeDays: data.cycleTimeDays,
                    leadTimeDays: data.leadTimeDays,
                    waitTimeDays: data.waitTimeDays
                  } as TaskWithBoard;
                });
              } catch (error) {
                console.error(`❌ Error fetching tasks from board ${board.id}:`, error);
                return [];
              }
            });

            const allTaskArrays = await Promise.all(taskPromises);
            const combinedTasks = allTaskArrays.flat();

            // ✅ EXACT SAME SORTING as useAllBoardTasks
            const getTimeValue = (value: Date | Timestamp | any): number => {
              if (!value) return 0;
              if (value instanceof Date) return value.getTime();
              if (value instanceof Timestamp) return value.toDate().getTime();
              return new Date(value).getTime() || 0;
            };

            const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
            const sortedTasks = combinedTasks.sort((a, b) => {
              const aPriority = priorityOrder[a.priority as keyof typeof priorityOrder] || 2;
              const bPriority = priorityOrder[b.priority as keyof typeof priorityOrder] || 2;
              
              if (aPriority !== bPriority) {
                return bPriority - aPriority;
              }
              
              return getTimeValue(b.createdAt) - getTimeValue(a.createdAt);
            });

            return sortedTasks.slice(0, limitCount);
          },

          // ✅ ENHANCED LOAD MORE USER TASKS (with cache invalidation)
          loadMoreUserTasks: async () => {
            const { 
              hasMoreUserTasks, 
              lastUserTasksDoc, 
              userTasksLoading, 
              currentUserId,
              currentBoards 
            } = get();
            
            if (!hasMoreUserTasks || !lastUserTasksDoc || userTasksLoading || !currentUserId) return;

            try {
              set(state => {
                state.userTasksLoading = true;
              });
              
              console.log('🔄 Loading more user tasks...');

              const result = await enhancedBoardService.getUserTasksAcrossBoards(
                currentUserId, 
                20, 
                lastUserTasksDoc
              );

              const newTasksWithBoard: TaskWithBoard[] = result.tasks.map(task => {
                const board = currentBoards.find(b => b.id === task.boardId);
                return {
                  ...task,
                  boardName: board?.name || `Board ${task.boardId}`,
                  boardId: task.boardId
                };
              });

              set(state => {
                state.userTasks = [...state.userTasks, ...newTasksWithBoard];
                state.hasMoreUserTasks = result.hasMore;
                state.lastUserTasksDoc = result.lastDoc;
                state.userTasksLoading = false;
                state.lastUpdated = new Date();
              });

              // Update cache with new combined data
              const cacheKey = `userTasks:${currentUserId}`;
              await setCache(cacheKey, get().userTasks, 8 * 60 * 1000);

              console.log('✅ Loaded', newTasksWithBoard.length, 'more user tasks');
            } catch (error) {
              console.error('❌ Error loading more user tasks:', error);
              set(state => {
                state.userTasksError = 'Failed to load more tasks';
                state.userTasksLoading = false;
                state.lastUpdated = new Date();
              });
            }
          },

          // ✅ ENHANCED SUBSCRIPTION MANAGEMENT
          startUserTasksSubscription: (userId: string, boards: any[]) => {
            if (userTasksSubscription && currentTasksUserId === userId) {
              console.log('♻️ SUB: User tasks subscription already exists');
              return;
            }

            if (userTasksSubscription) {
              console.log('🔇 SUB: Cleaning up existing user tasks subscription');
              userTasksSubscription();
              userTasksSubscription = null;
            }

            console.log('🔔 SUB: Starting SINGLE user tasks subscription for:', userId.slice(-4));
            
            userTasksSubscription = enhancedBoardService.subscribeToUserTasksAcrossBoards(
              userId,
              (updatedTasks: BoardTask[]) => {
                console.log('🔔 SUB: User tasks real-time update:', updatedTasks.length, 'tasks');
                
                const { currentBoards } = get();
                const tasksWithBoard: TaskWithBoard[] = updatedTasks.map(task => {
                  const board = currentBoards.find(b => b.id === task.boardId);
                  return {
                    ...task,
                    boardName: board?.name || `Board ${task.boardId}`,
                    boardId: task.boardId
                  };
                });

                set(state => {
                  state.userTasks = tasksWithBoard;
                  state.userTasksError = null;
                  state.lastUpdated = new Date();
                });
                
                // Update cache with real-time data
                const cacheKey = `userTasks:${userId}`;
                setCache(cacheKey, tasksWithBoard, 8 * 60 * 1000);
                
                console.log('✅ SUB: User tasks store updated via real-time subscription');
              }
            );

            currentTasksUserId = userId;
            set(state => {
              state.isUserTasksSubscriptionActive = true;
            });
          },

          startAllBoardTasksSubscription: (userId: string, boards: any[]) => {
            if (allBoardTasksSubscription) {
              console.log('♻️ SUB: All board tasks subscription already exists');
              return;
            }

            console.log('🔔 SUB: Starting SINGLE all board tasks subscription for:', userId.slice(-4));
            
            // Use the existing method from your service
            allBoardTasksSubscription = enhancedBoardService.subscribeToAllBoardTasks?.(
              userId,
              boards,
              (updatedTasks: BoardTask[]) => {
                console.log('🔔 SUB: All board tasks real-time update:', updatedTasks.length, 'tasks');
                
                const { currentBoards } = get();
                const tasksWithBoard: TaskWithBoard[] = updatedTasks.map(task => {
                  const board = currentBoards.find(b => b.id === task.boardId);
                  return {
                    ...task,
                    boardName: board?.name || `Board ${task.boardId}`,
                    boardId: task.boardId
                  };
                });

                set(state => {
                  state.allBoardTasks = tasksWithBoard;
                  state.allBoardTasksError = null;
                  state.lastUpdated = new Date();
                });
                
                // Update cache with real-time data
                const cacheKey = `allBoardTasks:${userId}`;
                setCache(cacheKey, tasksWithBoard, 10 * 60 * 1000);
                
                console.log('✅ SUB: All board tasks store updated via real-time subscription');
              }
            ) || (() => {});

            set(state => {
              state.isAllBoardTasksSubscriptionActive = true;
            });
          },

          // ✅ ENHANCED REFRESH FUNCTIONS with cache invalidation
          refreshUserTasks: async () => {
            const { currentUserId, currentBoards } = get();
            if (!currentUserId) return;
            
            // Clear cache first
            await invalidateCache(`userTasks:${currentUserId}`);
            
            set(state => {
              state.userTasks = [];
              state.lastUserTasksDoc = null;
              state.isUserTasksSubscriptionActive = false;
              state.lastUpdated = null;
            });
            
            if (userTasksSubscription) {
              userTasksSubscription();
              userTasksSubscription = null;
            }
            
            await get().ensureUserTasksInitialized(currentUserId, currentBoards);
          },

          refreshAllBoardTasks: async () => {
            const { currentUserId, currentBoards } = get();
            if (!currentUserId) return;
            
            // Clear cache first
            await invalidateCache(`allBoardTasks:${currentUserId}`);
            
            set(state => {
              state.allBoardTasks = [];
              state.isAllBoardTasksSubscriptionActive = false;
              state.lastUpdated = null;
            });
            
            if (allBoardTasksSubscription) {
              allBoardTasksSubscription();
              allBoardTasksSubscription = null;
            }
            
            await get().ensureAllBoardTasksInitialized(currentUserId, currentBoards);
          },

          // ✅ CACHE MANAGEMENT METHODS
          clearTasksCache: async () => {
            const userId = get().currentUserId;
            if (userId) {
              await Promise.all([
                invalidateCache(`userTasks:${userId}`),
                invalidateCache(`allBoardTasks:${userId}`)
              ]);
            }
            set(state => {
              state.userTasks = [];
              state.allBoardTasks = [];
              state.lastUpdated = null;
            });
          },

          invalidateUserTasksCache: async (userId: string) => {
            await invalidateCache(`userTasks:${userId}`);
            console.log('🗑️ CACHE: Invalidated user tasks cache for user:', userId.slice(-4));
          },

          invalidateAllBoardTasksCache: async (userId: string) => {
            await invalidateCache(`allBoardTasks:${userId}`);
            console.log('🗑️ CACHE: Invalidated all board tasks cache for user:', userId.slice(-4));
          },

          forceRefreshUserTasks: async (userId: string, boards: any[]) => {
            console.log('🔄 FORCE: Forcing user tasks refresh for user:', userId.slice(-4));
            
            try {
              await invalidateCache(`userTasks:${userId}`);
              
              const result = await enhancedBoardService.getUserTasksAcrossBoards(userId, 20);
              const tasksWithBoard: TaskWithBoard[] = result.tasks.map(task => {
                const board = boards.find(b => b.id === task.boardId);
                return {
                  ...task,
                  boardName: board?.name || `Board ${task.boardId}`,
                  boardId: task.boardId
                };
              });
              
              set(state => {
                state.userTasks = tasksWithBoard;
                state.hasMoreUserTasks = result.hasMore;
                state.lastUserTasksDoc = result.lastDoc;
                state.userTasksError = null;
                state.lastUpdated = new Date();
              });
              
              await setCache(`userTasks:${userId}`, tasksWithBoard, 8 * 60 * 1000);
              console.log('✅ FORCE: User tasks refresh completed');
              
            } catch (error) {
              console.error('❌ FORCE: Failed to refresh user tasks:', error);
              set(state => {
                state.userTasksError = error instanceof Error ? error.message : 'Failed to refresh user tasks';
              });
            }
          },

          forceRefreshAllBoardTasks: async (userId: string, boards: any[]) => {
            console.log('🔄 FORCE: Forcing all board tasks refresh for user:', userId.slice(-4));
            
            try {
              await invalidateCache(`allBoardTasks:${userId}`);
              
              const freshTasks = await get().fetchAllBoardTasksFromServer(userId, boards, 500);
              
              set(state => {
                state.allBoardTasks = freshTasks;
                state.allBoardTasksError = null;
                state.lastUpdated = new Date();
              });
              
              await setCache(`allBoardTasks:${userId}`, freshTasks, 10 * 60 * 1000);
              console.log('✅ FORCE: All board tasks refresh completed');
              
            } catch (error) {
              console.error('❌ FORCE: Failed to refresh all board tasks:', error);
              set(state => {
                state.allBoardTasksError = error instanceof Error ? error.message : 'Failed to refresh all board tasks';
              });
            }
          },

          // ✅ DEBUG HELPERS
          debugTasksState: () => {
            const state = get();
            const debugInfo = {
              userTasksCount: state.userTasks.length,
              allBoardTasksCount: state.allBoardTasks.length,
              subscriptionsActive: {
                userTasks: state.isUserTasksSubscriptionActive,
                allBoardTasks: state.isAllBoardTasksSubscriptionActive
              },
              currentUserId: state.currentUserId?.slice(-4),
              currentBoardsCount: state.currentBoards.length,
              lastUpdated: state.lastUpdated,
              loading: {
                userTasks: state.userTasksLoading,
                allBoardTasks: state.allBoardTasksLoading
              },
              errors: {
                userTasks: state.userTasksError,
                allBoardTasks: state.allBoardTasksError
              },
              memoryUsage: JSON.stringify({
                userTasks: state.userTasks,
                allBoardTasks: state.allBoardTasks
              }).length + ' bytes'
            };
            console.log('🔍 DEBUG: Tasks store state:', debugInfo);
            return debugInfo;
          },

          resetStuckLoadingState: () => {
            console.log('🚨 EMERGENCY: Resetting stuck tasks loading state');
            set(state => {
              state.userTasksLoading = false;
              state.allBoardTasksLoading = false;
              state.userTasksError = null;
              state.allBoardTasksError = null;
              state.currentUserId = null;
            });
          },

          // ✅ ENHANCED UPDATE BOARD NAMES with cache update
          updateBoardNames: (boards: any[]) => {
            const { userTasks, allBoardTasks, currentUserId } = get();
            
            const updateTasksWithBoardNames = (tasks: TaskWithBoard[]) => {
              return tasks.map(task => {
                const board = boards.find(b => b.id === task.boardId);
                const newBoardName = board?.name || `Board ${task.boardId}`;
                
                if (task.boardName !== newBoardName) {
                  return { ...task, boardName: newBoardName };
                }
                return task;
              });
            };

            const updatedUserTasks = updateTasksWithBoardNames(userTasks);
            const updatedAllBoardTasks = updateTasksWithBoardNames(allBoardTasks);

            const userTasksChanged = updatedUserTasks.some((task, index) => 
              task.boardName !== userTasks[index]?.boardName
            );
            const allBoardTasksChanged = updatedAllBoardTasks.some((task, index) => 
              task.boardName !== allBoardTasks[index]?.boardName
            );

            if (userTasksChanged || allBoardTasksChanged) {
              console.log('🏷️ Updating board names in unified task store');
              set(state => {
                if (userTasksChanged) state.userTasks = updatedUserTasks;
                if (allBoardTasksChanged) state.allBoardTasks = updatedAllBoardTasks;
                state.currentBoards = boards;
                state.lastUpdated = new Date();
              });
              
              // Update caches with new board names
              if (currentUserId) {
                if (userTasksChanged) {
                  setCache(`userTasks:${currentUserId}`, updatedUserTasks, 8 * 60 * 1000);
                }
                if (allBoardTasksChanged) {
                  setCache(`allBoardTasks:${currentUserId}`, updatedAllBoardTasks, 10 * 60 * 1000);
                }
              }
            }
          },

          // ✅ ENHANCED STOP ALL SUBSCRIPTIONS
          stopAllSubscriptions: () => {
            if (userTasksSubscription) {
              console.log('🔇 Stopping user tasks subscription');
              userTasksSubscription();
              userTasksSubscription = null;
              set(state => {
                state.isUserTasksSubscriptionActive = false;
              });
            }

            if (allBoardTasksSubscription) {
              console.log('🔇 Stopping all board tasks subscription');
              allBoardTasksSubscription();
              allBoardTasksSubscription = null;
              set(state => {
                state.isAllBoardTasksSubscriptionActive = false;
              });
            }

            currentTasksUserId = null;
            set(state => {
              state.currentUserId = null;
              state.currentBoards = [];
              state.lastUpdated = new Date();
            });
          },

          // ✅ PERFORMANCE METRICS
          getPerformanceMetrics: () => ({
            userTasksCount: get().userTasks.length,
            allBoardTasksCount: get().allBoardTasks.length,
            subscriptionsActive: [
              get().isUserTasksSubscriptionActive,
              get().isAllBoardTasksSubscriptionActive
            ].filter(Boolean).length,
            lastUpdated: get().lastUpdated,
            memoryUsage: JSON.stringify({
              userTasks: get().userTasks,
              allBoardTasks: get().allBoardTasks
            }).length,
            cacheStatus: 'IndexedDB enabled'
          }),

          // ✅ ALL EXISTING COMPUTED SELECTORS (unchanged)
          getPrioritizedUserTasks: () => {
            return get().userTasks.filter(task => !task.isFullyCompleted);
          },

          getHighestPriorityUserTasks: () => {
            const prioritized = get().getPrioritizedUserTasks();
            
            const highPriority = prioritized.filter(task => task.priority === 'high');
            if (highPriority.length > 0) return highPriority.slice(0, 5);
            
            const mediumPriority = prioritized.filter(task => task.priority === 'medium');
            if (mediumPriority.length > 0) return mediumPriority.slice(0, 5);
            
            const lowPriority = prioritized.filter(task => task.priority === 'low');
            return lowPriority.slice(0, 5);
          },

          getUpcomingUserTasks: () => {
            const prioritized = get().getPrioritizedUserTasks();
            const isTaskDueOrOverdue = get().isTaskDueOrOverdue;
            
            const upcoming = prioritized.filter(isTaskDueOrOverdue);
            
            return upcoming.sort((a, b) => {
              const dateA = a.dueDate ? toDate(a.dueDate) : new Date(0);
              const dateB = b.dueDate ? toDate(b.dueDate) : new Date(0);
              
              const dateDiff = dateA.getTime() - dateB.getTime();
              if (dateDiff !== 0) return dateDiff;
              
              const priorityOrder = { 'high': 0, 'medium': 1, 'low': 2 };
              return (priorityOrder[a.priority as keyof typeof priorityOrder] || 3) - 
                     (priorityOrder[b.priority as keyof typeof priorityOrder] || 3);
            });
          },

          getUserTasksByUrgency: () => {
            const upcomingTasks = get().getUpcomingUserTasks();
            const getTaskUrgencyInfo = get().getTaskUrgencyInfo;
            
            return {
              overdue: upcomingTasks.filter(task => getTaskUrgencyInfo(task).urgency === 'overdue'),
              today: upcomingTasks.filter(task => getTaskUrgencyInfo(task).urgency === 'high'),
              tomorrow: upcomingTasks.filter(task => getTaskUrgencyInfo(task).urgency === 'medium'),
              dayAfterTomorrow: upcomingTasks.filter(task => getTaskUrgencyInfo(task).urgency === 'low')
            };
          },

          // ✅ EXACT UTILITY FUNCTIONS from useUserTasks (unchanged)
          getTaskUrgencyInfo: (task: TaskWithBoard) => {
            const jsDate = task.dueDate ? toDate(task.dueDate) : null;
            if (!jsDate) return { text: '—', urgency: 'none' };
            
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const tomorrow = new Date(today);
            tomorrow.setDate(today.getDate() + 1);
            const dayAfterTomorrow = new Date(today);
            dayAfterTomorrow.setDate(today.getDate() + 2);
            
            const taskDate = new Date(jsDate.getFullYear(), jsDate.getMonth(), jsDate.getDate());
            
            if (taskDate.getTime() < today.getTime()) {
              const daysOverdue = Math.floor((today.getTime() - taskDate.getTime()) / (1000 * 60 * 60 * 24));
              return { 
                text: `${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue`, 
                urgency: 'overdue'
              };
            } else if (taskDate.getTime() === today.getTime()) {
              return { text: 'Today', urgency: 'high' };
            } else if (taskDate.getTime() === tomorrow.getTime()) {
              return { text: 'Tomorrow', urgency: 'medium' };
            } else if (taskDate.getTime() === dayAfterTomorrow.getTime()) {
              return { 
                text: jsDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), 
                urgency: 'low'
              };
            } else {
              return { 
                text: jsDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), 
                urgency: 'none'
              };
            }
          },

          isTaskDueOrOverdue: (task: TaskWithBoard): boolean => {
            const dueDate = task.dueDate ? toDate(task.dueDate) : null;
            if (!dueDate) return false;

            const now = new Date();
            const twoDaysFromNow = new Date();
            twoDaysFromNow.setDate(now.getDate() + 2);
            twoDaysFromNow.setHours(23, 59, 59, 999);

            const taskDueDate = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
            return taskDueDate <= twoDaysFromNow;
          }
        }))
      ),
      {
        name: 'tasks-store',
        version: 1,
        partialize: state => ({
          currentUserId: state.currentUserId,
          currentBoards: state.currentBoards
        }),
        onRehydrateStorage: () => () =>
          console.log('🔄 Tasks store rehydrated')
      }
    ),
    { name: 'tasks-store', enabled: process.env.NODE_ENV === 'development' }
  )
);

// ────────────────────────────────────────────────────────────
// ✅ STABLE INDIVIDUAL SELECTORS
// ────────────────────────────────────────────────────────────

// Core data selectors
export const useUserTasks = () => tasksStore(state => state.userTasks);
export const useAllBoardTasks = () => tasksStore(state => state.allBoardTasks);
export const useUserTasksLoading = () => tasksStore(state => state.userTasksLoading);
export const useAllBoardTasksLoading = () => tasksStore(state => state.allBoardTasksLoading);
export const useUserTasksError = () => tasksStore(state => state.userTasksError);
export const useAllBoardTasksError = () => tasksStore(state => state.allBoardTasksError);

// State selectors
export const useHasMoreUserTasks = () => tasksStore(state => state.hasMoreUserTasks);
export const useUserTasksSubscriptionActive = () => tasksStore(state => state.isUserTasksSubscriptionActive);
export const useAllBoardTasksSubscriptionActive = () => tasksStore(state => state.isAllBoardTasksSubscriptionActive);
export const useTasksLastUpdated = () => tasksStore(state => state.lastUpdated);

// ────────────────────────────────────────────────────────────
// ✅ STABLE ACTION SELECTORS
// ────────────────────────────────────────────────────────────

export const useEnsureUserTasksInitialized = () => tasksStore(state => state.ensureUserTasksInitialized);
export const useEnsureAllBoardTasksInitialized = () => tasksStore(state => state.ensureAllBoardTasksInitialized);
export const useLoadMoreUserTasks = () => tasksStore(state => state.loadMoreUserTasks);
export const useRefreshUserTasks = () => tasksStore(state => state.refreshUserTasks);
export const useRefreshAllBoardTasks = () => tasksStore(state => state.refreshAllBoardTasks);
export const useUpdateBoardNames = () => tasksStore(state => state.updateBoardNames);
export const useStopAllTasksSubscriptions = () => tasksStore(state => state.stopAllSubscriptions);

// ────────────────────────────────────────────────────────────
// ✅ STABLE COMPUTED SELECTORS
// ────────────────────────────────────────────────────────────

export const useGetPrioritizedUserTasks = () => tasksStore(state => state.getPrioritizedUserTasks);
export const useGetHighestPriorityUserTasks = () => tasksStore(state => state.getHighestPriorityUserTasks);
export const useGetUpcomingUserTasks = () => tasksStore(state => state.getUpcomingUserTasks);
export const useGetUserTasksByUrgency = () => tasksStore(state => state.getUserTasksByUrgency);
export const useGetTaskUrgencyInfo = () => tasksStore(state => state.getTaskUrgencyInfo);
export const useIsTaskDueOrOverdue = () => tasksStore(state => state.isTaskDueOrOverdue);
export const useGetTasksPerformanceMetrics = () => tasksStore(state => state.getPerformanceMetrics);

// ────────────────────────────────────────────────────────────
// ✅ DEBUG AND CACHE SELECTORS
// ────────────────────────────────────────────────────────────

export const useDebugTasksState = () => tasksStore(state => state.debugTasksState);
export const useResetStuckTasksLoadingState = () => tasksStore(state => state.resetStuckLoadingState);
export const useClearTasksCache = () => tasksStore(state => state.clearTasksCache);
export const useForceRefreshUserTasks = () => tasksStore(state => state.forceRefreshUserTasks);
export const useForceRefreshAllBoardTasks = () => tasksStore(state => state.forceRefreshAllBoardTasks);

// ────────────────────────────────────────────────────────────
// ENHANCED ACTION SHORTCUTS (with cache management)
// ────────────────────────────────────────────────────────────
export const tasksStoreActions = {
  // Cache management
  clearCache: () => tasksStore.getState().clearTasksCache(),
  invalidateUserTasksCache: (userId: string) => 
    tasksStore.getState().invalidateUserTasksCache(userId),
  invalidateAllBoardTasksCache: (userId: string) => 
    tasksStore.getState().invalidateAllBoardTasksCache(userId),
  
  // Force refresh
  forceRefreshUserTasks: (userId: string, boards: any[]) => 
    tasksStore.getState().forceRefreshUserTasks(userId, boards),
  forceRefreshAllBoardTasks: (userId: string, boards: any[]) => 
    tasksStore.getState().forceRefreshAllBoardTasks(userId, boards),
  
  // Debug
  debugState: () => tasksStore.getState().debugTasksState(),
  resetStuckState: () => tasksStore.getState().resetStuckLoadingState(),
  
  // Standard actions
  loadMoreUserTasks: () => tasksStore.getState().loadMoreUserTasks(),
  refreshUserTasks: () => tasksStore.getState().refreshUserTasks(),
  refreshAllBoardTasks: () => tasksStore.getState().refreshAllBoardTasks(),
  stopAllSubscriptions: () => tasksStore.getState().stopAllSubscriptions(),
  updateBoardNames: (boards: any[]) => tasksStore.getState().updateBoardNames(boards)
};

export default tasksStore;
