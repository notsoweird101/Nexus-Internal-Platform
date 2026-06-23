// /boards/[id]/_components/AddMembersModal.tsx
/**
 * PURPOSE: Modal for adding members to a board
 * UPDATED: Now uses optimized RBAC hooks and GlobalUserAvatar
 */

'use client';

import React, { useState, useMemo } from 'react';
import { useSingleBoard } from '../../_hooks/useSingleBoard';
import { GlobalUserAvatar } from '@/app/components/GlobalUserAvatar';
import { useGlobalUserData } from '@/app/hooks/useGlobalUserData'; // ✅ UPDATED: Use global user data hook
import { 
  useBoardPermissions,
  useUserMeta,
  useUserManagementPermissions
} from '@/app/hooks/usePermissions'; // ✅ UPDATED: Use optimized RBAC hooks
import { UserWithId } from '../../_types/user.types';

interface AddMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentMembers: string[];
  boardId: string;
}

export function AddMembersModal({ isOpen, onClose, currentMembers, boardId }: AddMembersModalProps) {
  const { 
    addMembersToBoard,
    board 
  } = useSingleBoard(boardId);
  
  // ✅ UPDATED: Use optimized global user data hook
  const { 
    getAllUsers, 
    loading: userDataLoading,
    error: userDataError 
  } = useGlobalUserData();
  
  // ✅ UPDATED: Use optimized RBAC hooks - Single subscription each
  const boardPermissions = useBoardPermissions();
  const userMeta = useUserMeta();
  const userManagement = useUserManagementPermissions();
  
  // Local state for modal functionality
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ✅ UPDATED: Permission check with optimized hooks
  const canAddMembers = useMemo(() => {
    return boardPermissions.canManageMembers || userMeta.isAdmin;
  }, [boardPermissions.canManageMembers, userMeta.isAdmin]);

  // ✅ OPTIMIZED: Get all users from global store
  const userProfiles = useMemo(() => {
    const users = getAllUsers();
    return users.reduce((acc, user) => {
      acc[user.id] = user;
      return acc;
    }, {} as Record<string, any>);
  }, [getAllUsers]);

  // ✅ OPTIMIZED: Filter available users with RBAC-aware logic
  const availableUsers = useMemo(() => {
    if (!userProfiles || Object.keys(userProfiles).length === 0) return [];
    
    const currentMembersSet = new Set(currentMembers);
    const searchLower = searchTerm.toLowerCase();
    
    return Object.entries(userProfiles)
      .filter(([userId, userData]) => {
        // Exclude current members
        if (currentMembersSet.has(userId)) return false;
        
        // Only include users with 'Joined' status
        if (userData.status !== 'Joined') return false;
        
        // ✅ RBAC: Filter based on user type hierarchy
        if (!userMeta.isAdmin && !boardPermissions.canManageMembers) {
          return false; // Only admins and board managers can add members
        }
        
        // ✅ RBAC: Admins can add anyone, others have restrictions
        if (!userMeta.isAdmin) {
          const userType = userData.type?.toUpperCase();
          if (userType === 'ADMIN') {
            return false; // Only admins can add other admins
          }
          
          // ✅ UPDATED: Use proper team lead types
          const teamLeadTypes = ['DOMAIN EXPERT TL', 'IN-HOUSE TEAM TL', 'AGENT TRAINER TL', 'GENERAL AGENTS'];
          if (teamLeadTypes.includes(userType)) {
            // Team leads and general agents can only be added by admins or other team leads
            return userMeta.isTeamLead || userMeta.isGeneralAgent;
          }
        }
        
        // Filter by search term
        if (searchTerm) {
          const nameMatch = userData.name?.toLowerCase().includes(searchLower);
          const emailMatch = userData.email?.toLowerCase().includes(searchLower);
          const projectMatch = userData.project?.toLowerCase().includes(searchLower);
          const roleMatch = userData.type?.toLowerCase().includes(searchLower);
          return nameMatch || emailMatch || projectMatch || roleMatch;
        }
        
        return true;
      })
      .map(([userId, userData]): UserWithId => ({ userId, ...userData }))
      .sort((a, b) => {
        // ✅ ENHANCED: Sort by user type hierarchy, then by name
        const getTypeOrder = (type: string) => {
          const normalizedType = type?.toUpperCase();
          switch (normalizedType) {
            case 'ADMIN': return 0;
            case 'GENERAL AGENTS': return 1;
            case 'DOMAIN EXPERT TL':
            case 'IN-HOUSE TEAM TL':
            case 'AGENT TRAINER TL': return 2;
            case 'DOMAIN EXPERT':
            case 'IN-HOUSE TEAM':
            case 'AGENT TRAINER': return 3;
            default: return 4;
          }
        };
        
        const aTypeOrder = getTypeOrder(a.type || '');
        const bTypeOrder = getTypeOrder(b.type || '');
        
        if (aTypeOrder !== bTypeOrder) return aTypeOrder - bTypeOrder;
        
        // Then sort by name
        const nameCompare = (a.name || '').localeCompare(b.name || '');
        if (nameCompare !== 0) return nameCompare;
        
        return (a.project || '').localeCompare(b.project || '');
      });
  }, [userProfiles, currentMembers, searchTerm, userMeta.isAdmin, boardPermissions.canManageMembers, userMeta.isTeamLead, userMeta.isGeneralAgent]);

  // ✅ OPTIMIZED: Memoized counts
  const selectedCount = useMemo(() => selectedUsers.length, [selectedUsers.length]);
  const availableCount = useMemo(() => availableUsers.length, [availableUsers.length]);

  // ✅ ENHANCED: Get user type styling with updated types
  const getUserTypeStyle = (userType: string): string => {
    const normalizedType = userType?.toUpperCase();
    switch (normalizedType) {
      case 'ADMIN':
        return 'bg-red-500/20 text-red-400 border border-red-500/30';
      case 'GENERAL AGENTS':
        return 'bg-orange-500/20 text-orange-400 border border-orange-500/30';
      case 'DOMAIN EXPERT TL':
      case 'IN-HOUSE TEAM TL':
      case 'AGENT TRAINER TL':
        return 'bg-blue-500/20 text-blue-400 border border-blue-500/30';
      case 'DOMAIN EXPERT':
      case 'IN-HOUSE TEAM':
      case 'AGENT TRAINER':
        return 'bg-purple-500/20 text-purple-400 border border-purple-500/30';
      default:
        return 'bg-zinc-700/50 text-zinc-300 border border-zinc-600/30';
    }
  };

  const handleUserToggle = (userId: string) => {
    setSelectedUsers(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
    setError(null);
  };

  const handleSelectAll = () => {
    if (selectedCount === availableCount) {
      setSelectedUsers([]);
    } else {
      setSelectedUsers(availableUsers.map(user => user.userId));
    }
    setError(null);
  };

  const handleSubmit = async () => {
    if (selectedCount === 0 || !canAddMembers) return;

    setIsSubmitting(true);
    setError(null);
    
    try {
      console.log('🔄 Adding members to board:', { boardId, selectedUsers });
      
      await addMembersToBoard(selectedUsers);
      
      console.log('✅ Members added successfully');
      
      // Reset state and close modal
      setSelectedUsers([]);
      setSearchTerm('');
      onClose();
      
    } catch (error) {
      console.error('❌ Failed to add members:', error);
      setError(error instanceof Error ? error.message : 'Failed to add members. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    
    setSelectedUsers([]);
    setSearchTerm('');
    setError(null);
    onClose();
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setError(null);
  };

  // ✅ ADDED: Permission check early return with better messaging
  if (!canAddMembers) {
    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-zinc-900 border border-zinc-700 rounded-xl w-full max-w-md p-6 text-center">
          <div className="text-red-400 text-4xl mb-4">🚫</div>
          <h2 className="text-xl font-semibold text-zinc-100 mb-2">Access Denied</h2>
          <p className="text-zinc-400 mb-4">You don't have permission to add members to this board.</p>
          <div className="bg-zinc-800/50 rounded-lg p-3 mb-6">
            <p className="text-sm text-zinc-300 mb-1">Your role: <span className="font-medium">{userMeta.userType}</span></p>
            <p className="text-xs text-zinc-500">
              {userMeta.isAdmin ? 'Admin access' : 
               userMeta.isTeamLead ? 'Team Lead access' :
               userMeta.isGeneralAgent ? 'General Agent access' :
               'Standard user access'}
            </p>
            <p className="text-xs text-zinc-400 mt-2">
              Required: Board management permissions
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  if (!isOpen) return null;

  // ✅ UPDATED: Handle loading state from global user data
  const loading = userDataLoading;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-700 rounded-xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
        
        {/* Header with RBAC info */}
        <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-zinc-100">Add Members to Board</h2>
            {board && (
              <p className="text-sm text-zinc-400 mt-1">
                Adding to: <span className="text-zinc-300 font-medium">{board.name}</span>
              </p>
            )}
            {/* ✅ UPDATED: Permission indicator with better info */}
            <div className="flex items-center gap-4 mt-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">Your role:</span>
                <span className={`text-xs px-2 py-1 rounded ${getUserTypeStyle(userMeta.userType || 'User')}`}>
                  {userMeta.userType}
                </span>
              </div>
              <div className="text-xs text-zinc-500">
                {userMeta.isAdmin ? '• Can add all users' : 
                 boardPermissions.canManageMembers ? '• Can manage board members' :
                 '• Limited access'}
              </div>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={isSubmitting}
            className="text-zinc-400 hover:text-zinc-300 transition-colors p-2 hover:bg-zinc-800 rounded-lg disabled:opacity-50"
            aria-label="Close modal"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search and Controls */}
        <div className="p-6 border-b border-zinc-800">
          <div className="relative mb-4">
            <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search by name, email, project, or role..."
              value={searchTerm}
              onChange={handleSearchChange}
              disabled={isSubmitting}
              className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-colors disabled:opacity-50"
            />
          </div>

          {/* Stats and Select All */}
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-4">
              <span className="text-zinc-400">
                {availableCount} user{availableCount !== 1 ? 's' : ''} available
              </span>
              {selectedCount > 0 && (
                <span className="text-emerald-400 font-medium">
                  {selectedCount} selected
                </span>
              )}
            </div>
            
            {availableCount > 0 && (
              <button
                onClick={handleSelectAll}
                disabled={isSubmitting}
                className="text-emerald-400 hover:text-emerald-300 transition-colors disabled:opacity-50"
              >
                {selectedCount === availableCount ? 'Deselect All' : 'Select All'}
              </button>
            )}
          </div>

          {/* ✅ UPDATED: Show error from user data loading */}
          {(error || userDataError) && (
            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
              <p className="text-red-400 text-sm">{error || userDataError}</p>
            </div>
          )}
        </div>

        {/* User List */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
              <span className="ml-3 text-zinc-400">Loading users...</span>
            </div>
          ) : availableCount === 0 ? (
            <div className="text-center py-12">
              <div className="text-zinc-600 text-5xl mb-4">
                {searchTerm ? '🔍' : !canAddMembers ? '🚫' : '👥'}
              </div>
              <h3 className="text-zinc-300 font-medium mb-2">
                {searchTerm ? 'No users found' : 
                 !canAddMembers ? 'No permission' : 
                 'No available users'}
              </h3>
              <p className="text-zinc-400 text-sm">
                {searchTerm 
                  ? 'Try adjusting your search terms or check if users are already members.' 
                  : !canAddMembers
                    ? 'You need board management permissions to add members.'
                    : 'All eligible users are already members of this board.'}
              </p>
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="mt-3 text-emerald-400 hover:text-emerald-300 text-sm transition-colors"
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {availableUsers.map((user) => {
                const isSelected = selectedUsers.includes(user.userId);
                
                return (
                  <div
                    key={user.userId}
                    className={`flex items-center p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                      isSelected
                        ? 'bg-emerald-600/10 border-emerald-500/50 ring-1 ring-emerald-500/20'
                        : 'bg-zinc-800/30 border-zinc-700/50 hover:bg-zinc-800/60 hover:border-zinc-600'
                    } ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={() => !isSubmitting && handleUserToggle(user.userId)}
                  >
                    {/* Checkbox */}
                    <div className={`w-5 h-5 rounded border-2 mr-4 flex items-center justify-center transition-all duration-200 ${
                      isSelected
                        ? 'bg-emerald-500 border-emerald-500 scale-110'
                        : 'border-zinc-600 hover:border-zinc-500'
                    }`}>
                      {isSelected && (
                        <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>

                    {/* ✅ UPDATED: Use GlobalUserAvatar with enhanced features */}
                    <GlobalUserAvatar 
                      userId={user.userId} 
                      size="md" 
                      showTooltip={false}
                      showOnlineStatus={true}
                      className="mr-4 flex-shrink-0"
                    />

                    {/* User Info with enhanced RBAC styling */}
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-zinc-100 truncate">
                        {user.name || 'Unknown User'}
                      </div>
                      <div className="text-sm text-zinc-400 truncate">
                        {user.email}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        {/* ✅ UPDATED: Enhanced user type styling */}
                        <span className={`text-xs px-2 py-1 rounded font-medium ${getUserTypeStyle(user.type || 'User')}`}>
                          {user.type || 'User'}
                        </span>
                        {user.project && (
                          <span className="text-xs px-2 py-1 bg-zinc-700/50 text-zinc-400 rounded">
                            {user.project}
                          </span>
                        )}
                        {/* ✅ ADDED: Permission level indicator */}
                        {userMeta.isAdmin && (
                          <span className="text-xs text-zinc-500">
                            Level {userMeta.permissionLevel}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Access Level with better styling */}
                    <div className="flex-shrink-0 ml-4">
                      <div className="text-xs px-3 py-1 bg-blue-600/20 text-blue-300 rounded-full border border-blue-500/30 font-medium">
                        {user.access || 'Forum'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-zinc-800 flex items-center justify-between bg-zinc-900/50">
          <div className="text-sm text-zinc-400">
            {selectedCount > 0 ? (
              <span>
                {selectedCount} user{selectedCount !== 1 ? 's' : ''} selected
                {availableCount > 0 && (
                  <span className="text-zinc-500"> of {availableCount}</span>
                )}
              </span>
            ) : (
              <span>Select users to add to the board</span>
            )}
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-zinc-400 hover:text-zinc-300 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={selectedCount === 0 || isSubmitting || !canAddMembers}
              className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white rounded-lg transition-all duration-200 flex items-center gap-2 min-w-[120px] justify-center font-medium"
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Adding...</span>
                </>
              ) : (
                <span>
                  Add {selectedCount > 0 ? selectedCount : ''} Member{selectedCount !== 1 ? 's' : ''}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
