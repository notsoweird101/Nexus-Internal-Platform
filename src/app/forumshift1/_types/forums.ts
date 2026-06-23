export interface ForumStats {
  postsCount: number;
  lastPostId: string;
  lastPostAuthorName: string;
  repliesCount: number;
}

// User roles type for better type safety
export type UserRole = 
  | "Domain Expert"
  | "Domain Expert TL"
  | "ADMIN"
  | "In-House Team"
  | "In-House Team TL"
  | "Agent Trainer"
  | "Agent Trainer TL"
  | "General Agents";

// Access level types
export type AccessLevel = 'public' | 'tl-only' | 'admin-only';

export interface Forum {
  id: string;
  title: string;
  description: string;
  isActive: boolean;
  order: number;
  subID: string; // categoryId
  stats: ForumStats;
  
  // Forum display icon (React icons only)
  icon?: {
    iconName: string;
    color?: string;
    size?: number;
  };
  
  // Forum access control
  accessLevel: AccessLevel;
  permissions: {
    read: UserRole[];
    write: UserRole[];
    delete: UserRole[];
    update: UserRole[];
  };
  
  // Moderation settings (only for public forums)
  requiresModeration: boolean;
  
  // Admin management fields
  createdBy: string;
  createdAt: any;
  updatedBy?: string;
  updatedAt?: any;
  managementNotes?: string;
}

export interface Category {
  categoryId: string;
  categoryName: string;
  forums: Record<string, Forum>;
  isActive: boolean;
  description: string;
  displayName: string;
  
  // Category access control
  accessLevel: AccessLevel;
  permissions: {
    read: UserRole[];
    write: UserRole[];
    moderate: UserRole[]; // Only for public categories
    delete: UserRole[];
    update: UserRole[];
  };
  
  stats: {
    forumsCount: number;
    totalPosts: number;
    totalReplies: number;
  };
  position: number;
  
  // Category display icon (React icons only)
  icon?: {
    iconName: string;
    color?: string;
    size?: number;
  };
  
  // Admin management fields
  createdBy: string;
  createdAt: any;
  updatedBy?: string;
  updatedAt?: any;
  managementNotes?: string;
  
  // Backward compatibility
  CatID: string;
  name: string;
}

// Icon configuration
export interface IconConfig {
  iconName: string;
  color?: string;
  size?: number;
}

// Available React icons mapping
export const AVAILABLE_FORUM_ICONS = {
  IoCodeWorking: 'IoCodeWorking',
  IoCreateOutline: 'IoCreateOutline', 
  IoHammerSharp: 'IoHammerSharp',
  IoLogoElectron: 'IoLogoElectron',
  FiMessageSquare: 'FiMessageSquare',
  AiFillNotification: 'AiFillNotification',
  AiOutlineCoffee: 'AiOutlineCoffee',
  AiFillTwitterSquare: 'AiFillTwitterSquare',
  AiFillSpotify: 'AiFillSpotify',
  AiOutlineAliwangwang: 'AiOutlineAliwangwang',
  GiCardRandom: 'GiCardRandom',
  GiTrophyCup: 'GiTrophyCup',
  GiCubes: 'GiCubes',
  FaTools: 'FaTools',
  FaBug: 'FaBug',
  FaRegFileCode: 'FaRegFileCode',
  MdAddAPhoto: 'MdAddAPhoto',
  MdBuild: 'MdBuild',
  MdNewReleases: 'MdNewReleases',
  MdBugReport: 'MdBugReport',
  MdArchitecture: 'MdArchitecture',
  MdCampaign: 'MdCampaign',
  MdOutlineMovieCreation: 'MdOutlineMovieCreation',
  MdBrandingWatermark: 'MdBrandingWatermark',
  LuBrainCircuit: 'LuBrainCircuit',
  BiSolidCool: 'BiSolidCool',
  BiSupport: 'BiSupport',
  VscAzureDevops: 'VscAzureDevops',
  VscReferences: 'VscReferences',
  PiBugDroidFill: 'PiBugDroidFill',
  SiTestrail: 'SiTestrail',
  GoTools: 'GoTools',
  TbSocial: 'TbSocial',
} as const;

export type AvailableIconName = keyof typeof AVAILABLE_FORUM_ICONS;

// Create interfaces with access levels
export interface CreateCategoryData {
  categoryName: string;
  displayName: string;
  description: string;
  icon?: IconConfig;
  accessLevel: AccessLevel;
  position: number;
  managementNotes?: string;
}

export interface UpdateCategoryData extends Partial<CreateCategoryData> {
  isActive?: boolean;
  updatedBy: string;
}

export interface CreateForumData {
  title: string;
  description: string;
  categoryId: string;
  icon?: IconConfig;
  accessLevel: AccessLevel;
  order: number;
  managementNotes?: string;
}

export interface UpdateForumData extends Partial<CreateForumData> {
  isActive?: boolean;
  updatedBy: string;
}

// PERMISSION GENERATORS - Auto-generate permissions based on access level
export function generateCategoryPermissions(accessLevel: AccessLevel) {
  switch (accessLevel) {
    case 'public':
      return {
        read: [
          "Domain Expert", "Domain Expert TL", "ADMIN", "In-House Team", 
          "In-House Team TL", "Agent Trainer", "Agent Trainer TL", "General Agents"
        ] as UserRole[],
        write: [
          "Domain Expert", "Domain Expert TL", "ADMIN", "In-House Team", 
          "In-House Team TL", "Agent Trainer", "Agent Trainer TL", "General Agents"
        ] as UserRole[],
        moderate: [
          "ADMIN", "Domain Expert TL", "In-House Team TL", "General Agents"
        ] as UserRole[],
        delete: [
          "ADMIN", "Domain Expert TL", "In-House Team TL", "General Agents"
        ] as UserRole[],
        update: [
          "ADMIN", "Domain Expert TL", "In-House Team TL", "General Agents"
        ] as UserRole[]
      };
    
    case 'tl-only':
      return {
        read: ["ADMIN", "Domain Expert TL", "In-House Team TL", "Agent Trainer TL"] as UserRole[],
        write: ["ADMIN", "Domain Expert TL", "In-House Team TL", "Agent Trainer TL"] as UserRole[],
        moderate: [] as UserRole[],
        delete: ["ADMIN"] as UserRole[],
        update: ["ADMIN"] as UserRole[]
      };
    
    case 'admin-only':
      return {
        read: ["ADMIN"] as UserRole[],
        write: ["ADMIN"] as UserRole[],
        moderate: [] as UserRole[],
        delete: ["ADMIN"] as UserRole[],
        update: ["ADMIN"] as UserRole[]
      };
  }
}

export function generateForumPermissions(accessLevel: AccessLevel) {
  switch (accessLevel) {
    case 'public':
      return {
        read: [
          "Domain Expert", "Domain Expert TL", "ADMIN", "In-House Team", 
          "In-House Team TL", "Agent Trainer", "Agent Trainer TL", "General Agents"
        ] as UserRole[],
        write: [
          "Domain Expert", "Domain Expert TL", "ADMIN", "In-House Team", 
          "In-House Team TL", "Agent Trainer", "Agent Trainer TL", "General Agents"
        ] as UserRole[],
        delete: [
          "ADMIN", "Domain Expert TL", "In-House Team TL", "General Agents"
        ] as UserRole[],
        update: [
          "ADMIN", "Domain Expert TL", "In-House Team TL", "General Agents"
        ] as UserRole[]
      };
    
    case 'tl-only':
      return {
        read: ["ADMIN", "Domain Expert TL", "In-House Team TL", "Agent Trainer TL"] as UserRole[],
        write: ["ADMIN", "Domain Expert TL", "In-House Team TL", "Agent Trainer TL"] as UserRole[],
        delete: ["ADMIN"] as UserRole[],
        update: ["ADMIN"] as UserRole[]
      };
    
    case 'admin-only':
      return {
        read: ["ADMIN"] as UserRole[],
        write: ["ADMIN"] as UserRole[],
        delete: ["ADMIN"] as UserRole[],
        update: ["ADMIN"] as UserRole[]
      };
  }
}

// Helper function to check if forum requires moderation
export function requiresModeration(forum: Forum): boolean {
  return forum.accessLevel === 'public' && forum.requiresModeration;
}

// Helper function to check if user has permission
export function hasPermission(
  userRole: UserRole, 
  permissions: UserRole[], 
  operation: 'read' | 'write' | 'delete' | 'update' | 'moderate'
): boolean {
  if (!permissions || !Array.isArray(permissions)) {
    console.log('⚠️ Invalid permissions array:', permissions);
    return false;
  }
  
  if (!userRole) {
    console.log('⚠️ No user role provided');
    return false;
  }
  
  // Normalize both userRole and permissions for comparison (case-insensitive)
  const normalizedUserRole = userRole.toString().trim();
  const normalizedPermissions = permissions.map(p => p.toString().trim());
  
  // Case-insensitive comparison
  const hasAccess = normalizedPermissions.some(permission => 
    permission.toLowerCase() === normalizedUserRole.toLowerCase()
  );
  
  console.log(`🔍 Permission check for ${operation}:`, {
    userRole: normalizedUserRole,
    permissions: normalizedPermissions,
    hasAccess
  });
  
  return hasAccess;
}

// Helper functions
export function isValidIconName(iconName: string): iconName is AvailableIconName {
  return iconName in AVAILABLE_FORUM_ICONS;
}

export function getDefaultIcon(type: 'category' | 'forum' = 'forum'): IconConfig {
  return type === 'category' 
    ? { iconName: 'GiCubes', color: '#6B7280', size: 24 }
    : { iconName: 'FiMessageSquare', color: '#6B7280', size: 24 };
}

export function getAvailableIconNames(): AvailableIconName[] {
  return Object.keys(AVAILABLE_FORUM_ICONS) as AvailableIconName[];
}

export function createIconConfig(
  iconName: AvailableIconName, 
  color: string = '#6B7280', 
  size: number = 24
): IconConfig {
  return { iconName, color, size };
}
