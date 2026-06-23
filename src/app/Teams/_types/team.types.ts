import { UserType, UserProfile } from '../../types/user.types';
import { Timestamp } from 'firebase/firestore';

// Evaluation Configuration (similar to boards analytics)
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

export interface Team {
  id: string;
  teamName: string;
  teamDescription: string;
  teamRepresentative: string; // User ID
  teamMembers: string[]; // Array of User IDs
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string; // User ID who created the team

  // Optional/Nullable production metrics
  allowedTeamEvaluation?: boolean;
  evalConfigs?: EvalConfig[]; // Analytics configuration similar to boards
  dailyAverageProduction?: number;
  dailyAverageProductionTime?: number;
  todayCurrentProduction?: number;
  todayCurrentProductionTime?: number;
  mostProductiveMember?: string; // User ID
  leastProductiveMember?: string; // User ID
  boards?: string[]; // Array of board IDs

  // Position for ordered rendering
  position?: number;

  // Linked board
  boardId?: string;

  // Additional metadata
  isActive: boolean;
  metadata?: {
    color?: string;
    iconName?: string;
    tags?: string[];
    priority?: 'low' | 'medium' | 'high';
  };
}

export interface TeamMember {
  userId: string;
  joinedAt: Timestamp;
  role: 'member' | 'representative';
  isActive: boolean;
  addedBy: string; // User ID who added this member
}

export interface TeamStats {
  teamId: string;
  totalMembers: number;
  activeMembers: number;
  onlineMembers: number;
  dailyProduction: number;
  weeklyProduction: number;
  monthlyProduction: number;
  averageProductionTime: number;
  lastUpdated: Timestamp;
}

export interface TeamWithDetails extends Team {
  representativeProfile: UserProfile | null;
  membersProfiles: UserProfile[];
  stats?: TeamStats;
  onlineMembersCount: number;
}

export interface CreateTeamData {
  teamName: string;
  teamDescription: string;
  teamRepresentative: string;
  teamMembers: string[];
  allowedTeamEvaluation?: boolean;
  evalConfigs?: EvalConfig[];
  boards?: string[];
  position?: number;
  metadata?: {
    color?: string;
    iconName?: string;
  };
}

export interface UpdateTeamData {
  teamName?: string;
  teamDescription?: string;
  teamRepresentative?: string;
  teamMembers?: string[];
  allowedTeamEvaluation?: boolean;
  evalConfigs?: EvalConfig[];
  boards?: string[];
  position?: number;
  dailyAverageProduction?: number;
  dailyAverageProductionTime?: number;
  todayCurrentProduction?: number;
  todayCurrentProductionTime?: number;
  mostProductiveMember?: string;
  leastProductiveMember?: string;
  isActive?: boolean;
  metadata?: {
    color?: string;
    iconName?: string;
    tags?: string[];
    priority?: 'low' | 'medium' | 'high';
  };
}

export interface TeamSearchFilters {
  query?: string;
  representativeId?: string;
  isActive?: boolean;
  hasMembers?: boolean;
  minMembers?: number;
  maxMembers?: number;
}

export interface TeamFormData {
  teamName: string;
  teamDescription: string;
  teamRepresentative: string;
  teamMembers: string[];
  allowedTeamEvaluation: boolean;
  evalConfigs: EvalConfig[];
  boards: string[];
}

// User role types for team operations
export const TEAM_REPRESENTATIVE_TYPES: UserType[] = [
  'Domain Expert TL',
  'In-House Team TL',
  'Agent Trainer TL'
];

export const TEAM_MEMBER_TYPES: UserType[] = [
  'Domain Expert',
  'In-House Team',
  'Agent Trainer'
];

// Utility type guards
export const isValidTeamRepresentative = (userType: UserType): boolean => {
  return TEAM_REPRESENTATIVE_TYPES.includes(userType);
};

export const isValidTeamMember = (userType: UserType): boolean => {
  return TEAM_MEMBER_TYPES.includes(userType);
};

export const canManageTeams = (userType: UserType): boolean => {
  return userType === 'ADMIN' || TEAM_REPRESENTATIVE_TYPES.includes(userType);
};

// ── Team Tasks ────────────────────────────────────────────────────────────────

export type TeamTaskStatus = 'todo' | 'in_progress' | 'review' | 'done';

export interface TeamTaskCompletion {
  userId: string;
  completedAt: Timestamp | Date;
  timeSpentDays?: number;
  completionNote?: string;
}

export interface TeamTaskStatusChange {
  fromStatus: TeamTaskStatus;
  toStatus: TeamTaskStatus;
  changedAt: Timestamp | Date;
  changedBy: string;
}

export interface TeamTaskAssignment {
  userId: string;
  assignedAt: Timestamp | Date;
  assignedBy: string;
}

export interface TeamTaskAttachment {
  name: string;
  url: string | null;
  size: number;
  type: string;
  uploadedAt: Date;
}

export interface TeamTaskComment {
  id: string;
  taskId: string;
  teamId: string;
  content: string;
  authorId: string;
  authorName: string;
  authorType: string;
  authorProfileImage?: string;
  mentions: string[];
  replyTo?: string;
  isEdited: boolean;
  editedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CreateTeamTaskCommentData {
  content: string;
  authorId: string;
  authorName: string;
  authorType: string;
  authorProfileImage?: string | null;
  mentions?: string[];
  replyTo?: string;
}

export interface TeamTask {
  id: string;
  teamId: string;
  boardId?: string;
  boardTaskId?: string;
  listId?: string;    // ID of the board list this task belongs to (e.g. "To Do")
  position?: number;  // position within that list (mirrors board task position)
  title: string;
  description?: string;
  assignedTo: string[];
  assignedToTeam?: boolean;
  // Completion tracking (mirrors boards — array of objects, not string IDs)
  completions?: TeamTaskCompletion[];
  isFullyCompleted?: boolean;
  // Workflow history
  statusHistory?: TeamTaskStatusChange[];
  assignmentHistory?: TeamTaskAssignment[];
  // Metadata
  status: TeamTaskStatus;
  priority: 'low' | 'medium' | 'high';
  dueDate?: Timestamp;
  tags?: string[];
  links?: string[];
  attachments?: TeamTaskAttachment[];
  estimatedDays?: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string;
}

export interface CreateTeamTaskData {
  teamId: string;
  boardId?: string;
  title: string;
  description?: string;
  assignedTo: string[];
  assignedToTeam?: boolean;
  status?: TeamTask['status'];
  priority?: TeamTask['priority'];
  dueDate?: Timestamp;
  tags?: string[];
  links?: string[];
}