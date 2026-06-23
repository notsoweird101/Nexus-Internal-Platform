// /boards/_types/infrastructure.types.ts
/**
 * PURPOSE: Combined types for TanStack Query + Zustand Store infrastructure
 * USAGE: All query, mutation, and store-related type definitions
 * FIXED: Proper null/undefined handling and query result types
 */

import { UseQueryResult, UseMutationResult, QueryKey } from '@tanstack/react-query';
import { Timestamp } from 'firebase/firestore';
import { 
  Board, 
  BoardList, 
  BoardTask, 
  BoardAnalytics,
  CreateBoardData, 
  UpdateBoardData,
  CreateListData,
  CreateTaskData,
  TaskCompletionData,
  EvalOption,
  LinkPreview,
  BoardError,
  BoardSettings,
  EvalConfig
} from './board.types';

// ========================================================================
// TANSTACK QUERY TYPES
// ========================================================================

// Query Key Types (strongly typed for cache invalidation)
export type BoardsQueryKey = ['boards', string]; // ['boards', userId]
export type BoardQueryKey = ['board', string, 'details']; // ['board', boardId, 'details']
export type BoardListsQueryKey = ['board', string, 'lists']; // ['board', boardId, 'lists']
export type BoardTasksQueryKey = ['board', string, 'tasks']; // ['board', boardId, 'tasks']
export type BoardAnalyticsQueryKey = ['analytics', 'board', string]; // ['analytics', 'board', boardId]
export type TaskQueryKey = ['board', string, 'task', string]; // ['board', boardId, 'task', taskId]
export type EvalTypesQueryKey = ['eval', 'types'];
export type EvalCategoriesQueryKey = ['eval', 'categories', string];

export type AnyQueryKey = 
  | BoardsQueryKey 
  | BoardQueryKey 
  | BoardListsQueryKey
  | BoardTasksQueryKey
  | BoardAnalyticsQueryKey
  | TaskQueryKey
  | EvalTypesQueryKey
  | EvalCategoriesQueryKey;

// Base Query Options with Performance Optimization
export interface PerformantQueryOptions<TData = unknown, TError = BoardError> {
  staleTime?: number;
  gcTime?: number;
  retry?: number | boolean;
  retryDelay?: number | ((attemptIndex: number) => number);
  enabled?: boolean;
  refetchOnWindowFocus?: boolean;
  refetchOnReconnect?: boolean;
  refetchOnMount?: boolean;
  // Performance flags
  priority?: 'high' | 'medium' | 'low';
  useCache?: boolean;
  useRealTime?: boolean;
}

// ========================================================================
// MUTATION TYPES
// ========================================================================

// Mutation Variable Types
export interface CreateBoardMutationVariables {
  data: CreateBoardData;
}

export interface UpdateBoardMutationVariables {
  boardId: string;
  updates: UpdateBoardData;
}

export interface DeleteBoardMutationVariables {
  boardId: string;
}

export interface CreateListMutationVariables {
  boardId: string;
  data: CreateListData;
}

export interface UpdateListMutationVariables {
  boardId: string;
  listId: string;
  updates: Partial<BoardList>;
}

export interface DeleteListMutationVariables {
  boardId: string;
  listId: string;
}

export interface CreateTaskMutationVariables {
  boardId: string;
  data: CreateTaskData;
  createdBy: string;
}

export interface UpdateTaskMutationVariables {
  boardId: string;
  taskId: string;
  updates: Partial<BoardTask>;
}

export interface DeleteTaskMutationVariables {
  boardId: string;
  taskId: string;
}

export interface MoveTaskMutationVariables {
  boardId: string;
  taskId: string;
  fromListId: string;
  toListId: string;
  newPosition: number;
}

export interface CompleteTaskMutationVariables {
  boardId: string;
  taskId: string;
  completionData: TaskCompletionData;
}

// ✅ FIXED: Mutation Context Types with proper undefined handling
export interface BoardMutationContext {
  previousBoards?: Board[];
  previousBoard?: Board; // ✅ FIXED: Use undefined instead of null
  optimisticBoard?: Board;
}

export interface TaskMutationContext {
  previousTasks?: BoardTask[];
  previousTask?: BoardTask;
  optimisticTask?: BoardTask;
}

export interface ListMutationContext {
  previousLists?: BoardList[];
  previousList?: BoardList;
  optimisticList?: BoardList;
}

// ========================================================================
// ✅ FIXED: QUERY RESULT TYPES (using TanStack Query types directly)
// ========================================================================

// Use TanStack Query's UseQueryResult directly for better compatibility
export type BoardsQueryResult = UseQueryResult<Board[], BoardError>;
export type BoardQueryResult = UseQueryResult<Board, BoardError>;
export type BoardListsQueryResult = UseQueryResult<BoardList[], BoardError>;
export type BoardTasksQueryResult = UseQueryResult<BoardTask[], BoardError>;
export type BoardAnalyticsQueryResult = UseQueryResult<BoardAnalytics, BoardError>;

// Mutation Result Types (using TanStack Query types directly)
export type CreateBoardMutationResult = UseMutationResult<Board, BoardError, CreateBoardMutationVariables, BoardMutationContext>;
export type UpdateBoardMutationResult = UseMutationResult<Board, BoardError, UpdateBoardMutationVariables, BoardMutationContext>;
export type DeleteBoardMutationResult = UseMutationResult<void, BoardError, string, BoardMutationContext>;
export type CreateTaskMutationResult = UseMutationResult<BoardTask, BoardError, CreateTaskMutationVariables, TaskMutationContext>;
export type UpdateTaskMutationResult = UseMutationResult<BoardTask, BoardError, UpdateTaskMutationVariables, TaskMutationContext>;

// ✅ ADDED: Custom utility interface for components that need simplified access
export interface SimplifiedQueryResult<TData> {
  data: TData | undefined;
  loading: boolean;
  error: BoardError | null;
  isStale: boolean;
  isFetching: boolean;
  isRefetching: boolean;
  refetch: () => void;
}

export interface SimplifiedMutationResult<TData, TVariables> {
  mutate: (variables: TVariables) => void;
  mutateAsync: (variables: TVariables) => Promise<TData>;
  isPending: boolean;
  isError: boolean;
  isSuccess: boolean;
  error: BoardError | null;
  data: TData | undefined;
  reset: () => void;
}

// ========================================================================
// ZUSTAND STORE TYPES
// ========================================================================

// Store State Interfaces
export interface BoardsStoreState {
  // Core data (same as your existing context)
  boards: Board[];
  loading: boolean;
  error: string | null;
  selectedBoardId: string | null;
  
  // UI state
  isCreateModalOpen: boolean;
  
  // Performance optimization
  lastFetch: Date | null;
  subscriptionActive: boolean;
  
  // Computed data (cached)
  analyticsBoards: Board[];
  hasAnalyticsAccess: boolean;
}

export interface SingleBoardStoreState {
  // Core data (same as your existing context)
  board: Board | null;
  lists: BoardList[];
  tasks: BoardTask[];
  loading: boolean;
  error: string | null;
  
  // UI state
  selectedTaskId: string | null;
  isTaskModalOpen: boolean;
  isCreateTaskModalOpen: boolean;
  selectedListId: string | null;
  
  // Performance optimization
  lastUpdated: Date | null;
  subscriptionActive: boolean;
  
  // Drag & drop state
  draggedItem: {
    type: 'task' | 'list' | null;
    data: any;
    sourceId: string | null;
  };
}

export interface UIStoreState {
  // Global UI state
  sidebarCollapsed: boolean;
  viewMode: 'board' | 'list' | 'calendar';
  compactView: boolean;
  
  // Modal states
  isCreateBoardModalOpen: boolean;
  isEditBoardModalOpen: boolean;
  isDeleteConfirmModalOpen: boolean;
  
  // Selection state
  selectedItems: {
    boardId: string | null;
    listId: string | null;
    taskId: string | null;
  };
  
  // Search and filters
  searchQuery: string;
  activeFilters: {
    assignedTo: string[];
    priority: string[];
    tags: string[];
    status: string[];
    dateRange?: {
      start: Date;
      end: Date;
    };
  };
  
  // Performance metrics (for debugging)
  performanceMetrics: {
    lastRender: Date | null;
    renderCount: number;
    slowOperations: string[];
  };
}

// Store Action Interfaces
export interface BoardsStoreActions {
  // Data setters (updated by queries)
  setBoards: (boards: Board[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setSelectedBoardId: (boardId: string | null) => void;
  setSubscriptionActive: (active: boolean) => void;
  updateLastFetch: () => void;
  
  // Board management
  addBoard: (board: Board) => void;
  updateBoard: (boardId: string, updates: Partial<Board>) => void;
  removeBoard: (boardId: string) => void;
  
  // UI actions
  setCreateModalOpen: (open: boolean) => void;
  
  // Computed getters (performance optimized)
  getBoardsWithAnalytics: () => Board[];
  getHasAnalyticsAccess: () => boolean;
  canAccessAnalyticsFor: (evalType: string, evalCategory?: string, evalProvider?: string) => boolean;
  
  // Performance helpers
  getPerformanceMetrics: () => {
    totalBoards: number;
    lastFetch: Date | null;
    subscriptionActive: boolean;
    memoryUsage: number;
  };
  
  // Cache management
  clearCache: () => void;
  refreshBoards: () => void;
}

export interface SingleBoardStoreActions {
  // Data setters (updated by queries)
  setBoard: (board: Board | null) => void;
  setLists: (lists: BoardList[]) => void;
  setTasks: (tasks: BoardTask[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setSubscriptionActive: (active: boolean) => void;
  updateLastUpdated: () => void;
  
  // List management
  addList: (list: BoardList) => void;
  updateList: (listId: string, updates: Partial<BoardList>) => void;
  removeList: (listId: string) => void;
  reorderLists: (listIds: string[]) => void;
  
  // Task management
  addTask: (task: BoardTask) => void;
  updateTask: (taskId: string, updates: Partial<BoardTask>) => void;
  removeTask: (taskId: string) => void;
  moveTask: (taskId: string, fromListId: string, toListId: string, newPosition: number) => void;
  
  // UI state management
  setSelectedTaskId: (taskId: string | null) => void;
  setTaskModalOpen: (open: boolean) => void;
  setCreateTaskModalOpen: (open: boolean) => void;
  setSelectedListId: (listId: string | null) => void;
  
  // Drag & drop
  setDraggedItem: (type: 'task' | 'list' | null, data: any, sourceId: string | null) => void;
  clearDraggedItem: () => void;
  
  // Utility getters
  getTaskById: (taskId: string) => BoardTask | undefined;
  getTasksByListId: (listId: string) => BoardTask[];
  getListById: (listId: string) => BoardList | undefined;
  
  // Cache management
  clearCache: () => void;
  refreshBoard: () => void;
}

export interface UIStoreActions {
  // View management
  setSidebarCollapsed: (collapsed: boolean) => void;
  setViewMode: (mode: 'board' | 'list' | 'calendar') => void;
  setCompactView: (compact: boolean) => void;
  
  // Modal management
  setCreateBoardModalOpen: (open: boolean) => void;
  setEditBoardModalOpen: (open: boolean) => void;
  setDeleteConfirmModalOpen: (open: boolean) => void;
  
  // Selection management
  selectBoard: (boardId: string | null) => void;
  selectList: (listId: string | null) => void;
  selectTask: (taskId: string | null) => void;
  clearSelection: () => void;
  
  // Search and filter
  setSearchQuery: (query: string) => void;
  setActiveFilters: (filters: Partial<UIStoreState['activeFilters']>) => void;
  clearFilters: () => void;
  addFilter: (type: keyof UIStoreState['activeFilters'], value: any) => void;
  removeFilter: (type: keyof UIStoreState['activeFilters'], value: any) => void;
  
  // Performance tracking
  recordRender: () => void;
  recordSlowOperation: (operation: string) => void;
  clearPerformanceMetrics: () => void;
  
  // Utility actions
  resetUI: () => void;
  toggleSidebar: () => void;
  cycleViewMode: () => void;
}

// Combined Store Types
export type BoardsStore = BoardsStoreState & BoardsStoreActions;
export type SingleBoardStore = SingleBoardStoreState & SingleBoardStoreActions;
export type UIStore = UIStoreState & UIStoreActions;

// ========================================================================
// PERFORMANCE & OPTIMIZATION TYPES
// ========================================================================

// Cache Strategy Types
export interface CacheStrategy {
  type: 'memory' | 'indexeddb' | 'hybrid';
  ttl: number; // Time to live in milliseconds
  maxSize?: number; // Maximum cache size
  priority: 'high' | 'medium' | 'low';
}

export interface QueryCacheConfig {
  boards: CacheStrategy;
  singleBoard: CacheStrategy;
  analytics: CacheStrategy;
  eval: CacheStrategy;
}

// Performance Monitoring Types
export interface PerformanceMetrics {
  queryTimes: Record<string, number>;
  renderTimes: Record<string, number>;
  cacheHitRate: number;
  totalQueries: number;
  slowQueries: string[];
  memoryUsage: number;
  subscriptionCount: number;
}

export interface QueryMetrics {
  queryKey: QueryKey;
  duration: number;
  cacheHit: boolean;
  dataSize: number;
  timestamp: Date;
  retryCount: number;
}

export interface MutationMetrics {
  mutationKey: string;
  duration: number;
  success: boolean;
  optimisticUpdate: boolean;
  timestamp: Date;
}

// ========================================================================
// REAL-TIME SUBSCRIPTION TYPES
// ========================================================================

// Subscription Management
export interface SubscriptionConfig {
  boardId?: string;
  userId: string;
  collections: ('boards' | 'lists' | 'tasks' | 'analytics')[];
  realTime: boolean;
  batchUpdates: boolean;
}

export interface SubscriptionState {
  active: boolean;
  lastSync: Date | null;
  error: string | null;
  retryCount: number;
  connectionHealth: 'good' | 'poor' | 'disconnected';
}

export interface RealtimeUpdate {
  type: 'board' | 'list' | 'task';
  action: 'created' | 'updated' | 'deleted';
  id: string;
  data?: any;
  timestamp: Date;
  userId: string;
}

// ========================================================================
// ERROR HANDLING TYPES
// ========================================================================

// Enhanced Error Types
export interface QueryError extends BoardError {
  queryKey: QueryKey;
  retryCount: number;
  timestamp: Date;
  context?: any;
}

export interface MutationError extends BoardError {
  mutationKey: string;
  variables: any;
  context?: any;
  timestamp: Date;
}

export interface ErrorRecoveryStrategy {
  maxRetries: number;
  retryDelay: number;
  fallbackToCache: boolean;
  showUserNotification: boolean;
  logToAnalytics: boolean;
}

// ========================================================================
// HOOK CONFIGURATION TYPES
// ========================================================================

// Hook Options for Performance Tuning
export interface UseboardsOptions {
  enableRealTime?: boolean;
  enableCache?: boolean;
  prefetchAnalytics?: boolean;
  backgroundRefresh?: boolean;
  staleTime?: number;
  gcTime?: number;
}

export interface UseSingleBoardOptions {
  boardId: string;
  enableRealTime?: boolean;
  enableCache?: boolean;
  prefetchTasks?: boolean;
  backgroundRefresh?: boolean;
  optimisticUpdates?: boolean;
  batchUpdates?: boolean;
}

export interface UseAnalyticsOptions {
  boardId?: string;
  timeRange?: '7d' | '30d' | '90d' | '6m' | '1y' | 'all';
  enableCache?: boolean;
  refreshInterval?: number;
  computeInBackground?: boolean;
}

// ========================================================================
// UTILITY HELPER TYPES
// ========================================================================

// Type Guards
export type QueryKeyMatcher = (queryKey: QueryKey) => boolean;
export type DataValidator<T> = (data: any) => data is T;
export type CacheKeyGenerator = (...args: any[]) => string;

// Performance Helpers
export interface OptimizationConfig {
  enableVirtualization: boolean;
  batchSize: number;
  debounceMs: number;
  throttleMs: number;
  lazyLoading: boolean;
  prefetchThreshold: number;
}

// Selector Types for Zustand
export type BoardsSelector<T> = (state: BoardsStoreState) => T;
export type SingleBoardSelector<T> = (state: SingleBoardStoreState) => T;
export type UISelector<T> = (state: UIStoreState) => T;

// Store Middleware Types
export interface StoreMiddleware<T> {
  name: string;
  middleware: (config: any) => (set: any, get: any, store: any) => T;
}

export interface PersistConfig {
  name: string;
  version: number;
  partialize?: (state: any) => any;
  onRehydrateStorage?: (state: any) => void;
  migrate?: (persistedState: any, version: number) => any;
}

// ========================================================================
// INTEGRATION TYPES (for external systems)
// ========================================================================

// Firebase Integration
export interface FirebaseConfig {
  enableOffline: boolean;
  cacheSizeBytes: number;
  enableNetwork: boolean;
  enableMultiTabIndexedDbPersistence: boolean;
}

// Analytics Integration
export interface AnalyticsEvent {
  event: string;
  properties: Record<string, any>;
  timestamp: Date;
  userId?: string;
  boardId?: string;
}

// Notification Integration
export interface NotificationConfig {
  enablePush: boolean;
  enableEmail: boolean;
  enableInApp: boolean;
  batchNotifications: boolean;
  quietHours?: {
    start: string; // HH:MM
    end: string;   // HH:MM
  };
}

// ========================================================================
// EXPORT ALL TYPES
// ========================================================================

// Re-export board types for convenience
export * from './board.types';
export * from './user.types';