// /types/user.types.ts
/**
 * PURPOSE: Type definitions for user-related data structures
 * USED BY: Components that interact with invitedUsers collection
 */

export interface UserData {
    name?: string;
    email?: string;
    project?: string;
    type?: 'ADMIN' | 'USER' | string;
    status?: 'Joined' | 'Pending' | 'Inactive' | string;
    access?: 'Forum' | string;
    profileImage?: string;
    invitedAt?: string;
    joiningdate?: string;
  }
  
  export interface UserWithId extends UserData {
    userId: string;
  }
  
  // Firebase data structure for invitedUsers collection
  export type InvitedUsersData = Record<string, UserData>;