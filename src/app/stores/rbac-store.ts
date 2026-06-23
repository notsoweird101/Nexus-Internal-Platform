import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import { 
  UserPermissions, 
  RBACState, 
  SectionType, 
  BoardAction, 
  ListAction, 
  TaskAction, 
  ForumAction, 
  TrainingAction, 
  AnalyticsScope 
} from '../types/rbac.types';
import { UserType } from '../types/user.types';
import { getPermissionsForUserType, TEAM_LEAD_TYPES, ADMIN_TYPES } from '../config/permissions-matrix';
import { permission } from 'node:process';

interface RBACStore extends RBACState {
  // ✅ STABLE REFERENCES: Shared empty arrays/objects to prevent new allocations
  _stableEmptyArray: string[];
  _stableEmptyUser: null;
  
  // ✅ CACHING: For computed values
  _permissionLevelCache: number | null;
  _permissionLevelCacheKey: string | null;
  
  // Initialization
  initializeRBAC: (userId: string, userType: UserType, teamMembers?: string[], boards?: string[]) => void;
  updateUserPermissions: (userType: UserType, teamMembers?: string[], boards?: string[]) => void;
  resetRBAC: () => void;
  
  // Permission checkers
  canAccessSection: (section: SectionType) => boolean;
  canViewUserReports: (targetUserId: string) => boolean;
  canManageBoard: (action: BoardAction) => boolean;
  canManageList: (action: ListAction) => boolean;
  canManageTask: (action: TaskAction) => boolean;
  canManageForum: (action: ForumAction) => boolean;
  canManageTraining: (action: TrainingAction) => boolean;
  canViewAnalytics: (scope: AnalyticsScope, boardAnalyticsConfig?: any) => boolean;
  
  // Advanced permission checkers
  canEditUserData: (targetUserId: string) => boolean;
  canManageUserType: (targetUserType: UserType) => boolean;
  canAccessBoardData: (boardId: string) => boolean;
  canViewTasksByUser: (taskOwnerId: string) => boolean;
  canModerateContent: (contentType: 'forum' | 'comment' | 'post') => boolean;
  
  // Utilities
  isTeamLead: () => boolean;
  isAdmin: () => boolean;
  isGeneralAgent: () => boolean;
  getUserType: () => UserType | null;
  getTeamMembers: () => string[];
  getUserBoards: () => string[];
  getPermissionLevel: () => number;
  getCurrentUserId: () => string | null;
  getCurrentUser: () => RBACState['currentUser'];
  
  // Debug and monitoring
  debugPermissions: () => any;
  validatePermission: (permission: keyof UserPermissions) => boolean;
  getActivePermissions: () => string[];
  getRestrictedActions: () => string[];
}

const initialState: RBACState = {
  currentUser: null,
  permissions: null,
  initialized: false,
  loading: false,
  error: null,
};

// ✅ SHARED STABLE REFERENCES: Create once, reuse everywhere
const STABLE_EMPTY_ARRAY: string[] = [];
const STABLE_EMPTY_USER = null;

export const useRBACStore = create<RBACStore>()(
  devtools(
    persist(
      subscribeWithSelector(
        immer((set, get) => ({
          ...initialState,
          
          // ✅ STABLE REFERENCES: Use shared instances
          _stableEmptyArray: STABLE_EMPTY_ARRAY,
          _stableEmptyUser: STABLE_EMPTY_USER,
          _permissionLevelCache: null,
          _permissionLevelCacheKey: null,

          initializeRBAC: (userId: string, userType: UserType, teamMembers: string[] = [], boards: string[] = []) => {
            console.log('🔐 RBAC: Initializing for user type:', userType, 'with', teamMembers.length, 'team members and', boards.length, 'boards');

            const permissions = getPermissionsForUserType(userType);

            console.log('🔐 RBAC: Generated permissions:', {
              userType,
              canCreateTasks: permissions.canCreateTasks,
              canCreateBoards: permissions.canCreateBoards,
              canViewAllTasks: permissions.canViewAllTasks,
              environment: process.env.NODE_ENV
            });
            
            set(state => {
              state.currentUser = {
                id: userId,
                type: userType,
                // ✅ Use stable references for empty arrays
                teamMembers: teamMembers.length > 0 ? [...teamMembers] : state._stableEmptyArray,
                boards: boards.length > 0 ? [...boards] : state._stableEmptyArray
              };
              state.permissions = permissions;
              state.initialized = true;
              state.loading = false;
              state.error = null;
              
              // ✅ Clear caches when user changes
              state._permissionLevelCache = null;
              state._permissionLevelCacheKey = null;
            });

            console.log('✅ RBAC: Initialized with', get().getActivePermissions().length, 'active permissions for', userType);
          },

updateUserPermissions: (userType: UserType, teamMembers: string[] = [], boards: string[] = []) => {
  console.log('🔄 RBAC: updateUserPermissions called with:', {
    userType,
    typeOf: typeof userType,
    teamMembersCount: teamMembers.length,
    boardsCount: boards.length
  });
  
  // ✅ ENHANCED: Proper normalization with exact mapping
  const normalizeUserType = (type: string): UserType => {
    const typeStr = String(type).trim();
    
    // Define exact mappings for all variations
    const typeMap: Record<string, UserType> = {
      'admin': 'ADMIN',
      'Admin': 'ADMIN', 
      'ADMIN': 'ADMIN',
      'general agents': 'ADMIN',
      'General Agents': 'ADMIN',
      'GENERAL AGENTS': 'ADMIN',
      'General agents': 'ADMIN',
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
  
  console.log('🔄 RBAC: Normalized user type:', {
    original: userType,
    normalized: normalizedUserType
  });
  
  const permissions = getPermissionsForUserType(normalizedUserType);
  
  console.log('📊 RBAC: Calculated permissions:', {
    userType: normalizedUserType,
    canAccessUsers: permissions.canAccessUsers,
    totalPermissions: Object.keys(permissions).length,
    truePermissions: Object.keys(permissions).filter(key => permissions[key as keyof UserPermissions]).length
  });
  
  const state = get();
  
  set(draft => {
    if (draft.currentUser) {
      draft.currentUser.type = normalizedUserType;
      draft.currentUser.teamMembers = teamMembers.length > 0 ? [...teamMembers] : draft._stableEmptyArray;
      draft.currentUser.boards = boards.length > 0 ? [...boards] : draft._stableEmptyArray;
    }
    
    draft.permissions = permissions;
    
    // Clear caches
    draft._permissionLevelCache = null;
    draft._permissionLevelCacheKey = null;
  });

  // ✅ VERIFY the update worked
  setTimeout(() => {
    const newState = get();
    console.log('✅ RBAC: Update verification:', {
      storedUserType: newState.currentUser?.type,
      storedCanAccessUsers: newState.permissions?.canAccessUsers,
      sectionCheck: newState.canAccessSection('users')
    });
  }, 100);

  console.log('✅ RBAC: Updated permissions for', normalizedUserType);
},


          resetRBAC: () => {
            console.log('🔄 RBAC: Resetting to initial state');
            set({ 
              ...initialState,
              _stableEmptyArray: STABLE_EMPTY_ARRAY,
              _stableEmptyUser: STABLE_EMPTY_USER,
              _permissionLevelCache: null,
              _permissionLevelCacheKey: null,
            });
          },

          // ✅ FIXED: All getter methods return stable references
          getUserType: () => {
            const state = get();
            return state.currentUser?.type || null;
          },

          getTeamMembers: () => {
            const state = get();
            const teamMembers = state.currentUser?.teamMembers;
            // ✅ Return stable empty array reference when no team members
            return teamMembers && teamMembers.length > 0 ? teamMembers : state._stableEmptyArray;
          },

          getUserBoards: () => {
            const state = get();
            const boards = state.currentUser?.boards;
            // ✅ Return stable empty array reference when no boards
            return boards && boards.length > 0 ? boards : state._stableEmptyArray;
          },

          getCurrentUserId: () => {
            const state = get();
            return state.currentUser?.id || null;
          },

          getCurrentUser: () => {
            const state = get();
            // ✅ Return stable null reference when no user
            return state.currentUser || state._stableEmptyUser;
          },

          // ✅ CACHED: Expensive computed values
          getPermissionLevel: () => {
            const state = get();
            const userType = state.currentUser?.type;
            const initialized = state.initialized;
            const cacheKey = `${userType}-${initialized}`;
            
            // ✅ Return cached value if key matches
            if (state._permissionLevelCacheKey === cacheKey && state._permissionLevelCache !== null) {
              return state._permissionLevelCache;
            }
            
            if (!userType) return 0;
            
            const levels: Record<string, number> = {
              'ADMIN': 5,
              'Domain Expert TL': 3,
              'In-House Team TL': 3,
              'Agent Trainer TL': 3,
              'Domain Expert': 2,
              'In-House Team': 2,
              'Agent Trainer': 2,
            };
            
            const level = levels[userType] || 0;
            
            // ✅ Cache the result using set to avoid immer overhead
            const currentState = get();
            if (currentState._permissionLevelCacheKey !== cacheKey) {
              set(draft => {
                draft._permissionLevelCache = level;
                draft._permissionLevelCacheKey = cacheKey;
              });
            }
            
            return level;
          },

          // ✅ All permission checking methods remain the same
// stores/rbac-store.ts - Update canAccessSection method
canAccessSection: (section: SectionType) => {
  const { permissions } = get();
  if (!permissions) return false;

  switch (section) {
    case 'users':
      return permissions.canAccessUsers;
    case 'Data Progression': // ✅ ADD THIS CASE
      return permissions.canAccessDataProgression;
    case 'reports':
      return permissions.canAccessReports;
    case 'team-allocation':
      return permissions.canAccessTeamAllocation;
    case 'analytics':
      return permissions.canAccessAnalytics;
    case 'forums':
      return permissions.canAccessForums;
    case 'training':
      return permissions.canAccessTraining;
    case 'home':
      return permissions.canAccessHome;
    case 'attendance':
      return permissions.canAccessAttendance
    case 'teams':
      return permissions.canAccessteams
    default:
      return false;
  }
},


          canViewUserReports: (targetUserId: string) => {
            const { permissions, currentUser } = get();
            if (!permissions || !currentUser) return false;

            if (permissions.canViewAllReports) return true;
            if (permissions.canViewTeamReports && currentUser.teamMembers?.includes(targetUserId)) {
              return true;
            }
            return permissions.canViewOwnReports && currentUser.id === targetUserId;
          },

          canManageBoard: (action: BoardAction) => {
            const { permissions } = get();
            if (!permissions) return false;

            switch (action) {
              case 'create':
                return permissions.canCreateBoards;
              case 'update':
                return permissions.canUpdateBoards;
              case 'delete':
                return permissions.canDeleteBoards;
              case 'archive':
                return permissions.canArchiveBoards;
              case 'manage-members':
                return permissions.canManageBoardMembers;
              case 'view-analytics':
                return permissions.canViewBoardAnalytics;
              default:
                return false;
            }
          },

          canManageList: (action: ListAction) => {
            const { permissions } = get();
            if (!permissions) return false;

            switch (action) {
              case 'create':
                return permissions.canCreateLists;
              case 'update':
                return permissions.canUpdateLists;
              case 'delete':
                return permissions.canDeleteLists;
              case 'archive':
                return permissions.canArchiveLists;
              case 'copy':
                return permissions.canCopyLists;
              case 'sort':
                return permissions.canSortLists;
              default:
                return false;
            }
          },

          canManageTask: (action: TaskAction) => {
            const { permissions } = get();
            if (!permissions) return false;

            switch (action) {
              case 'create':
                return permissions.canCreateTasks;
              case 'update':
                return permissions.canUpdateTasks;
              case 'delete':
                return permissions.canDeleteTasks;
              case 'archive':
                return permissions.canArchiveTasks;
              case 'drag':
                return permissions.canDragTasks;
              case 'move-all':
                return permissions.canMoveAllTasks;
              case 'view-all':
                return permissions.canViewAllTasks;
              case 'view-own':
                return permissions.canViewOwnTasks;
              case 'assign':
                return permissions.canAssignTasks;
              default:
                return false;
            }
          },

          canManageForum: (action: ForumAction) => {
            const { permissions } = get();
            if (!permissions) return false;

            switch (action) {
              case 'create':
                return permissions.canCreateForums;
              case 'update':
                return permissions.canUpdateForums;
              case 'delete':
                return permissions.canDeleteForums;
              case 'create-categories':
                return permissions.canCreateForumCategories;
              case 'update-categories':
                return permissions.canUpdateForumCategories;
              case 'delete-categories':
                return permissions.canDeleteForumCategories;
              case 'create-private':
                return permissions.canCreatePrivateForums;
              case 'create-private-categories':
                return permissions.canCreatePrivateForumCategories;
              case 'moderate':
                return permissions.canModerateForums;
              case 'post-without-moderation':
                return permissions.canCreatePostsWithoutModeration;
              case 'create-private-posts':
                return permissions.canCreatePrivatePosts;
              case 'create-scheduled-posts':
                return permissions.canCreateScheduledPosts;
              case 'receive-reports':
                return permissions.canReceiveReportNotifications;
              default:
                return false;
            }
          },

          canManageTraining: (action: TrainingAction) => {
            const { permissions } = get();
            if (!permissions) return false;

            switch (action) {
              case 'create':
                return permissions.canCreateTraining;
              case 'update':
                return permissions.canUpdateTraining;
              case 'read':
                return permissions.canReadTraining;
              default:
                return false;
            }
          },

          canViewAnalytics: (scope: AnalyticsScope, boardAnalyticsConfig?: any) => {
            const { permissions, currentUser } = get();
            if (!permissions || !currentUser) return false;

            switch (scope) {
              case 'full':
                return permissions.canViewFullAnalytics;
              case 'team':
                return permissions.canViewTeamAnalytics;
              case 'personal':
                return permissions.canViewPersonalAnalytics;
              default:
                if (boardAnalyticsConfig && permissions.canViewFullAnalytics) {
                  return true;
                }
                if (boardAnalyticsConfig && permissions.canViewTeamAnalytics) {
                  return boardAnalyticsConfig.allowedUserTypes?.includes(currentUser.type);
                }
                return permissions.canViewPersonalAnalytics;
            }
          },

          canEditUserData: (targetUserId: string) => {
            const { currentUser } = get();
            if (!currentUser) return false;

            if (currentUser.id === targetUserId) return true;
            if (get().isAdmin()) return true;
            if (get().isTeamLead() && currentUser.teamMembers?.includes(targetUserId)) {
              return true;
            }
            return false;
          },

          canManageUserType: (targetUserType: UserType) => {
            const { currentUser } = get();
            if (!currentUser) return false;

            if (currentUser.type === 'ADMIN') {
              return targetUserType !== 'ADMIN';
            }
            if (TEAM_LEAD_TYPES.includes(currentUser.type)) {
              return !TEAM_LEAD_TYPES.includes(targetUserType) && !ADMIN_TYPES.includes(targetUserType);
            }
            return false;
          },

          canAccessBoardData: (boardId: string) => {
            const { currentUser } = get();
            if (!currentUser) return false;

            if (currentUser.boards.includes(boardId)) return true;
            if (get().isAdmin()) return true;
            return false;
          },

          canViewTasksByUser: (taskOwnerId: string) => {
            const { permissions, currentUser } = get();
            if (!permissions || !currentUser) return false;

            if (permissions.canViewAllTasks) return true;
            if (permissions.canViewOwnTasks && currentUser.id === taskOwnerId) return true;
            if (get().isTeamLead() && currentUser.teamMembers?.includes(taskOwnerId)) {
              return true;
            }
            return false;
          },

          canModerateContent: (contentType: 'forum' | 'comment' | 'post') => {
            const { permissions } = get();
            if (!permissions) return false;

            switch (contentType) {
              case 'forum':
              case 'comment':
              case 'post':
                return permissions.canModerateForums;
              default:
                return false;
            }
          },

          isTeamLead: () => {
            const { currentUser } = get();
            return currentUser ? TEAM_LEAD_TYPES.includes(currentUser.type) : false;
          },

          isAdmin: () => {
            const { currentUser } = get();
            return currentUser ? ADMIN_TYPES.includes(currentUser.type) : false;
          },

          isGeneralAgent: () => false,

          validatePermission: (permission: keyof UserPermissions) => {
            const { permissions } = get();
            return permissions ? permissions[permission] : false;
          },

          getActivePermissions: () => {
            const { permissions } = get();
            if (!permissions) return [];
            
            return Object.entries(permissions)
              .filter(([_, value]) => value)
              .map(([key]) => key);
          },

          getRestrictedActions: () => {
            const { permissions } = get();
            if (!permissions) return [];
            
            return Object.entries(permissions)
              .filter(([_, value]) => !value)
              .map(([key]) => key);
          },

          debugPermissions: () => {
            const { currentUser, permissions, initialized } = get();
            const activePermissions = get().getActivePermissions();
            const restrictedActions = get().getRestrictedActions();
            
            const debugInfo = {
              userId: currentUser?.id?.slice(-4),
              userType: currentUser?.type,
              teamMembers: currentUser?.teamMembers?.length || 0,
              boards: currentUser?.boards?.length || 0,
              initialized,
              permissionLevel: get().getPermissionLevel(),
              activePermissions: activePermissions.length,
              restrictedActions: restrictedActions.length,
              isTeamLead: get().isTeamLead(),
              isAdmin: get().isAdmin(),
              isGeneralAgent: get().isGeneralAgent(),
            };
            
            console.log('🔍 RBAC DEBUG:', debugInfo);
            return debugInfo;
          },
        }))
      ),
      {
        name: 'rbac-store',
        version: 2,
        partialize: state => ({
          currentUser: state.currentUser,
          permissions: state.permissions,
          // initialized is intentionally NOT persisted — it must start false every
          // page load so PermissionGate waits for fresh RBAC data before showing
          // anything, preventing stale-localStorage permission flashes.
          _permissionLevelCache: state._permissionLevelCache,
          _permissionLevelCacheKey: state._permissionLevelCacheKey,
        }),
      }
    ),
    { name: 'rbac-store', enabled: process.env.NODE_ENV === 'development' }
  )
);
