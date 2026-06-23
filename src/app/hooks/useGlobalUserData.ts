import { useUserDataStore } from '../stores/user-data-store';
import { useEffect } from 'react';

// ✅ COMPLETE Global user data hook
export function useGlobalUserData() {
  const {
    invitedUsers,
    userProfiles,
    presenceData,
    loading,
    error,
    getUser,
    getUsersByIds,
    searchUsers,
    getAllUsers,
    getUserBoards,
    getUserTeamMembers,
    isUserOnline,
    getUserLastSeen,
    getOnlineUsers,
    getUserPresence,
    ensureUserDataInitialized
  } = useUserDataStore();

  // Auto-initialize on first use
  useEffect(() => {
    ensureUserDataInitialized();
  }, [ensureUserDataInitialized]);

  return {
    // Data
    invitedUsers,
    userProfiles,
    presenceData,
    loading,
    error,
    
    // User access
    getUser,
    getUsersByIds,
    searchUsers,
    getAllUsers,
    getUserBoards,
    getUserTeamMembers,
    
    // ✅ COMPLETE Online status methods
    isUserOnline,
    getUserLastSeen,
    getOnlineUsers,
    getUserPresence,
  };
}

// ✅ COMPLETE Specific hook for individual user with online status
export function useUser(userId: string) {
  const { getUser, isUserOnline, getUserLastSeen, getUserPresence, loading } = useGlobalUserData();
  const user = getUser(userId);
  const isOnline = isUserOnline(userId);
  const lastSeen = getUserLastSeen(userId);
  const presence = getUserPresence(userId);
  
  return { 
    user, 
    loading, 
    isOnline, 
    lastSeen, 
    presence 
  };
}

// ✅ COMPLETE Hook for multiple users with online status
export function useUsers(userIds: string[]) {
  const { getUsersByIds, loading } = useGlobalUserData();
  const users = getUsersByIds(userIds);
  
  return { users, loading };
}

// ✅ COMPLETE Hook for online users only
export function useOnlineUsers() {
  const { getOnlineUsers, loading } = useGlobalUserData();
  const onlineUsers = getOnlineUsers();
  
  return { onlineUsers, loading };
}

// ✅ COMPLETE Hook for user search with online status
export function useUserSearch(query: string) {
  const { searchUsers, loading } = useGlobalUserData();
  const searchResults = query.trim() ? searchUsers(query) : [];
  
  return { searchResults, loading };
}

// ✅ COMPLETE Hook for team members with online status
export function useTeamMembersWithStatus(userId: string) {
  const { getUserTeamMembers, getUsersByIds, loading } = useGlobalUserData();
  const teamMemberIds = getUserTeamMembers(userId);
  const teamMembers = getUsersByIds(teamMemberIds);
  
  return { teamMembers, teamMemberIds, loading };
}
