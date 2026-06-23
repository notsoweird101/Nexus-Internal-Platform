// Enhanced user type definitions with board membership and online status
export interface InvitedUser {
  access: string;
  email: string;
  invitedAt: string;
  joiningdate: string;
  name: string;
  profileImage?: string;
  project: string;
  status: 'Invited' | 'Joined' | 'Inactive';
  type: UserType;
  // ✅ COMPLETE FIELDS INCLUDING ONLINE STATUS
  boards?: string[];  // Array of board IDs user is member of
  teamMembers?: string[];  // For team leads - their team member IDs
  lastSeen?: string | Date;
  isOnline?: boolean;
  permissions?: string[];  // Custom permissions if needed
  lastActivity?: string | Date;
  deviceInfo?: {
    browser?: string;
    os?: string;
    lastIP?: string;
  };
}

export type UserType =
  | 'ADMIN'
  | 'Domain Expert TL'
  | 'In-House Team TL'
  | 'Agent Trainer TL'
  | 'Domain Expert'
  | 'In-House Team'
  | 'Agent Trainer';

export interface InvitedUsersData {
  [userId: string]: InvitedUser;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  profileImage?: string;
  type: UserType;
  project: string;
  boards: string[];
  teamMembers: string[];
  isOnline: boolean;
  lastSeen?: Date;
  status: 'Invited' | 'Joined' | 'Inactive';
  lastActivity?: Date;
  deviceInfo?: {
    browser?: string;
    os?: string;
    lastIP?: string;
  };
}

// ✅ PRESENCE TRACKING TYPES
export interface UserPresence {
  state: 'online' | 'offline' | 'away';
  timestamp: number;
  deviceId?: string;
  browser?: string;
  lastActivity?: number;
}

export interface PresenceData {
  [userId: string]: UserPresence;
}
