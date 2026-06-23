// /boards/_types/index.ts
/**
 * PURPOSE: Centralized type exports for the boards module
 * USAGE: Import all types from a single location
 * UPDATED: Added TanStack Query + Zustand types
 */

// Core board types (your existing types)
export * from './board.types';

// Store types (Zustand)



// Re-export commonly used types with aliases for convenience
export type {
  Board,
  BoardList,
  BoardTask,
  CreateBoardData,
  UpdateBoardData,
  CreateListData,
  CreateTaskData,
  BoardAnalytics,
  TaskCompletionData,
  LinkPreview,
  TaskAttachment,
  EvalConfig,
  EvalOption,
  DEFAULT_BOARD_SETTINGS,
  DEFAULT_LISTS
} from './board.types';

export type {
  BoardsStore,
  SingleBoardStore,
  UIStore,
  BoardsStoreState,
  SingleBoardStoreState,
  UIStoreState,
  BoardsQueryResult,
  BoardQueryResult,
  BoardTasksQueryResult,
  CreateBoardMutationResult,
} from './infrastructure.types';

