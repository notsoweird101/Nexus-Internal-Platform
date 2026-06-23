// /boards/_types/board.types.ts
/**
 * PURPOSE: Enhanced type definitions for board management system with analytics and multi-user completion
 * FEATURES: File attachments, links, link previews, notifications, admin permissions, analytics tracking
 * UPDATED: Added task completion tracking, time analytics, workflow insights, and TanStack Query compatibility + COMMENTS
 */

import { Timestamp } from 'firebase/firestore';

// Link Preview interface (consistent with linkPreviewService)
export interface LinkPreview {
  url: string;
  title?: string;
  description?: string;
  domain?: string;
  logo?: string;
  screenshot?: string; // Firebase Storage URL (simplified from service)
  image?: string; // Original image from site
  favicon?: string;
  extractedAt: Date;
  cached: boolean;
}

// Task completion tracking for individual users
export interface TaskCompletion {
  userId: string;
  completedAt: Date | Timestamp;
  timeSpentDays?: number; // Time tracking in days, not minutes
  completionNote?: string; // Optional: completion comments
}

// Task status change tracking for analytics
export interface TaskStatusChange {
  fromStatus: 'todo' | 'in-progress' | 'review' | 'done';
  toStatus: 'todo' | 'in-progress' | 'review' | 'done';
  changedAt: Date | Timestamp;
  changedBy: string;
  timeInPreviousStatusDays?: number; // Days spent in previous status
}

// Task assignment tracking - simplified, no acceptance needed
export interface TaskAssignment {
  userId: string;
  assignedAt: Date | Timestamp; // ✅ No FieldValue - arrays can't have serverTimestamp
  assignedBy: string;
  startedAt?: Date | Timestamp;
}


// ========================================================================
// COMMENTS SYSTEM TYPES
// ========================================================================

// ✅ FIXED: Task comment interface with proper null/undefined handling
export interface TaskComment {
  id: string;
  taskId: string;
  boardId: string;
  content: string;
  authorId: string;
  authorName: string;
  authorType: string;
  // ✅ REMOVED: authorProject property entirely
  authorProfileImage?: string; // ✅ FIXED: Changed from string | undefined to optional string
  mentions: string[];
  attachments: CommentAttachment[];
  replyTo?: string; // ✅ FIXED: Changed from string | undefined to optional string
  isEdited: boolean;
  editedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Comment attachment interface
export interface CommentAttachment {
  name: string;
  url: string | null; // ✅ CHANGED: Allow null URLs
  size: number;
  type: string;
  uploadedAt: Date;
}

// Create comment data
export interface CreateCommentData {
  authorId: string;
  content: string;
  mentions?: string[];
  attachments?: CommentAttachment[];
  replyTo?: string;
  
  // ✅ ADD: Missing author fields your component is trying to assign
  authorName: string;
  authorType: string; // Changed from 'USER' | 'SYSTEM' to string to accept 'ADMIN'
  authorProfileImage?: string | null; // Allow null values
  authorProject?: string | null; // Allow null values
}

// Update comment data
export interface UpdateCommentData {
  content: string;
  mentions?: string[];
  attachments?: CommentAttachment[]; // ✅ ADD: Missing attachments field
}

// ✅ FIXED: Enhanced Task type with proper dueDate handling
export interface BoardTask {
  id: string;
  boardId: string;
  listId: string;
  title: string;
  description?: string;
  assignedTo: string[];
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in-progress' | 'review' | 'done';
  position: number;
  tags: string[];
  links?: string[]; // Array of URLs
  linkPreviews?: LinkPreview[]; // Stored link previews with screenshots
  attachments?: TaskAttachment[]; // File attachments
  dueDate?: Date | Timestamp; // ✅ FIXED: Proper handling of Date | Timestamp
  
  // Multi-user completion tracking
  completions: TaskCompletion[]; // Track individual user completions
  isFullyCompleted: boolean; // True only when ALL assigned users have completed
  
  // Analytics & workflow tracking
  statusHistory: TaskStatusChange[]; // Track all status changes
  assignmentHistory: TaskAssignment[]; // Track assignment changes
  totalTimeSpentDays?: number; // Total days spent across all users
  estimatedDays?: number; // Original time estimate in days
  actualDays?: number; // Actual time spent in days
  
  // Time tracking
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
  startedAt?: Timestamp | Date; // When first user started working
  firstCompletedAt?: Timestamp | Date; // When first user completed
  fullyCompletedAt?: Timestamp | Date; // When all users completed
  
  // Original fields
  createdBy: string;
  
  // Analytics metadata
  cycleTimeDays?: number; // Time from creation to full completion (days)
  leadTimeDays?: number; // Time from assignment to completion (days)
  waitTimeDays?: number; // Time spent waiting between status changes
}

// File attachment interface
export interface TaskAttachment {
  name: string;
  url: string | null; // ✅ CHANGED: Allow null URLs
  size: number;
  type: string;
  uploadedAt: Date;
}

// Enhanced Board List interface with analytics
export interface BoardList {
  id: string;
  boardId: string;
  name: string;
  description?: string;
  position: number;
  color: string;
  archived?: boolean;
  archivedAt?: Date | Timestamp;
  archivedBy?: string;
  isNewlyCreated?: boolean; 
  createdVia?: 'add' | 'copy' | 'unknown'; 
    tasks?: BoardTask[];
  
  // Analytics fields
  taskCount?: number; // Current number of tasks
  completedTaskCount?: number; // Number of completed tasks
  averageTaskTimeDays?: number; // Average time tasks spend in this list (days)
  
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
}

// Enhanced Board interface with analytics
export interface Board {
  id: string;
  name: string;
  description?: string;
  members: string[];
  createdBy: string;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
  archivedAt?: Timestamp | Date;
  isDefault: boolean;
  settings: BoardSettings;
  evalConfigs?: EvalConfig[];
  
  // Analytics metadata
  totalTasks?: number;
  completedTasks?: number;
  activeMembers?: number;
  averageCompletionTime?: number; // Average task completion time in days
  productivityScore?: number; // Calculated productivity metric
}

// Board Settings
export interface BoardSettings {
  allowComments: boolean;
  allowFileUploads: boolean;
  allowLinkPreviews?: boolean;
  maxFileSize: number; // in MB
  allowedFileTypes: string[];
  emailNotifications: boolean;
  autoArchiveCompleted: boolean;
  
  // Analytics settings
  enableTimeTracking?: boolean;
  requireCompletionNotes?: boolean;
  trackProductivityMetrics?: boolean;
}

// Default board settings
export const DEFAULT_BOARD_SETTINGS: BoardSettings = {
  allowComments: true,
  allowFileUploads: true,
  allowLinkPreviews: true,
  maxFileSize: 50, // Increased for larger files like DMG
  allowedFileTypes: [
    // Images
    'image/jpeg',
    'image/jpg', 
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
    
    // Documents
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/json',
    
    // Microsoft Office
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
    'application/msword', // .doc
    'application/vnd.ms-excel', // .xls
    'application/vnd.ms-powerpoint', // .ppt
    
    // Apple iWork
    'application/vnd.apple.pages', // .pages
    'application/vnd.apple.numbers', // .numbers
    'application/vnd.apple.keynote', // .key
    
    // Archives & Installers
    'application/x-apple-diskimage', // .dmg
    'application/zip',
    'application/x-zip-compressed',
    'application/x-rar-compressed',
    'application/x-7z-compressed',
    
    // Other common formats
    'text/markdown',
    'application/rtf',
    'text/xml',
    'application/xml'
  ],
  emailNotifications: true,
  autoArchiveCompleted: false,
  enableTimeTracking: true,
  requireCompletionNotes: false,
  trackProductivityMetrics: true
};

// Analytics interfaces
export interface BoardAnalytics {
  boardId: string;
  generatedAt: Date;
  
  // Overview metrics
  overview: {
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    todoTasks: number;
    overdueTasksCount: number;
    averageCompletionTime: number; // days
    boardHealthScore: number; // 0-100
    productivityTrend: 'up' | 'down' | 'stable';
  };
  
  // Task status distribution
  statusBreakdown: Array<{
    name: string;
    value: number;
    color: string;
    percentage: number;
  }>;
  
  // Completion trends over time
  completionTrend: Array<{
    date: string;
    completed: number;
    created: number;
    moved: number; // Tasks moved between lists
  }>;
  
  // Member contributions
  memberContributions: Array<{
    userId: string;
    name: string;
    assigned: number;
    completed: number;
    averageCompletionTime: number;
    productivityScore: number;
    lastActive: string;
  }>;
  
  // Time in each status/list
  timeInStatus: Array<{
    status: string;
    listName: string;
    avgDays: number;
    color: string;
    taskCount: number;
  }>;
  
  // Tag/label analysis
  tagAnalysis: Array<{
    tag: string;
    count: number;
    completionRate: number;
    averageTime: number;
    color: string;
  }>;
  
  // Deadline performance
  deadlinePerformance: {
    onTime: number;
    late: number;
    upcoming: number;
    noDeadline: number;
    averageDelayDays: number;
  };
  
  // Flow efficiency (advanced)
  flowMetrics: {
    cycleTimeDays: number; // Average time from start to completion (days)
    leadTimeDays: number; // Average time from creation to completion (days)
    throughputPerWeek: number; // Tasks completed per week
    workInProgress: number; // Current WIP
    blockerTimeDays: number; // Time spent blocked/waiting (days)
  };
  
  // Bottleneck analysis
  bottlenecks: Array<{
    listId: string;
    listName: string;
    avgTimeStuckDays: number; // days
    taskCount: number;
    severity: 'low' | 'medium' | 'high';
  }>;
}

// Eval Configuration (for analytics)
export interface EvalConfig {
  evalType: string;
  evalCategory?: string;
  evalProvider?: string;
  includeAllSubItems?: boolean;
}

// Eval Option (for dropdowns)
export interface EvalOption {
  value: string;
  label: string;
}

// Create Board Data
export interface CreateBoardData {
  name: string;
  description?: string;
  members: string[];
  createdBy: string;
  isDefault?: boolean;
  settings?: Partial<BoardSettings>;
}

// Update Board Data
export interface UpdateBoardData {
  name?: string;
  description?: string;
  members?: string[];
  settings?: Partial<BoardSettings>;
  evalConfigs?: EvalConfig[];
  archivedAt?: Date | Timestamp;
}

// ✅ FIX: Type compatibility helper for TanStack Query mutations
export interface UpdateBoardDataFixed extends Omit<UpdateBoardData, 'settings'> {
  settings?: BoardSettings; // Make it full BoardSettings, not Partial
}

// ✅ FIX: Helper function to merge settings properly for type compatibility
export function mergeUpdateBoardData(updates: UpdateBoardData, currentBoard?: Board): UpdateBoardDataFixed {
  const merged: UpdateBoardDataFixed = { 
    name: updates.name,
    description: updates.description,
    members: updates.members,
    evalConfigs: updates.evalConfigs
  };
  
  // Handle settings merge properly to fix TypeScript incompatibility
  if (updates.settings && currentBoard?.settings) {
    merged.settings = {
      ...currentBoard.settings,
      ...updates.settings
    } as BoardSettings; // Cast to full BoardSettings
  } else if (updates.settings) {
    merged.settings = {
      ...DEFAULT_BOARD_SETTINGS,
      ...updates.settings
    } as BoardSettings; // Cast to full BoardSettings
  } else if (currentBoard?.settings) {
    merged.settings = currentBoard.settings; // Keep existing settings
  }
  
  return merged;
}

// ✅ Alternative: Direct conversion function for mutations
export function convertUpdateDataToPartialBoard(updates: UpdateBoardData): Partial<Board> {
  // Explicitly type the result to avoid the Partial<BoardSettings> issue
  const result: Partial<Board> = {};
  
  if (updates.name !== undefined) result.name = updates.name;
  if (updates.description !== undefined) result.description = updates.description;
  if (updates.members !== undefined) result.members = updates.members;
  if (updates.evalConfigs !== undefined) result.evalConfigs = updates.evalConfigs;
  
  // Handle settings conversion carefully
  if (updates.settings !== undefined) {
    result.settings = {
      ...DEFAULT_BOARD_SETTINGS,
      ...updates.settings
    };
  }
  
  return result;
}

// Enhanced Create List Data
export interface CreateListData {
  name: string;
  description?: string;
  color?: string;
  position?: number;
  archived?: boolean;

  // ✅ NEW — optional flags so the compiler is happy
  isNewlyCreated?: boolean;
  createdVia?: 'add' | 'copy' | 'unknown';
}

// Enhanced Create Task Data with analytics tracking
// In your board.types.ts file, update CreateTaskData interface:
export interface CreateTaskData {
  listId: string;
  title: string;
  description?: string; // Optional
  assignedTo?: string[]; // Optional - don't pass empty arrays
  priority?: 'low' | 'medium' | 'high';
  tags?: string[]; // Optional - don't pass empty arrays
  links?: string[]; // Optional - don't pass empty arrays
  linkPreviews?: LinkPreview[]; // Optional - don't pass empty arrays
  attachments?: TaskAttachment[]; // Optional - don't pass empty arrays
  dueDate?: Date; // Optional - only pass valid dates
  position?: number;
  estimatedDays?: number; // Optional - only pass positive numbers
}


// Task completion data for API calls
export interface TaskCompletionData {
  taskId: string;
  userId: string;
  completionNote?: string;
  timeSpentDays?: number; // Time spent in days
}

// Default Lists for new boards with analytics-friendly colors
export const DEFAULT_LISTS: Omit<CreateListData, 'boardId'>[] = [
  {
    name: 'To Do',
    description: 'Tasks that need to be started',
    position: 0,
    color: '#94a3b8' // slate-400
  },
  {
    name: 'In Progress',
    description: 'Tasks currently being worked on',
    position: 1,
    color: '#3b82f6' // blue-500
  },
  {
    name: 'Review',
    description: 'Tasks awaiting review or approval',
    position: 2,
    color: '#f59e0b' // amber-500
  },
  {
    name: 'Done',
    description: 'Completed tasks',
    position: 3,
    color: '#10b981' // emerald-500
  }
];

// Context State Interfaces (for backward compatibility)
export interface BoardsContextState {
  boards: Board[];
  loading: boolean;
  error: string | null;
  selectedBoardId: string | null;
}

export interface SingleBoardContextState {
  board: Board | null;
  lists: BoardList[];
  tasks: BoardTask[];
  loading: boolean;
  error: string | null;
}

// ✅ NEW: TanStack Query + Zustand Store State Interfaces
export interface BoardsStoreState {
  // Core state - exact same as BoardsContext for compatibility
  boards: Board[];
  loading: boolean;
  error: string | null;
  selectedBoardId: string | null;
  
  // UI state
  isCreateModalOpen: boolean;
  
  // Cached analytics data for performance
  analyticsBoards: Board[];
  hasAnalyticsAccess: boolean;
  
  // Real-time subscription management
  subscriptionActive: boolean;
  lastSyncTime: Date | null;
}

export interface SingleBoardStoreState {
  // Core state - exact same as SingleBoardContext for compatibility
  board: Board | null;
  lists: BoardList[];
  tasks: BoardTask[];
  loading: boolean;
  error: string | null;
  
  // UI state for single board
  selectedTaskId: string | null;
  isTaskModalOpen: boolean;
  draggedTask: BoardTask | null;
  
  // Cache management
  lastUpdated: Date | null;
  subscriptionActive: boolean;
}

// ✅ NEW: Query State Types for TanStack Query
export interface QueryStateOptions {
  staleTime?: number;
  gcTime?: number;
  retry?: number;
  enabled?: boolean;
}

export interface MutationStateOptions {
  onSuccess?: (data: any) => void;
  onError?: (error: Error) => void;
  onMutate?: (variables: any) => void;
}

// Permission interface for enhanced access control
export interface UserPermissions {
  canEditBoard: boolean;
  canCreateTasks: boolean;
  canEditTasks: boolean;
  canDeleteTasks: boolean;
  canManageMembers: boolean;
  canDragTasks: boolean;
  canUploadFiles: boolean;
  canViewAnalytics: boolean;
}

// Notification interfaces
export interface TaskNotification {
  type: 'task_assignment' | 'task_update' | 'task_comment' | 'task_due' | 'task_completed' | 'task_partial_completed';
  taskId: string;
  taskTitle: string;
  boardName: string;
  message: string;
  fromUser: string;
  timestamp: Timestamp;
  read: boolean;
}

// Activity log for task history
export interface TaskActivity {
  id: string;
  taskId: string;
  type: 'created' | 'updated' | 'assigned' | 'commented' | 'status_changed' | 'file_uploaded' | 'link_added' | 'completed' | 'uncompleted';
  description: string;
  userId: string;
  timestamp: Timestamp;
  metadata?: {
    oldValue?: any;
    newValue?: any;
    fileName?: string;
    fileUrl?: string;
    linkUrl?: string;
    linkTitle?: string;
    completionNote?: string;
    timeSpent?: number;
  };
}

// Search and filter interfaces
export interface TaskFilter {
  assignedTo?: string[];
  priority?: string[];
  tags?: string[];
  status?: string[];
  dateRange?: {
    start: Date;
    end: Date;
  };
  hasAttachments?: boolean;
  hasLinks?: boolean;
  hasLinkPreviews?: boolean;
  overdue?: boolean;
  fullyCompleted?: boolean; // Filter for multi-user completion status
  partiallyCompleted?: boolean; // Tasks where some but not all users completed
}

export interface BoardSearchParams {
  query?: string;
  filters?: TaskFilter;
  sortBy?: 'created' | 'updated' | 'priority' | 'dueDate' | 'title' | 'completionRate';
  sortOrder?: 'asc' | 'desc';
}

// Enhanced error handling types
export interface BoardErrorContext {
  boardId?: string;
  listId?: string;
  taskId?: string;
  operation?: string;
}

export class BoardError extends Error {
  constructor(
    message: string,
    public code: string,
    public context?: BoardErrorContext
  ) {
    super(message);
    this.name = 'BoardError';
  }
}

// Batch operation types for improved performance
export interface BatchTaskUpdate {
  id: string;
  listId?: string;
  position?: number;
  [key: string]: any;
}

export interface BatchListUpdate {
  id: string;
  position?: number;
  [key: string]: any;
}

// Sort types for enhanced list management
export type TaskSortType = 'newest' | 'oldest' | 'alphabetical' | 'priority' | 'dueDate' | 'completionRate';
export type ListSortType = 'position' | 'name' | 'created' | 'updated';

// Enhanced operation result types
export interface OperationResult<T = any> {
  success: boolean;
  data?: T;
  error?: BoardError;
  timestamp: Date;
}

export interface ListCopyResult extends OperationResult<string> {
  originalListId: string;
  newListId: string;
  tasksCopied: number;
}

export interface TaskMoveResult extends OperationResult {
  taskId: string;
  fromListId: string;
  toListId: string;
  newPosition: number;
}

// Validation helpers
export interface ValidationRule {
  field: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  custom?: (value: any) => boolean | string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings?: string[];
}

// Performance monitoring types
export interface PerformanceMetrics {
  operationType: string;
  duration: number;
  itemCount?: number;
  success: boolean;
  timestamp: Date;
}

// Cache management types
export interface CacheConfig {
  ttl: number; // Time to live in milliseconds
  maxSize: number; // Maximum number of items
  strategy: 'lru' | 'fifo' | 'none';
}

export interface CachedData<T> {
  data: T;
  timestamp: Date;
  ttl: number;
}

// Task completion status for UI
export interface TaskCompletionStatus {
  isUserCompleted: boolean; // Whether current user completed the task
  completedUsers: string[]; // Array of user IDs who completed
  pendingUsers: string[]; // Array of user IDs who haven't completed
  completionPercentage: number; // Percentage of assigned users who completed
  isFullyCompleted: boolean; // Whether all users completed
}

// Analytics time range options
export type AnalyticsTimeRange = '7d' | '30d' | '90d' | '6m' | '1y' | 'all';

// ✅ NEW: Real-time sync types for Firebase integration
export interface SyncState {
  isActive: boolean;
  lastSync: Date | null;
  error: string | null;
  retryCount: number;
}

export interface ConnectionHealth {
  isOnline: boolean;
  hasActiveSubscription: boolean;
  isRecent: boolean;
  isHealthy: boolean;
}

// ✅ NEW: Cache optimization types
export interface CacheMetrics {
  totalQueries: number;
  staleQueries: number;
  freshQueries: number;
  loadingQueries: number;
  errorQueries: number;
  memoryUsage: number;
}


// File attachment interface - ONLY CHANGE THIS  

