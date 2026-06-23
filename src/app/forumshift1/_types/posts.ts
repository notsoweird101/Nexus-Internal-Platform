import { Timestamp } from 'firebase/firestore';
import type { UserRole } from './forums';

// Post status types
export type PostStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export type PostFilter = 'published' | 'pending' | 'scheduled' | 'all' | 'my-posts';
export type PostSort = 'newest' | 'oldest' | 'most-liked' | 'most-viewed';

// Post privacy settings (only TLs, Admins, General Agents can create private posts)
export interface PostPrivacySettings {
  isPrivate: boolean;
  sharedWith?: string[]; // User IDs who can access this private post
}

// Post moderation (ONLY for posts in PUBLIC forums)
export interface PostModeration {
  moderatorApproved: boolean;
  moderatedBy?: string; // moderator user ID
  moderatedAt?: Timestamp;
  moderationNotes?: string;
  isUnderReview?: boolean;
}

// Post engagement stats
export interface PostStats {
  likesCount: number;
  viewsCount: number;
  repliesCount: number;
}

// Post attachment
export interface PostAttachment {
  name: string;
  url: string;
  uploadedAt: string;
  uploadedBy: string;
  type?: string;
  size?: number;
}

// Reporting interface for both posts and replies
export interface ReportData {
  reportedBy: string[]; // Array of user IDs who reported
  reportCount: number;
  lastReportedAt?: Timestamp;
  reportReasons?: Record<string, string[]>; // userId -> array of reasons
}

// Main Post interface
export interface Post {
  postId: string;
  authorId: string;
  authorName: string;
  title: string;
  description: string;
  content: string;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
  
  // Scheduling (all posts in same postshift collection)
  scheduledFor?: Timestamp; // If set, post is scheduled
  publishedAt?: Timestamp;  // When post actually went live
  status: PostStatus;
  
  // Privacy settings (only TLs, Admins, General Agents can create private)
  privacy: PostPrivacySettings;
  
  // Moderation (ONLY for posts in PUBLIC forums)
  moderation?: PostModeration; // Optional - only exists for public forums
  
  // Reporting functionality
  reporting?: ReportData;
  
  // Location
  categoryId: string;
  forumId: string;
  
  // Engagement stats
  stats: PostStats;
  
  // Engagement data
  likes?: Record<string, boolean>; // userId -> true
  views?: {
    count: number;
    viewedBy?: Record<string, Timestamp>;
  };
  
  // Content
  attachment?: PostAttachment;
  tags?: string[];
  priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
  
  // Additional metadata
  isEdited: boolean;
  isPinned?: boolean;
  isLocked?: boolean;
}

// Reply interface (subcollection under posts - NO moderation)
export interface Reply {
  replyId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
  likesCount: number;
  likes?: Record<string, boolean>; // userId -> true
  isEdited: boolean;
  parentReplyId?: string; // For nested replies
  
  // Reporting only (NO moderation for replies)
  reporting?: ReportData;
  
  // Metadata
  postId: string; // Parent post ID
}

// Post creation data
export interface CreatePostData {
  title: string;
  description: string;
  content: string;
  categoryId: string;
  forumId: string;
  privacy: PostPrivacySettings;
  scheduledFor?: Date; // Client-side Date, converted to Timestamp in service
  attachment?: File; // File upload
  tags?: string[];
  priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
}

// Post update data
export interface UpdatePostData extends Partial<CreatePostData> {
  postId: string;
  updatedBy: string;
}

// Reply creation data
export interface CreateReplyData {
  content: string;
  parentReplyId?: string; // For nested replies
  postId: string;
}

// Reply update data
export interface UpdateReplyData {
  replyId: string;
  content: string;
  updatedBy: string;
}

// Moderation actions
export interface ModerationAction {
  postId: string;
  action: 'approve' | 'reject';
  moderatorId: string;
  notes?: string;
}

export interface BulkModerationAction {
  postIds: string[];
  action: 'approve' | 'reject';
  moderatorId: string;
  notes?: string;
}

// Report submission interfaces
export interface ReportPostData {
  postId: string;
  reportedBy: string; // User ID of reporter
  reason: string[];
  additionalNotes?: string;
}

export interface ReportReplyData {
  postId: string;
  replyId: string;
  reportedBy: string; // User ID of reporter
  reason: string[];
  additionalNotes?: string;
}

// User permissions for posts
export interface UserPostPermissions {
  canRead: boolean;
  canWrite: boolean;
  canModerate: boolean;
  canDelete: boolean;
  canUpdate: boolean;
  canCreatePrivate: boolean;
  canSchedule: boolean;
  canViewPending: boolean;
  canViewScheduled: boolean;
}

// Report reasons enum
export enum ReportReason {
  SPAM = "spam",
  HARASSMENT = "harassment", 
  HATE_SPEECH = "hate_speech",
  INAPPROPRIATE_CONTENT = "inappropriate_content",
  COPYRIGHT_VIOLATION = "copyright_violation",
  MISINFORMATION = "misinformation",
  OTHER = "other"
}

// Post filters and sorting
export interface PostQueryOptions {
  categoryId: string;
  forumId: string;
  filter: PostFilter;
  sort: PostSort;
  limit?: number;
  userId?: string; // For 'my-posts' filter
  searchQuery?: string;
}

// Post permissions helper
export interface PostPermissionCheck {
  userRole: UserRole;
  isAuthor: boolean;
  postStatus: PostStatus;
  postPrivacy: PostPrivacySettings;
  forumAccessLevel: string;
}

// Helper function to check post permissions
export function checkPostPermissions(
  userRole: UserRole,
  userId: string,
  post: Post
): UserPostPermissions {
  const isAuthor = post.authorId === userId;
  const isPrivilegedUser = [
    'ADMIN', 
    'Domain Expert TL', 
    'In-House Team TL', 
    'Agent Trainer TL', 
    'General Agents'
  ].some(role => role.toLowerCase() === userRole.toLowerCase());

  return {
    canRead: isAuthor || 
             !post.privacy.isPrivate || 
             post.privacy.sharedWith?.includes(userId) || 
             isPrivilegedUser,
             
    canWrite: true, // All users can create posts
    
    canModerate: isPrivilegedUser,
    
    canDelete: isAuthor || isPrivilegedUser,
    
    canUpdate: isAuthor || isPrivilegedUser,
    
    canCreatePrivate: isPrivilegedUser,
    
    canSchedule: isPrivilegedUser,
    
    canViewPending: isPrivilegedUser,
    
    canViewScheduled: isPrivilegedUser
  };
}

// Helper function to check if user can create private posts
export function canCreatePrivatePost(userRole: UserRole): boolean {
  const privilegedRoles = [
    'ADMIN', 
    'Domain Expert TL', 
    'In-House Team TL', 
    'Agent Trainer TL', 
    'General Agents'
  ];
  
  return privilegedRoles.some(role => 
    role.toLowerCase() === userRole.toLowerCase()
  );
}

// Helper function to check if user can schedule posts
export function canSchedulePost(userRole: UserRole): boolean {
  return canCreatePrivatePost(userRole); // Same permissions
}

// Helper function to check if user can moderate posts
export function canModeratePost(userRole: UserRole): boolean {
  return canCreatePrivatePost(userRole); // Same permissions
}

// Helper function to determine if post needs moderation
export function needsModeration(
  forumAccessLevel: string, 
  forumRequiresModeration: boolean,
  userRole: UserRole
): boolean {
  // Only public forums can require moderation
  if (forumAccessLevel !== 'public' || !forumRequiresModeration) {
    return false;
  }
  
  // Privileged users can bypass moderation
  const isPrivilegedUser = canModeratePost(userRole);
  return !isPrivilegedUser;
}

// Helper function to get post display status
export function getPostDisplayStatus(post: Post): {
  status: string;
  color: string;
  description: string;
} {
  if (post.status === 'scheduled') {
    return {
      status: 'Scheduled',
      color: 'text-blue-400',
      description: `Will be published ${post.scheduledFor?.toDate().toLocaleString()}`
    };
  }
  
  if (post.moderation && !post.moderation.moderatorApproved) {
    return {
      status: 'Pending Review',
      color: 'text-yellow-400',
      description: 'Waiting for moderator approval'
    };
  }
  
  if (post.privacy.isPrivate) {
    return {
      status: 'Private',
      color: 'text-purple-400',
      description: `Shared with ${post.privacy.sharedWith?.length || 0} users`
    };
  }
  
  if (post.isPinned) {
    return {
      status: 'Pinned',
      color: 'text-green-400',
      description: 'Pinned to top of forum'
    };
  }
  
  return {
    status: 'Published',
    color: 'text-green-400',
    description: 'Live and visible to all users'
  };
}
