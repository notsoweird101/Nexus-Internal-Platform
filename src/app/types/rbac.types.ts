import { UserType } from './user.types';

export interface UserPermissions {
  // Section Access
  canAccessUsers: boolean;
  canAccessReports: boolean;
  canAccessTeamAllocation: boolean;
  canAccessAnalytics: boolean;
  canAccessForums: boolean;
  canAccessTraining: boolean;
  canAccessHome: boolean;
    canAccessDataProgression: boolean;
      canAccessAttendance: boolean;
canAccessteams:boolean,
  // Reports Permissions
  canViewAllReports: boolean;
  canViewTeamReports: boolean;
  canViewOwnReports: boolean;

  // Board Permissions
  canCreateBoards: boolean;
  canUpdateBoards: boolean;
  canDeleteBoards: boolean;
  canArchiveBoards: boolean;
  canManageBoardMembers: boolean;
  canViewBoardAnalytics: boolean;

  // List Permissions
  canCreateLists: boolean;
  canUpdateLists: boolean;
  canDeleteLists: boolean;
  canArchiveLists: boolean;
  canCopyLists: boolean;
  canSortLists: boolean;

  // Task Permissions
  canCreateTasks: boolean;
  canUpdateTasks: boolean;
  canDeleteTasks: boolean;
  canArchiveTasks: boolean;
  canDragTasks: boolean;
  canMoveAllTasks: boolean;
  canViewAllTasks: boolean;
  canViewOwnTasks: boolean;
  canAssignTasks: boolean; // ✅ ADDED: Task assignment permission

  // ✅ COMPLETE Forum Permissions (including categories)
  canCreateForums: boolean;
  canUpdateForums: boolean;
  canDeleteForums: boolean;
  canCreateForumCategories: boolean;
  canUpdateForumCategories: boolean;
  canDeleteForumCategories: boolean;
  canCreatePrivateForums: boolean;
  canCreatePrivateForumCategories: boolean;
  canModerateForums: boolean;
  canCreatePostsWithoutModeration: boolean;
  canCreatePrivatePosts: boolean;
  canCreateScheduledPosts: boolean;
  canReceiveReportNotifications: boolean;

  // Training Permissions
  canCreateTraining: boolean;
  canUpdateTraining: boolean;
  canReadTraining: boolean;

  // Analytics Permissions
  canViewFullAnalytics: boolean;
  canViewTeamAnalytics: boolean;
  canViewPersonalAnalytics: boolean;
}

export interface RBACState {
  currentUser: {
    project?: null;
    profileImage?: null;
  name?: string; 
    id: string;
    type: UserType;
    teamMembers: string[];
    boards: string[];
  } | null;
  permissions: UserPermissions | null;
  initialized: boolean;
  loading: boolean;
  error: string | null;
}

// types/rbac.types.ts - Update SectionType

// types/rbac.types.ts - Update SectionType
export type SectionType = 'users' | 'reports' | 'team-allocation' | 'analytics' | 'forums' | 'training' | 'home' | 'Data Progression' | 'attendance' | 'teams'; // ✅ ADD 'attendance'


export type BoardAction = 'create' | 'update' | 'delete' | 'archive' | 'manage-members' | 'view-analytics';
export type ListAction = 'create' | 'update' | 'delete' | 'archive' | 'copy' | 'sort';
export type TaskAction = 'create' | 'update' | 'delete' | 'archive' | 'drag' | 'move-all' | 'view-all' | 'view-own' | 'assign'; // ✅ ADDED: 'assign' action
export type ForumAction = 'create' | 'update' | 'delete' | 'create-categories' | 'update-categories' | 'delete-categories' | 'create-private' | 'create-private-categories' | 'moderate' | 'post-without-moderation' | 'create-private-posts' | 'create-scheduled-posts' | 'receive-reports';
export type TrainingAction = 'create' | 'update' | 'read';
export type AnalyticsScope = 'full' | 'team' | 'personal';
export type { UserType };
