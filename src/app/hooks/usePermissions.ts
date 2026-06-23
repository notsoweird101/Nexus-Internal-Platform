// hooks/usePermissions.ts
import { useMemo } from 'react';
import { useRBACStore } from '../stores/rbac-store';
import { useShallow } from 'zustand/react/shallow';
import { SectionType } from '../types/rbac.types';

// ✅ OPTIMIZED: Bundled permission hooks (Single subscription each)

// Task-specific permissions bundle
export const useTaskPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canCreate: state.canManageTask('create'),
      canUpdate: state.canManageTask('update'),
      canDelete: state.canManageTask('delete'),
      canArchive: state.canManageTask('archive'),
      canDrag: state.canManageTask('drag'),
      canMoveAll: state.canManageTask('move-all'),
      canViewAll: state.canManageTask('view-all'),
      canViewOwn: state.canManageTask('view-own'),
      canAssign: state.canManageTask('assign'),
    }))
  );

// ✅ NEW: Task filtering helper for server-side filtering
export const useTaskFiltering = () => {
  const { canViewAll, canViewOwn } = useTaskPermissions();
  const currentUserId = useRBACStore(state => state.getCurrentUserId());

  return useMemo(() => ({
    canViewAll,
    canViewOwn,
    currentUserId: currentUserId ?? undefined, // ✅ Convert null to undefined
    
    // Helper to get filter options for server queries
    getFilterOptions: () => ({
      userId: currentUserId ?? undefined, // ✅ Convert null to undefined
      permissions: { canViewAll, canViewOwn }
    }),
    
    // Helper to check if task should be visible (for client-side validation)
    isTaskVisible: (task: { assignedTo: string[] }): boolean => {
      if (canViewAll) return true;
      if (canViewOwn && currentUserId) {
        return task.assignedTo && task.assignedTo.includes(currentUserId);
      }
      return false;
    }
  }), [canViewAll, canViewOwn, currentUserId]);
};

// Board-specific permissions bundle
export const useBoardPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canCreate: state.canManageBoard('create'),
      canUpdate: state.canManageBoard('update'),
      canDelete: state.canManageBoard('delete'),
      canArchive: state.canManageBoard('archive'),
      canManageMembers: state.canManageBoard('manage-members'),
      canViewAnalytics: state.canManageBoard('view-analytics'),
    }))
  );

// List-specific permissions bundle
export const useListPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canCreate: state.canManageList('create'),
      canUpdate: state.canManageList('update'),
      canDelete: state.canManageList('delete'),
      canArchive: state.canManageList('archive'),
      canCopy: state.canManageList('copy'),
      canSort: state.canManageList('sort'),
    }))
  );

// Forum-specific permissions bundle
export const useForumPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canCreate: state.canManageForum('create'),
      canUpdate: state.canManageForum('update'),
      canDelete: state.canManageForum('delete'),
      canCreateCategories: state.canManageForum('create-categories'),
      canUpdateCategories: state.canManageForum('update-categories'),
      canDeleteCategories: state.canManageForum('delete-categories'),
      canCreatePrivate: state.canManageForum('create-private'),
      canCreatePrivateCategories: state.canManageForum('create-private-categories'),
      canModerate: state.canManageForum('moderate'),
      canPostWithoutModeration: state.canManageForum('post-without-moderation'),
      canCreatePrivatePosts: state.canManageForum('create-private-posts'),
      canCreateScheduledPosts: state.canManageForum('create-scheduled-posts'),
      canReceiveReports: state.canManageForum('receive-reports'),
    }))
  );

// Training-specific permissions bundle
export const useTrainingPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canCreate: state.canManageTraining('create'),
      canUpdate: state.canManageTraining('update'),
      canRead: state.canManageTraining('read'),
    }))
  );

// Analytics permissions bundle
export const useAnalyticsPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canViewFull: state.canViewAnalytics('full'),
      canViewTeam: state.canViewAnalytics('team'),
      canViewPersonal: state.canViewAnalytics('personal'),
    }))
  );


// hooks/usePermissions.ts - Update useSectionAccess
export const useSectionAccess = () =>
  useRBACStore(
    useShallow((state) => ({
      users: state.canAccessSection('users'),
      DataProgression: state.canAccessSection('Data Progression'), // ✅ ADD THIS
      reports: state.canAccessSection('reports'),
      teamAllocation: state.canAccessSection('team-allocation'),
      analytics: state.canAccessSection('analytics'),
      forums: state.canAccessSection('forums'),
      training: state.canAccessSection('training'),
      home: state.canAccessSection('home'),
      attendance:state.canAccessSection('attendance'),
      teams: state.canAccessSection('teams')
    }))
  );



// ✅ FIXED: User metadata and role information bundle with stable references
export const useUserMeta = () => {
  const store = useRBACStore(
    useShallow((state) => ({
      currentUser: state.getCurrentUser(),
      userType: state.getUserType(),
      userId: state.getCurrentUserId(),
      isAdmin: state.isAdmin(),
      isTeamLead: state.isTeamLead(),
      isGeneralAgent: state.isGeneralAgent(),
      permissionLevel: state.getPermissionLevel(),
      teamMembers: state.getTeamMembers(),
      userBoards: state.getUserBoards(),
    }))
  );

  // ✅ Cache the result to prevent new object creation on every render
  return useMemo(() => ({
    currentUser: store.currentUser,
    userType: store.userType,
    userId: store.userId,
    isAdmin: store.isAdmin,
    isTeamLead: store.isTeamLead,
    isGeneralAgent: store.isGeneralAgent,
    permissionLevel: store.permissionLevel,
    teamMembers: store.teamMembers,
    userBoards: store.userBoards,
  }), [
    store.currentUser,
    store.userType,
    store.userId,
    store.isAdmin,
    store.isTeamLead,
    store.isGeneralAgent,
    store.permissionLevel,
    store.teamMembers,
    store.userBoards,
  ]);
};

// User management permissions bundle
export const useUserManagementPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canEditUserData: state.canEditUserData,
      canManageUserType: state.canManageUserType,
      canViewUserReports: state.canViewUserReports,
      canAccessBoardData: state.canAccessBoardData,
      canViewTasksByUser: state.canViewTasksByUser,
      canModerateContent: state.canModerateContent,
    }))
  );

// ✅ COMPONENT-SPECIFIC HOOKS (Ultra-optimized for specific UI components)

// Navigation bar permissions (only what navbar needs)
export const useNavbarPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      showUsers: state.canAccessSection('users'),
      showReports: state.canAccessSection('reports'),
      showAnalytics: state.canAccessSection('analytics'),
      showForums: state.canAccessSection('forums'),
      showTraining: state.canAccessSection('training'),
      showTeamAllocation: state.canAccessSection('team-allocation'),
      isAdmin: state.isAdmin(),
      isTeamLead: state.isTeamLead(),
    }))
  );

// Task card permissions (only what task components need)
export const useTaskCardPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canEdit: state.canManageTask('update'),
      canDelete: state.canManageTask('delete'),
      canAssign: state.canManageTask('assign'),
      canDrag: state.canManageTask('drag'),
      canArchive: state.canManageTask('archive'),
    }))
  );

// Board card permissions (only what board components need)
export const useBoardCardPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canEdit: state.canManageBoard('update'),
      canDelete: state.canManageBoard('delete'),
      canManageMembers: state.canManageBoard('manage-members'),
      canViewAnalytics: state.canManageBoard('view-analytics'),
      canArchive: state.canManageBoard('archive'),
    }))
  );

// Forum card permissions (only what forum components need)
export const useForumCardPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canEdit: state.canManageForum('update'),
      canDelete: state.canManageForum('delete'),
      canModerate: state.canManageForum('moderate'),
      canCreatePrivatePosts: state.canManageForum('create-private-posts'),
      canPostWithoutModeration: state.canManageForum('post-without-moderation'),
    }))
  );

// User profile permissions (dynamic based on target user)
export const useUserProfilePermissions = (targetUserId?: string) =>
  useRBACStore(
    useShallow((state) => ({
      canEdit: targetUserId ? state.canEditUserData(targetUserId) : false,
      canViewReports: targetUserId ? state.canViewUserReports(targetUserId) : false,
      canViewTasks: targetUserId ? state.canViewTasksByUser(targetUserId) : false,
      isOwnProfile: state.getCurrentUserId() === targetUserId,
      canManageUser: state.isAdmin() || state.isTeamLead(),
      isAdmin: state.isAdmin(),
    }))
  );

// Dashboard permissions (for main dashboard components)
export const useDashboardPermissions = () => {
  const permissions = useRBACStore(
    useShallow((state) => ({
      canViewFullAnalytics: state.canViewAnalytics('full'),
      canViewTeamAnalytics: state.canViewAnalytics('team'),
      canCreateBoards: state.canManageBoard('create'),
      canCreateTasks: state.canManageTask('create'),
      canAccessUsers: state.canAccessSection('users'),
      canAccessReports: state.canAccessSection('reports'),
      isAdmin: state.isAdmin(),
      isTeamLead: state.isTeamLead(),
      isGeneralAgent: state.isGeneralAgent(),
      userType: state.getUserType(),
      initialized: state.initialized,
    }))
  );

  // ✅ ENHANCED: Fallback logic for admin detection
  return useMemo(() => {
    // If RBAC is not initialized, check localStorage as fallback
    if (!permissions.initialized) {
      const localUserType = typeof window !== 'undefined' ? localStorage.getItem('userTYPE') : null;
      const isAdminFallback = localUserType === 'General Agents' || localUserType === 'ADMIN' || localUserType === 'admin';

      console.warn('🔐 useDashboardPermissions: Using localStorage fallback - isAdmin:', isAdminFallback, 'userType:', localUserType);

      return {
        ...permissions,
        canCreateTasks: isAdminFallback || permissions.canCreateTasks,
        canCreateBoards: isAdminFallback || permissions.canCreateBoards,
        canAccessUsers: isAdminFallback || permissions.canAccessUsers,
        isAdmin: isAdminFallback || permissions.isAdmin,
      };
    }

    return permissions;
  }, [permissions]);
};

// ✅ FIXED: Comprehensive hook with cached result
export const useComprehensivePermissions = () => {
  const store = useRBACStore(
    useShallow((state) => ({
      // Section access
      sections: {
        users: state.canAccessSection('users'),
        reports: state.canAccessSection('reports'),
        teamAllocation: state.canAccessSection('team-allocation'),
        analytics: state.canAccessSection('analytics'),
        forums: state.canAccessSection('forums'),
        training: state.canAccessSection('training'),
        home: state.canAccessSection('home'),
      },
      
      // Task permissions
      tasks: {
        canCreate: state.canManageTask('create'),
        canUpdate: state.canManageTask('update'),
        canDelete: state.canManageTask('delete'),
        canArchive: state.canManageTask('archive'),
        canDrag: state.canManageTask('drag'),
        canMoveAll: state.canManageTask('move-all'),
        canViewAll: state.canManageTask('view-all'),
        canViewOwn: state.canManageTask('view-own'),
        canAssign: state.canManageTask('assign'),
      },
      
      // Board permissions
      boards: {
        canCreate: state.canManageBoard('create'),
        canUpdate: state.canManageBoard('update'),
        canDelete: state.canManageBoard('delete'),
        canArchive: state.canManageBoard('archive'),
        canManageMembers: state.canManageBoard('manage-members'),
        canViewAnalytics: state.canManageBoard('view-analytics'),
      },
      
      // List permissions
      lists: {
        canCreate: state.canManageList('create'),
        canUpdate: state.canManageList('update'),
        canDelete: state.canManageList('delete'),
        canArchive: state.canManageList('archive'),
        canCopy: state.canManageList('copy'),
        canSort: state.canManageList('sort'),
      },
      
      // Forum permissions
      forums: {
        canCreate: state.canManageForum('create'),
        canUpdate: state.canManageForum('update'),
        canDelete: state.canManageForum('delete'),
        canCreateCategories: state.canManageForum('create-categories'),
        canUpdateCategories: state.canManageForum('update-categories'),
        canDeleteCategories: state.canManageForum('delete-categories'),
        canCreatePrivate: state.canManageForum('create-private'),
        canCreatePrivateCategories: state.canManageForum('create-private-categories'),
        canModerate: state.canManageForum('moderate'),
        canPostWithoutModeration: state.canManageForum('post-without-moderation'),
        canCreatePrivatePosts: state.canManageForum('create-private-posts'),
        canCreateScheduledPosts: state.canManageForum('create-scheduled-posts'),
        canReceiveReports: state.canManageForum('receive-reports'),
      },
      
      // Training permissions
      training: {
        canCreate: state.canManageTraining('create'),
        canUpdate: state.canManageTraining('update'),
        canRead: state.canManageTraining('read'),
      },
      
      // Analytics permissions
      analytics: {
        canViewFull: state.canViewAnalytics('full'),
        canViewTeam: state.canViewAnalytics('team'),
        canViewPersonal: state.canViewAnalytics('personal'),
      },
      
      // User meta information
      meta: {
        currentUser: state.getCurrentUser(),
        userType: state.getUserType(),
        userId: state.getCurrentUserId(),
        isAdmin: state.isAdmin(),
        isTeamLead: state.isTeamLead(),
        isGeneralAgent: state.isGeneralAgent(),
        permissionLevel: state.getPermissionLevel(),
        teamMembers: state.getTeamMembers(),
        userBoards: state.getUserBoards(),
      },
      
      // User management
      userManagement: {
        canEditUserData: state.canEditUserData,
        canManageUserType: state.canManageUserType,
        canViewUserReports: state.canViewUserReports,
        canAccessBoardData: state.canAccessBoardData,
        canViewTasksByUser: state.canViewTasksByUser,
        canModerateContent: state.canModerateContent,
      }
    }))
  );

  // ✅ Cache the comprehensive result
  return useMemo(() => store, [
    // Sections
    store.sections.users, store.sections.reports, store.sections.teamAllocation,
    store.sections.analytics, store.sections.forums, store.sections.training,
    store.sections.home,
    
    // Tasks
    store.tasks.canCreate, store.tasks.canUpdate, store.tasks.canDelete,
    store.tasks.canArchive, store.tasks.canDrag, store.tasks.canMoveAll,
    store.tasks.canViewAll, store.tasks.canViewOwn, store.tasks.canAssign,
    
    // Boards
    store.boards.canCreate, store.boards.canUpdate, store.boards.canDelete,
    store.boards.canArchive, store.boards.canManageMembers, store.boards.canViewAnalytics,
    
    // Lists
    store.lists.canCreate, store.lists.canUpdate, store.lists.canDelete,
    store.lists.canArchive, store.lists.canCopy, store.lists.canSort,
    
    // Forums
    store.forums.canCreate, store.forums.canUpdate, store.forums.canDelete,
    store.forums.canCreateCategories, store.forums.canUpdateCategories,
    store.forums.canDeleteCategories, store.forums.canCreatePrivate,
    store.forums.canCreatePrivateCategories, store.forums.canModerate,
    store.forums.canPostWithoutModeration, store.forums.canCreatePrivatePosts,
    store.forums.canCreateScheduledPosts, store.forums.canReceiveReports,
    
    // Training
    store.training.canCreate, store.training.canUpdate, store.training.canRead,
    
    // Analytics
    store.analytics.canViewFull, store.analytics.canViewTeam, store.analytics.canViewPersonal,
    
    // Meta
    store.meta.currentUser, store.meta.userType, store.meta.userId,
    store.meta.isAdmin, store.meta.isTeamLead, store.meta.isGeneralAgent,
    store.meta.permissionLevel, store.meta.teamMembers, store.meta.userBoards,
    
    // User Management (function references don't need to be in deps if they're stable)
  ]);
};

// ✅ LEGACY SUPPORT: Keep old usePermissions name for backwards compatibility
export const usePermissions = useComprehensivePermissions;

// ✅ ADVANCED HOOKS: For complex permission logic

// Dynamic permission checking for arrays of permissions
export const useDynamicPermissions = (requiredChecks: Array<{
  type: 'section' | 'board' | 'task' | 'forum' | 'training';
  action: string;
  id: string;
}>) =>
  useRBACStore(
    useShallow((state) => {
      const results: Record<string, boolean> = {};
      
      requiredChecks.forEach(({ type, action, id }) => {
        switch (type) {
          case 'section':
            results[id] = state.canAccessSection(action as SectionType);
            break;
          case 'board':
            results[id] = state.canManageBoard(action as any);
            break;
          case 'task':
            results[id] = state.canManageTask(action as any);
            break;
          case 'forum':
            results[id] = state.canManageForum(action as any);
            break;
          case 'training':
            results[id] = state.canManageTraining(action as any);
            break;
          default:
            results[id] = false;
        }
      });
      
      return results;
    })
  );

// Conditional permissions based on user relationship
export const useConditionalPermissions = (targetUserId?: string, boardId?: string) =>
  useRBACStore(
    useShallow((state) => ({
      canEditThisUser: targetUserId ? state.canEditUserData(targetUserId) : false,
      canViewThisUserReports: targetUserId ? state.canViewUserReports(targetUserId) : false,
      canViewThisUserTasks: targetUserId ? state.canViewTasksByUser(targetUserId) : false,
      canAccessThisBoard: boardId ? state.canAccessBoardData(boardId) : false,
      isOwnProfile: targetUserId ? state.getCurrentUserId() === targetUserId : false,
    }))
  );

// ✅ INDIVIDUAL HOOKS: For specific single permission checks (when you only need one)
export const useCanAccessSection = (section: SectionType) =>
  useRBACStore(state => state.canAccessSection(section));

export const useIsAdmin = () => 
  useRBACStore(state => state.isAdmin());

export const useIsTeamLead = () => 
  useRBACStore(state => state.isTeamLead());

export const useCurrentUserType = () => 
  useRBACStore(state => state.getUserType());

export const useCurrentUserId = () => 
  useRBACStore(state => state.getCurrentUserId());

// ✅ SPECIALIZED HOOKS: For specific business logic

// Team management permissions (for team lead components)
export const useTeamManagementPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      isTeamLead: state.isTeamLead(),
      teamMembers: state.getTeamMembers(),
      canViewTeamAnalytics: state.canViewAnalytics('team'),
      canViewTeamReports: state.canViewUserReports,
      canManageTeamTasks: state.canManageTask('view-all'),
    }))
  );

// Content moderation permissions (for moderator components)
export const useModerationPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      canModerateForums: state.canManageForum('moderate'),
      canModerateComments: state.canModerateContent('comment'),
      canModeratePosts: state.canModerateContent('post'),
      canReceiveReports: state.canManageForum('receive-reports'),
      canCreateScheduledPosts: state.canManageForum('create-scheduled-posts'),
    }))
  );

// Administrative permissions (for admin components)
export const useAdminPermissions = () =>
  useRBACStore(
    useShallow((state) => ({
      isAdmin: state.isAdmin() || state.isGeneralAgent(), // ✅ Include General Agents
      canAccessUsers: state.canAccessSection('users'),
      canViewAllReports: state.canViewAnalytics('full'),
      canManageAllBoards: state.canManageBoard('create'),
      canCreateTraining: state.canManageTraining('create'),
      canManageUserTypes: state.canManageUserType,
    }))
  );
