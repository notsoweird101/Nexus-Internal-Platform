import { UserType } from '../types/user.types';
import { TEAM_LEAD_TYPES, ADMIN_TYPES, USER_TYPE_HIERARCHY } from '../config/permissions-matrix';

// ✅ COMPLETE Basic role checking functions
export const isTeamLead = (userType: UserType): boolean => {
  return TEAM_LEAD_TYPES.includes(userType);
};

export const isAdmin = (userType: UserType): boolean => {
  return ADMIN_TYPES.includes(userType);
};

export const isGeneralAgent = (userType: UserType): boolean => {
  return userType === 'ADMIN';
};

export const isRegularUser = (userType: UserType): boolean => {
  return ['Domain Expert', 'In-House Team', 'Agent Trainer'].includes(userType);
};

// ✅ COMPLETE User data access permissions
export const canUserAccessUserData = (
  viewerType: UserType,
  viewerTeamMembers: string[],
  targetUserId: string,
  viewerId: string
): boolean => {
  // Admins can access all user data
  if (isAdmin(viewerType)) {
    return true;
  }

  // Team leads can access their team members' data
  if (isTeamLead(viewerType) && viewerTeamMembers.includes(targetUserId)) {
    return true;
  }

  // Users can access their own data
  return viewerId === targetUserId;
};

// ✅ COMPLETE Task filtering by permissions
export const filterTasksByUserPermissions = (
  tasks: any[],
  userType: UserType,
  userId: string,
  teamMembers: string[],
  canViewAllTasks: boolean
): any[] => {
  if (canViewAllTasks) {
    return tasks;
  }

  // Team leads can see their team members' tasks
  if (isTeamLead(userType)) {
    return tasks.filter(task => 
      task.assignedTo?.includes(userId) || 
      task.assignedTo?.some((assigneeId: string) => teamMembers.includes(assigneeId)) ||
      task.createdBy === userId
    );
  }

  // Regular users see only their assigned tasks
  return tasks.filter(task => task.assignedTo?.includes(userId));
};

// ✅ COMPLETE Board filtering by access
export const filterBoardsByUserAccess = (
  boards: any[],
  userId: string,
  userBoards: string[],
  userType: UserType
): any[] => {
  // Admins see all boards
  if (isAdmin(userType)) {
    return boards;
  }

  return boards.filter(board => 
    userBoards.includes(board.id) || 
    board.members?.includes(userId) || 
    board.createdBy === userId
  );
};

// ✅ COMPLETE User hierarchy and management
export const getUserTypeHierarchyLevel = (userType: UserType): number => {
  return USER_TYPE_HIERARCHY[userType] || 0;
};

export const canUserManageUser = (
  managerType: UserType,
  managerTeamMembers: string[],
  targetUserId: string,
  targetUserType: UserType
): boolean => {
  // Admins can manage everyone except other admins
  if (managerType === 'ADMIN') {
    return targetUserType !== 'ADMIN';
  }

  // Team leads can manage their team members (but not other team leads or admins)
  if (isTeamLead(managerType)) {
    return managerTeamMembers.includes(targetUserId) && 
           !isTeamLead(targetUserType) && 
           !isAdmin(targetUserType);
  }

  return false;
};

// ✅ COMPLETE Board access validation
export const validateBoardAccess = (
  board: any,
  userId: string,
  userType: UserType,
  userBoards: string[]
): boolean => {
  // Check if user is a member of the board
  if (board.members?.includes(userId)) return true;
  
  // Check if user created the board
  if (board.createdBy === userId) return true;
  
  // Check if board is in user's boards array
  if (userBoards.includes(board.id)) return true;
  
  // Admins have access to all boards
  if (isAdmin(userType)) return true;
  
  return false;
};

// ✅ COMPLETE Forum permissions helpers
export const canUserAccessForum = (
  forum: any,
  userId: string,
  userType: UserType,
  teamMembers: string[]
): boolean => {
  // Public forums
  if (!forum.isPrivate) return true;

  // Admins can access all forums
  if (isAdmin(userType)) return true;

  // Check forum-specific access rules
  if (forum.allowedUserTypes?.includes(userType)) return true;
  if (forum.allowedUsers?.includes(userId)) return true;

  // Team-only forums
  if (forum.teamOnly && isTeamLead(userType)) {
    return forum.allowedTeamMembers?.some((memberId: string) => 
      teamMembers.includes(memberId)
    ) || false;
  }

  return false;
};

export const canUserAccessForumCategory = (
  category: any,
  userId: string,
  userType: UserType,
  teamMembers: string[]
): boolean => {
  // Public categories
  if (!category.isPrivate) return true;

  // Admins can access all categories
  if (isAdmin(userType)) return true;

  // Check category-specific access rules
  if (category.allowedUserTypes?.includes(userType)) return true;
  if (category.allowedUsers?.includes(userId)) return true;

  // Team-specific categories
  if (category.teamSpecific && isTeamLead(userType)) {
    return category.allowedTeams?.includes(userType) || false;
  }

  return false;
};

export const doesUserPostRequireModeration = (
  userType: UserType,
  forum: any
): boolean => {
  // Admins and General Agents posts don't require moderation
  if (isAdmin(userType)) return false;

  // Team leads posts don't require moderation
  if (isTeamLead(userType)) return false;

  // Private forums might have different rules
  if (forum.isPrivate && forum.skipModerationForMembers) {
    return false;
  }

  // Regular users require moderation
  return true;
};

// ✅ COMPLETE Reports access helpers
export const canUserViewReport = (
  viewerType: UserType,
  viewerTeamMembers: string[],
  reportOwnerId: string,
  viewerId: string
): boolean => {
  // Admins and General Agents can view all reports
  if (isAdmin(viewerType)) return true;

  // Team leads can view their team members' reports
  if (isTeamLead(viewerType) && viewerTeamMembers.includes(reportOwnerId)) {
    return true;
  }

  // Users can view their own reports
  return viewerId === reportOwnerId;
};

export const getReportAccessLevel = (
  userType: UserType,
  teamMembers: string[]
): 'all' | 'team' | 'own' => {
  if (isAdmin(userType)) return 'all';
  if (isTeamLead(userType)) return 'team';
  return 'own';
};

// ✅ COMPLETE Analytics access helpers
export const canUserAccessAnalytics = (
  userType: UserType,
  analyticsType: 'board' | 'user' | 'team' | 'global',
  targetId?: string,
  userId?: string,
  teamMembers?: string[]
): boolean => {
  switch (analyticsType) {
    case 'global':
      return isAdmin(userType);
    
    case 'team':
      return isAdmin(userType) || isTeamLead(userType);
    
    case 'user':
      if (isAdmin(userType)) return true;
      if (isTeamLead(userType) && teamMembers?.includes(targetId || '')) return true;
      return userId === targetId;
    
    case 'board':
      // Board analytics depend on board access and user permissions
      return isAdmin(userType) || isTeamLead(userType);
    
    default:
      return false;
  }
};

export const getBoardAnalyticsScope = (
  userType: UserType,
  boardMembers: string[],
  userId: string,
  teamMembers: string[]
): 'full' | 'team' | 'personal' | 'none' => {
  if (isAdmin(userType)) return 'full';
  
  if (isTeamLead(userType)) {
    // Team leads can see analytics for their team members who are on the board
    const teamMembersOnBoard = boardMembers.filter(memberId => 
      teamMembers.includes(memberId)
    );
    return teamMembersOnBoard.length > 0 ? 'team' : 'personal';
  }
  
  // Regular users can only see their own analytics if they're on the board
  return boardMembers.includes(userId) ? 'personal' : 'none';
};

// ✅ COMPLETE Training access helpers
export const canUserAccessTrainingSection = (
  section: any,
  userId: string,
  userType: UserType,
  teamMembers: string[]
): boolean => {
  // Everyone can read training materials
  if (section.access === 'read') return true;

  // Only admins and general agents can create/edit
  if (section.access === 'write') {
    return isAdmin(userType);
  }

  // Team-specific training
  if (section.teamSpecific) {
    return isAdmin(userType) || 
           isTeamLead(userType) || 
           section.allowedUserTypes?.includes(userType);
  }

  return true;
};

// ✅ COMPLETE User type comparison helpers
export const isUserTypeHigherThan = (
  userType1: UserType,
  userType2: UserType
): boolean => {
  const level1 = getUserTypeHierarchyLevel(userType1);
  const level2 = getUserTypeHierarchyLevel(userType2);
  return level1 > level2;
};

export const isUserTypeEqualTo = (
  userType1: UserType,
  userType2: UserType
): boolean => {
  return userType1 === userType2;
};

export const canUserTypeManageUserType = (
  managerType: UserType,
  targetType: UserType
): boolean => {
  // Admins can manage all except other admins
  if (managerType === 'ADMIN') {
    return targetType !== 'ADMIN';
  }

  // Team leads can manage only regular users
  if (isTeamLead(managerType)) {
    return isRegularUser(targetType);
  }

  return false;
};

// ✅ COMPLETE Permission combination helpers
export const combinePermissions = (
  permissions1: boolean[],
  permissions2: boolean[],
  operator: 'AND' | 'OR' = 'AND'
): boolean => {
  const allPermissions = [...permissions1, ...permissions2];
  
  if (operator === 'OR') {
    return allPermissions.some(permission => permission);
  }
  
  return allPermissions.every(permission => permission);
};

export const hasAnyPermission = (permissions: boolean[]): boolean => {
  return permissions.some(permission => permission);
};

export const hasAllPermissions = (permissions: boolean[]): boolean => {
  return permissions.every(permission => permission);
};

// ✅ COMPLETE Data filtering utilities
export const filterDataByUserAccess = <T extends { createdBy?: string; assignedTo?: string[]; members?: string[] }>(
  data: T[],
  userId: string,
  userType: UserType,
  teamMembers: string[],
  accessLevel: 'all' | 'team' | 'own'
): T[] => {
  switch (accessLevel) {
    case 'all':
      return data;
    
    case 'team':
      return data.filter(item => 
        item.createdBy === userId ||
        item.assignedTo?.includes(userId) ||
        item.members?.includes(userId) ||
        (item.createdBy && teamMembers.includes(item.createdBy)) ||
        (item.assignedTo && item.assignedTo.some(id => teamMembers.includes(id))) ||
        (item.members && item.members.some(id => teamMembers.includes(id)))
      );
    
    case 'own':
      return data.filter(item => 
        item.createdBy === userId ||
        item.assignedTo?.includes(userId) ||
        item.members?.includes(userId)
      );
    
    default:
      return [];
  }
};

// ✅ COMPLETE Permission validation utilities
export const validateUserAction = (
  action: string,
  userType: UserType,
  targetUserId?: string,
  userId?: string,
  teamMembers?: string[]
): { allowed: boolean; reason?: string } => {
  switch (action) {
    case 'create_board':
      return {
        allowed: isAdmin(userType) || isTeamLead(userType),
        reason: !isAdmin(userType) && !isTeamLead(userType) ? 'Only administrators and team leads can create boards' : undefined
      };
    
    case 'delete_board':
      return {
        allowed: isAdmin(userType) || isTeamLead(userType),
        reason: !isAdmin(userType) && !isTeamLead(userType) ? 'Only administrators and team leads can delete boards' : undefined
      };
    
    case 'manage_users':
      return {
        allowed: isAdmin(userType),
        reason: !isAdmin(userType) ? 'Only administrators can manage users' : undefined
      };
    
    case 'view_user_data':
      const canViewUser = targetUserId && userId ? 
        canUserAccessUserData(userType, teamMembers || [], targetUserId, userId) : 
        false;
      return {
        allowed: canViewUser,
        reason: !canViewUser ? 'You do not have permission to view this user\'s data' : undefined
      };
    
    case 'moderate_forums':
      return {
        allowed: isAdmin(userType) || isTeamLead(userType),
        reason: !isAdmin(userType) && !isTeamLead(userType) ? 'Only administrators and team leads can moderate forums' : undefined
      };
    
    case 'create_training':
      return {
        allowed: isAdmin(userType),
        reason: !isAdmin(userType) ? 'Only administrators can create training content' : undefined
      };
    
    default:
      return {
        allowed: false,
        reason: 'Unknown action'
      };
  }
};

// ✅ COMPLETE Debug and logging helpers
export const getPermissionSummary = (
  userType: UserType,
  teamMembers: string[],
  boards: string[]
): {
  userType: UserType;
  isAdmin: boolean;
  isTeamLead: boolean;
  isGeneralAgent: boolean;
  hierarchyLevel: number;
  teamMembersCount: number;
  boardsCount: number;
  capabilities: string[];
} => {
  const capabilities: string[] = [];
  
  if (isAdmin(userType)) {
    capabilities.push('Full System Access', 'User Management', 'Global Analytics', 'Forum Management', 'Training Management');
  }
  
  if (isGeneralAgent(userType)) {
    capabilities.push('Full Operational Access', 'User Section Access', 'Complete Reports Access', 'Forum Management', 'Training Management');
  }
  
  if (isTeamLead(userType)) {
    capabilities.push('Team Management', 'Board Management', 'Team Analytics', 'Forum Moderation');
  }
  
  if (isRegularUser(userType)) {
    capabilities.push('Task Execution', 'Personal Analytics', 'Forum Participation');
  }

  return {
    userType,
    isAdmin: isAdmin(userType),
    isTeamLead: isTeamLead(userType),
    isGeneralAgent: isGeneralAgent(userType),
    hierarchyLevel: getUserTypeHierarchyLevel(userType),
    teamMembersCount: teamMembers.length,
    boardsCount: boards.length,
    capabilities
  };
};

export const logPermissionCheck = (
  action: string,
  userType: UserType,
  userId: string,
  allowed: boolean,
  reason?: string
): void => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`🔐 PERMISSION CHECK: ${action}`, {
      userType,
      userId: userId.slice(-4),
      allowed,
      reason
    });
  }
};

// ✅ COMPLETE Export all functions
export default {
  // Role checking
  isTeamLead,
  isAdmin,
  isGeneralAgent,
  isRegularUser,
  
  // User access
  canUserAccessUserData,
  canUserManageUser,
  validateBoardAccess,
  
  // Data filtering
  filterTasksByUserPermissions,
  filterBoardsByUserAccess,
  filterDataByUserAccess,
  
  // Forum permissions
  canUserAccessForum,
  canUserAccessForumCategory,
  doesUserPostRequireModeration,
  
  // Reports access
  canUserViewReport,
  getReportAccessLevel,
  
  // Analytics access
  canUserAccessAnalytics,
  getBoardAnalyticsScope,
  
  // Training access
  canUserAccessTrainingSection,
  
  // User type management
  getUserTypeHierarchyLevel,
  isUserTypeHigherThan,
  isUserTypeEqualTo,
  canUserTypeManageUserType,
  
  // Permission utilities
  combinePermissions,
  hasAnyPermission,
  hasAllPermissions,
  validateUserAction,
  
  // Debug utilities
  getPermissionSummary,
  logPermissionCheck
};
