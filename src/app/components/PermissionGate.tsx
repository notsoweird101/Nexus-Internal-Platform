// components/PermissionGate.tsx - Complete fixed version
'use client';

import { ReactNode } from 'react';
import {
  useUserMeta,
  useSectionAccess,
  useTaskPermissions,
  useBoardPermissions,
  useListPermissions,
  useForumPermissions,
  useTrainingPermissions,
  useUserManagementPermissions
} from '../hooks/usePermissions';
import { useRBACStore } from '../stores/rbac-store';
import { SectionType, BoardAction, ListAction, TaskAction, ForumAction, TrainingAction } from '../types/rbac.types';

interface PermissionGateProps {
  children: ReactNode;
  fallback?: ReactNode;
  section?: SectionType;
  boardAction?: BoardAction;
  listAction?: ListAction;
  taskAction?: TaskAction;
  forumAction?: ForumAction;
  trainingAction?: TrainingAction;
  requireAdmin?: boolean;
  requireTeamLead?: boolean;
  requireGeneralAgent?: boolean;
  minimumPermissionLevel?: number;
  canEditUser?: string;
  canManageUserOfType?: string;
  canAccessBoard?: string;
  canViewTasksOf?: string;
  canModerateContentType?: 'forum' | 'comment' | 'post';
  customCheck?: () => boolean;
  requireAll?: boolean;
}

export function PermissionGate({
  children,
  fallback = null,
  section,
  boardAction,
  listAction,
  taskAction,
  forumAction,
  trainingAction,
  requireAdmin,
  requireTeamLead,
  requireGeneralAgent,
  minimumPermissionLevel,
  canEditUser,
  canManageUserOfType,
  canAccessBoard,
  canViewTasksOf,
  canModerateContentType,
  customCheck,
  requireAll = true
}: PermissionGateProps) {
  
  const rbacInitialized = useRBACStore(state => state.initialized);
  const userMeta = useUserMeta();
  const userManagement = useUserManagementPermissions();
  const sectionAccess = section ? useSectionAccess() : null;
  const taskPermissions = taskAction ? useTaskPermissions() : null;
  const boardPermissions = boardAction ? useBoardPermissions() : null;
  const listPermissions = listAction ? useListPermissions() : null;
  const forumPermissions = forumAction ? useForumPermissions() : null;
  const trainingPermissions = trainingAction ? useTrainingPermissions() : null;

  // Wait for RBAC to initialize before deciding access — prevents "Access Denied" flash
  if (!rbacInitialized) return null;

  const checkConditions = (): boolean[] => {
    const conditions: boolean[] = [];

    // Section access check
    if (section && sectionAccess) {
      switch (section) {
        case 'users':
          conditions.push(sectionAccess.users);
          break;
        case 'reports':
          conditions.push(sectionAccess.reports);
          break;
        case 'Data Progression':
          conditions.push(sectionAccess.DataProgression);
          break;
        case 'team-allocation':
          conditions.push(sectionAccess.teamAllocation);
          break;
        case 'analytics':
          conditions.push(sectionAccess.analytics);
          break;
        case 'forums':
          conditions.push(sectionAccess.forums);
          break;
        case 'training':
          conditions.push(sectionAccess.training);
          break;
        case 'home':
          conditions.push(sectionAccess.home);
        case 'attendance':
          conditions.push(sectionAccess.attendance)
        case 'teams':
          conditions.push(sectionAccess.teams)
          break;
      }
    }

    // Board action checks
    if (boardAction && boardPermissions) {
      switch (boardAction) {
        case 'create': conditions.push(boardPermissions.canCreate); break;
        case 'update': conditions.push(boardPermissions.canUpdate); break;
        case 'delete': conditions.push(boardPermissions.canDelete); break;
        case 'archive': conditions.push(boardPermissions.canArchive); break;
        case 'manage-members': conditions.push(boardPermissions.canManageMembers); break;
        case 'view-analytics': conditions.push(boardPermissions.canViewAnalytics); break;
      }
    }

    // List action checks
    if (listAction && listPermissions) {
      switch (listAction) {
        case 'create': conditions.push(listPermissions.canCreate); break;
        case 'update': conditions.push(listPermissions.canUpdate); break;
        case 'delete': conditions.push(listPermissions.canDelete); break;
        case 'archive': conditions.push(listPermissions.canArchive); break;
        case 'copy': conditions.push(listPermissions.canCopy); break;
        case 'sort': conditions.push(listPermissions.canSort); break;
      }
    }

    // Task action checks
    if (taskAction && taskPermissions) {
      switch (taskAction) {
        case 'create': conditions.push(taskPermissions.canCreate); break;
        case 'update': conditions.push(taskPermissions.canUpdate); break;
        case 'delete': conditions.push(taskPermissions.canDelete); break;
        case 'archive': conditions.push(taskPermissions.canArchive); break;
        case 'drag': conditions.push(taskPermissions.canDrag); break;
        case 'move-all': conditions.push(taskPermissions.canMoveAll); break;
        case 'view-all': conditions.push(taskPermissions.canViewAll); break;
        case 'view-own': conditions.push(taskPermissions.canViewOwn); break;
        case 'assign': conditions.push(taskPermissions.canAssign); break;
      }
    }

    // Forum action checks
    if (forumAction && forumPermissions) {
      switch (forumAction) {
        case 'create': conditions.push(forumPermissions.canCreate); break;
        case 'update': conditions.push(forumPermissions.canUpdate); break;
        case 'delete': conditions.push(forumPermissions.canDelete); break;
        case 'create-categories': conditions.push(forumPermissions.canCreateCategories); break;
        case 'update-categories': conditions.push(forumPermissions.canUpdateCategories); break;
        case 'delete-categories': conditions.push(forumPermissions.canDeleteCategories); break;
        case 'create-private': conditions.push(forumPermissions.canCreatePrivate); break;
        case 'create-private-categories': conditions.push(forumPermissions.canCreatePrivateCategories); break;
        case 'moderate': conditions.push(forumPermissions.canModerate); break;
        case 'post-without-moderation': conditions.push(forumPermissions.canPostWithoutModeration); break;
        case 'create-private-posts': conditions.push(forumPermissions.canCreatePrivatePosts); break;
        case 'create-scheduled-posts': conditions.push(forumPermissions.canCreateScheduledPosts); break;
        case 'receive-reports': conditions.push(forumPermissions.canReceiveReports); break;
      }
    }

    // Training action checks
    if (trainingAction && trainingPermissions) {
      switch (trainingAction) {
        case 'create': conditions.push(trainingPermissions.canCreate); break;
        case 'update': conditions.push(trainingPermissions.canUpdate); break;
        case 'read': conditions.push(trainingPermissions.canRead); break;
      }
    }

    // User type checks
    if (requireAdmin) conditions.push(userMeta.isAdmin);
    if (requireTeamLead) conditions.push(userMeta.isTeamLead);
    if (requireGeneralAgent) conditions.push(userMeta.isGeneralAgent);

    // Permission level check
    if (minimumPermissionLevel !== undefined) {
      conditions.push(userMeta.permissionLevel >= minimumPermissionLevel);
    }

    // Advanced checks
    if (canEditUser) conditions.push(userManagement.canEditUserData(canEditUser));
    if (canManageUserOfType) conditions.push(userManagement.canManageUserType(canManageUserOfType as any));
    if (canAccessBoard) conditions.push(userManagement.canAccessBoardData(canAccessBoard));
    if (canViewTasksOf) conditions.push(userManagement.canViewTasksByUser(canViewTasksOf));
    if (canModerateContentType) conditions.push(userManagement.canModerateContent(canModerateContentType));

    // Custom check
    if (customCheck) conditions.push(customCheck());

    return conditions;
  };

  const conditions = checkConditions();
  
  if (conditions.length === 0) return <>{children}</>;

  const hasAccess = requireAll 
    ? conditions.every(condition => condition)
    : conditions.some(condition => condition);

  return hasAccess ? <>{children}</> : <>{fallback}</>;
}

// ✅ FIXED: AdminOnly component - includes both ADMIN and General Agents
export function AdminOnly({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const rbacInitialized = useRBACStore(state => state.initialized);
  const { isAdmin } = useUserMeta();
  if (!rbacInitialized) return null;
  return isAdmin ? <>{children}</> : <>{fallback}</>;
}

export function TeamLeadOnly({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const rbacInitialized = useRBACStore(state => state.initialized);
  const { isTeamLead } = useUserMeta();
  if (!rbacInitialized) return null;
  return isTeamLead ? <>{children}</> : <>{fallback}</>;
}

export function ManagementOnly({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const rbacInitialized = useRBACStore(state => state.initialized);
  const { isAdmin, isTeamLead } = useUserMeta();
  if (!rbacInitialized) return null;
  return (isAdmin || isTeamLead) ? <>{children}</> : <>{fallback}</>;
}

export function BoardManagerOnly({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const { canCreate } = useBoardPermissions();
  return canCreate ? <>{children}</> : <>{fallback}</>;
}

export function ForumModeratorOnly({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const { canModerate } = useForumPermissions();
  return canModerate ? <>{children}</> : <>{fallback}</>;
}
