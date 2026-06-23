// config/permissions-matrix.ts - Complete fixed version
import { truncate } from 'node:fs/promises';
import { UserType, UserPermissions } from '../types/rbac.types';

export const getPermissionsForUserType = (userType: UserType): UserPermissions => {
  const basePermissions: UserPermissions = {
    canAccessHome: true,
    canAccessUsers: false,
    canAccessReports: true,
    canAccessTeamAllocation: true,
    canAccessAnalytics: true,
    canAccessForums: true,
    canAccessTraining: true,
    canAccessDataProgression: true,
      canAccessAttendance: true,
      canAccessteams:false,
    canViewAllReports: false,
    canViewTeamReports: false,
    canViewOwnReports: true,

    canCreateBoards: false,
    canUpdateBoards: false,
    canDeleteBoards: false,
    canArchiveBoards: false,
    canManageBoardMembers: false,
    canViewBoardAnalytics: false,

    canCreateLists: false,
    canUpdateLists: false,
    canDeleteLists: false,
    canArchiveLists: false,
    canCopyLists: false,
    canSortLists: false,

    canCreateTasks: false,
    canUpdateTasks: false,
    canDeleteTasks: false,
    canArchiveTasks: false,
    canDragTasks: false,
    canMoveAllTasks: false,
    canViewAllTasks: false,
    canViewOwnTasks: true,

    canCreateForums: false,
    canUpdateForums: false,
    canDeleteForums: false,
    canCreateForumCategories: false,
    canUpdateForumCategories: false,
    canDeleteForumCategories: false,
    canCreatePrivateForums: false,
    canCreatePrivateForumCategories: false,
    canModerateForums: false,
    canCreatePostsWithoutModeration: false,
    canCreatePrivatePosts: false,
    canCreateScheduledPosts: false,
    canReceiveReportNotifications: false,

    canCreateTraining: false,
    canUpdateTraining: false,
    canReadTraining: true,

    canViewFullAnalytics: false,
    canViewTeamAnalytics: false,
    canViewPersonalAnalytics: true,
    canAssignTasks: false
  };

  // ✅ Enhanced normalization function
  const normalizeUserType = (type: string): UserType => {
    const typeStr = String(type).trim();
    
    const typeMap: Record<string, UserType> = {
      'admin': 'ADMIN',
      'Admin': 'ADMIN', 
      'ADMIN': 'ADMIN',
      'general agents': 'ADMIN',
      'General Agents': 'ADMIN',
      'GENERAL AGENTS': 'ADMIN',
      'General agents': 'ADMIN',
      'generalagents': 'ADMIN',
      'domain expert': 'Domain Expert',
      'Domain Expert': 'Domain Expert',
      'DOMAIN EXPERT': 'Domain Expert',
      'domain expert tl': 'Domain Expert TL',
      'Domain Expert TL': 'Domain Expert TL',
      'DOMAIN EXPERT TL': 'Domain Expert TL',
      'in-house team': 'In-House Team',
      'In-House Team': 'In-House Team',
      'IN-HOUSE TEAM': 'In-House Team',
      'in-house team tl': 'In-House Team TL',
      'In-House Team TL': 'In-House Team TL',
      'IN-HOUSE TEAM TL': 'In-House Team TL',
      'agent trainer': 'Agent Trainer',
      'Agent Trainer': 'Agent Trainer',
      'AGENT TRAINER': 'Agent Trainer',
      'agent trainer tl': 'Agent Trainer TL',
      'Agent Trainer TL': 'Agent Trainer TL',
      'AGENT TRAINER TL': 'Agent Trainer TL',
    };
    
    return typeMap[typeStr] || typeStr as UserType;
  };
  
  const normalizedUserType = normalizeUserType(userType);
  
  switch (normalizedUserType) {
    case 'ADMIN':
      return {
        ...basePermissions,
        canAccessUsers: true,
        canAccessDataProgression: true,
        canAccessteams:true,
        canViewAllReports: true,
        canCreateBoards: true,
        canUpdateBoards: true,
        canDeleteBoards: true,
        canArchiveBoards: true,
        canManageBoardMembers: true,
        canViewBoardAnalytics: true,
        canCreateLists: true,
        canUpdateLists: true,
        canDeleteLists: true,
        canArchiveLists: true,
        canCopyLists: true,
        canSortLists: true,
        canCreateTasks: true,
        canUpdateTasks: true,
        canDeleteTasks: true,
        canArchiveTasks: true,
        canDragTasks: true,
        canMoveAllTasks: true,
        canViewAllTasks: true,
        canCreateForums: true,
        canUpdateForums: true,
        canDeleteForums: true,
        canCreateForumCategories: true,
        canUpdateForumCategories: true,
        canDeleteForumCategories: true,
        canCreatePrivateForums: true,
        canCreatePrivateForumCategories: true,
        canModerateForums: true,
        canCreatePostsWithoutModeration: true,
        canCreatePrivatePosts: true,
        canCreateScheduledPosts: true,
        canReceiveReportNotifications: true,
        canCreateTraining: true,
        canUpdateTraining: true,
        canViewFullAnalytics: true,
        canAssignTasks: true
      };

    case 'Domain Expert TL':
    case 'In-House Team TL':
    case 'Agent Trainer TL':
      return {
        ...basePermissions,
        canAccessteams: true,
        canViewTeamReports: true,
        canCreateBoards: true,
        canUpdateBoards: true,
        canDeleteBoards: true,
        canArchiveBoards: true,
        canManageBoardMembers: true,
        canViewBoardAnalytics: true,
        canCreateLists: true,
        canUpdateLists: true,
        canDeleteLists: true,
        canArchiveLists: true,
        canCopyLists: true,
        canSortLists: true,
        canCreateTasks: true,
        canUpdateTasks: true,
        canDeleteTasks: true,
        canArchiveTasks: true,
        canDragTasks: true,
        canMoveAllTasks: true,
        canViewAllTasks: true,
        canModerateForums: true,
        canCreatePostsWithoutModeration: true,
        canCreatePrivatePosts: true,
        canCreateScheduledPosts: true,
        canReceiveReportNotifications: true,
        canViewTeamAnalytics: true,
        canAssignTasks: true
      };

    case 'Domain Expert':
    case 'In-House Team':
    case 'Agent Trainer':
      return basePermissions;

    default:
      console.warn('⚠️ Unknown user type in permissions matrix:', userType);
      return basePermissions;
  }
};

export const USER_TYPE_HIERARCHY = {
  'ADMIN': 5,
  'Domain Expert TL': 3,
  'In-House Team TL': 3,
  'Agent Trainer TL': 3,
  'Domain Expert': 2,
  'In-House Team': 2,
  'Agent Trainer': 2,
} as const;

export const TEAM_LEAD_TYPES: UserType[] = [
  'Domain Expert TL',
  'In-House Team TL',
  'Agent Trainer TL'
];

export const ADMIN_TYPES: UserType[] = [
  'ADMIN',
];

// ✅ Helper function for consistent normalization
export const normalizeUserType = (userType: string): UserType => {
  const typeStr = String(userType).trim();
  
  const typeMap: Record<string, UserType> = {
    'admin': 'ADMIN',
    'Admin': 'ADMIN', 
    'ADMIN': 'ADMIN',
    'general agents': 'ADMIN',
    'General Agents': 'ADMIN',
    'GENERAL AGENTS': 'ADMIN',
    'General agents': 'ADMIN',
    'generalagents': 'ADMIN',
    'domain expert': 'Domain Expert',
    'Domain Expert': 'Domain Expert',
    'DOMAIN EXPERT': 'Domain Expert',
    'domain expert tl': 'Domain Expert TL',
    'Domain Expert TL': 'Domain Expert TL',
    'DOMAIN EXPERT TL': 'Domain Expert TL',
    'in-house team': 'In-House Team',
    'In-House Team': 'In-House Team',
    'IN-HOUSE TEAM': 'In-House Team',
    'in-house team tl': 'In-House Team TL',
    'In-House Team TL': 'In-House Team TL',
    'IN-HOUSE TEAM TL': 'In-House Team TL',
    'agent trainer': 'Agent Trainer',
    'Agent Trainer': 'Agent Trainer',
    'AGENT TRAINER': 'Agent Trainer',
    'agent trainer tl': 'Agent Trainer TL',
    'Agent Trainer TL': 'Agent Trainer TL',
    'AGENT TRAINER TL': 'Agent Trainer TL',
  };

  return typeMap[typeStr] || typeStr as UserType;
};
