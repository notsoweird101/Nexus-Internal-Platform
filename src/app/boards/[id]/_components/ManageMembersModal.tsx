// /boards/[id]/_components/ManageMembersModal.tsx
/**
 * PURPOSE: Modal for managing board members - view, add, remove members
 * UPDATED: Fixed RBAC permission function calls
 */

'use client';

import React, { useState } from 'react';
import { useSingleBoard } from '../../_hooks/useSingleBoard';
import { GlobalUserAvatar } from '@/app/components/GlobalUserAvatar';
import { AddMembersModal } from './AddMembersModal';
import { useUserDataStore } from '@/app/stores/user-data-store';
import { 
  useIsAdmin, 
  useCurrentUserType,
  useBoardPermissions,
  useUserManagementPermissions
} from '@/app/hooks/usePermissions';
import { useAuth } from '@/app/context/AuthContext';

interface ManageMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  board: any;
  boardId: string;
}

export function ManageMembersModal({ isOpen, onClose, board, boardId }: ManageMembersModalProps) {
  const { removeMemberFromBoard } = useSingleBoard(boardId);
  
  // ✅ UPDATED: Use RBAC hooks for permissions
  const canManageBoard = useBoardPermissions();
  const isAdmin = useIsAdmin();
  const canEditUserData = useUserManagementPermissions(); // This returns a function
  const currentUserType = useCurrentUserType();
  
  // ✅ UPDATED: Use auth context and user data store

  const getUser = useUserDataStore(state => state.getUser);

  
  const [isAddMembersOpen, setIsAddMembersOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<string | null>(null);

  // ✅ FIXED: RBAC-based permission checking with proper function calls
  const permissions = {
    canEditBoard: canManageBoard.canUpdate || isAdmin,
    canRemoveMembers: canManageBoard.canManageMembers || isAdmin,
    canAddMembers: canManageBoard.canManageMembers || isAdmin,
    // ✅ FIXED: This is now a function that takes a userId parameter
    canViewMemberDetails: (userId: string) => canEditUserData.canEditUserData || isAdmin
  };

  // ✅ UPDATED: Get user display name from user data store
  const getUserDisplayName = (userId: string): string => {
    const user = getUser(userId);
    return user?.name || 'Unknown User';
  };

  // ✅ UPDATED: Enhanced role determination with RBAC integration
  const getMemberRole = (memberId: string): string => {
    if (board?.createdBy === memberId) return 'Owner';
    
    const user = getUser(memberId);
    if (!user) return 'Member';
    
    // ✅ RBAC-based role determination
    switch (user.type?.toUpperCase()) {
      case 'ADMIN':
        return 'Admin';
      case 'IN-HOUSE TEAM TL':
      case 'AGENT TRAINER TL':
      case 'DOMAIN EXPERT TL':
        return 'Team Lead';
      case 'DOMAIN EXPERT':
        return 'Domain Expert';
      case 'GENERAL AGENTS':
        return 'General Agent';
      default:
        return 'Member';
    }
  };

  // ✅ UPDATED: Get role-specific styling
  const getRoleStyle = (role: string): string => {
    switch (role) {
      case 'Owner':
        return 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30';
      case 'Admin':
        return 'bg-red-500/20 text-red-400 border border-red-500/30';
      case 'Team Lead':
        return 'bg-blue-500/20 text-blue-400 border border-blue-500/30';
      case 'Domain Expert':
        return 'bg-purple-500/20 text-purple-400 border border-purple-500/30';
      case 'General Agent':
        return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
      default:
        return 'bg-zinc-700 text-zinc-300';
    }
  };

  const getMemberTaskCount = (memberId: string): number => {
    // This would need to be implemented based on your task data
    // For now, returning a placeholder
    return 0;
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!permissions.canRemoveMembers) {
      alert('You do not have permission to remove members from this board.');
      return;
    }
    
    const memberName = getUserDisplayName(memberId);
    const confirmMessage = `Are you sure you want to remove ${memberName} from this board? They will lose access to all tasks and data.`;
    
    if (window.confirm(confirmMessage)) {
      setIsLoading(true);
      setMemberToRemove(memberId);
      
      try {
        await removeMemberFromBoard(memberId);
      } catch (error) {
        console.error('Failed to remove member:', error);
        alert('Failed to remove member. Please try again.');
      } finally {
        setIsLoading(false);
        setMemberToRemove(null);
      }
    }
  };

  // ✅ UPDATED: RBAC-based member removal check
  const canRemoveMember = (memberId: string): boolean => {
    if (!permissions.canRemoveMembers) return false;
    if (board?.createdBy === memberId) return false; // Can't remove owner
    
    const user = getUser(memberId);
    if (!user) return true; // Unknown users can be removed
    
    // ✅ RBAC: Only admins can remove other admins or team leads
    const memberUserType = user.type?.toUpperCase();
    if (memberUserType === 'ADMIN' || memberUserType === 'IN-HOUSE TEAM TL' || memberUserType === 'AGENT TRAINER TL' || memberUserType === 'DOMAIN EXPERT TL') {
      return isAdmin;
    }
    
    return true;
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
          
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-zinc-800">
            <div>
              <h2 className="text-xl font-semibold text-zinc-100">Manage Members</h2>
              <p className="text-sm text-zinc-400 mt-1">
                {board?.members?.length || 0} member{(board?.members?.length || 0) !== 1 ? 's' : ''} in this board
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Your role: {currentUserType || 'User'} • {permissions.canEditBoard ? 'Can manage members' : 'Read-only access'}
              </p>
            </div>
            
            <div className="flex items-center gap-2">
              {permissions.canAddMembers && (
                <button
                  onClick={() => setIsAddMembersOpen(true)}
                  className="px-3 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-400 rounded-lg transition-colors text-sm flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  Add Members
                </button>
              )}
              
              <button
                onClick={onClose}
                className="p-2 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Members List */}
          <div className="flex-1 overflow-y-auto max-h-[60vh]">
            {!board?.members || board.members.length === 0 ? (
              <div className="p-8 text-center text-zinc-500">
                <svg className="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
                </svg>
                <p>No members in this board</p>
              </div>
            ) : (
              <div className="p-6 space-y-3">
                {board.members.map((memberId: string) => {
                  const isOwner = board.createdBy === memberId;
                  const memberRole = getMemberRole(memberId);
                  const isCurrentUserRemoving = memberToRemove === memberId && isLoading;
                  const canRemove = canRemoveMember(memberId) && !isCurrentUserRemoving;
                  const user = getUser(memberId);
                  
                  return (
                    <div
                      key={memberId}
                      className={`flex items-center justify-between p-4 bg-zinc-800/50 border border-zinc-700 rounded-lg transition-all ${
                        isCurrentUserRemoving ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <GlobalUserAvatar 
                          userId={memberId} 
                          size="lg"
                          showTooltip={true}
                          showOnlineStatus={true}
                          className="ring-2 ring-zinc-700"
                        />
                        
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-medium text-zinc-100">
                              {getUserDisplayName(memberId)}
                            </h3>
                            
                            <span className={`px-2 py-1 text-xs rounded-full ${getRoleStyle(memberRole)}`}>
                              {memberRole}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-3 mt-1">
                            <p className="text-sm text-zinc-400">
                              {getMemberTaskCount(memberId)} assigned tasks
                            </p>
                            
                            {/* ✅ FIXED: Call the function with the memberId parameter */}
                            {permissions.canViewMemberDetails(memberId) && user && (
                              <>
                                <span className="text-zinc-600">•</span>
                                <p className="text-sm text-zinc-500">
                                  {user.type}
                                  {user.project && ` • ${user.project}`}
                                </p>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Member Actions */}
                        {canRemove ? (
                          <button
                            onClick={() => handleRemoveMember(memberId)}
                            disabled={isCurrentUserRemoving}
                            className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Remove member"
                          >
                            {isCurrentUserRemoving ? (
                              <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            )}
                          </button>
                        ) : (
                          <div className="text-xs text-zinc-500 px-2">
                            {isOwner ? 'Cannot remove owner' : 
                             !permissions.canRemoveMembers ? 'No permission' : 
                             'Protected role'}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Info */}
          <div className="px-6 py-4 border-t border-zinc-800 bg-zinc-900/50">
            <div className="flex items-center justify-between text-sm">
              <div className="text-zinc-400">
                💡 {permissions.canEditBoard ? 
                    'You can manage members and their access to this board' : 
                    'You have read-only access to member information'}
              </div>
              
              <div className="text-zinc-500">
                Created by {getUserDisplayName(board?.createdBy) || 'Unknown'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Members Modal */}
      {permissions.canAddMembers && (
        <AddMembersModal
          isOpen={isAddMembersOpen}
          onClose={() => setIsAddMembersOpen(false)}
          currentMembers={board?.members || []}
          boardId={boardId}
        />
      )}
    </>
  );
}
