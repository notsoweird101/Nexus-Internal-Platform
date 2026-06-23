'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { 
  FaEdit, 
  FaUsers, 
  FaArchive, 
  FaTrash,
  FaEllipsisV,
  FaSearch,
  FaHome,
  FaChevronRight,
  FaClock
} from 'react-icons/fa';
import { database } from '@/app/utils/init-firebase';
import { ref, push, set, get } from 'firebase/database';
import { useSingleBoard } from '../../_hooks/useSingleBoard';
import { GlobalUserAvatar } from '@/app/components/GlobalUserAvatar';
import { EditBoardModal } from './EditBoardModal';
import { GlobalSearchModal } from './GlobalSearchModal';
import { ManageMembersModal } from './ManageMembersModal';
import { 
  useBoardPermissions,
  useUserMeta,
} from '@/app/hooks/usePermissions';
import { useGlobalUserData } from '@/app/hooks/useGlobalUserData';
import { useServerSession } from '@/app/_providers/SessionClientProvider';

// ✅ FIXED: User data type definition
interface UserData {
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  type: string;
}

// Board deletion request interface
interface BoardDeletionRequest {
  id: string;
  boardId: string;
  boardName: string;
  requestedBy: string;
  requestedByName: string;
  requestedAt: string;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
}

// ✅ FIXED: Breadcrumbs with truly unique keys
const Breadcrumbs = React.memo(({ boardName }: { boardName: string }) => {
  const pathname = usePathname();
  
  const breadcrumbItems = useMemo(() => {
    // Create unique IDs based on content and timestamp to prevent duplicate keys
    const uniqueId = Math.random().toString(36).substring(2, 15);
    const items = [
      { 
        label: 'Boards', 
        href: '/boards', 
        icon: FaHome, 
        isHome: true, 
        id: `breadcrumb-home-${uniqueId}` 
      },
      { 
        label: boardName, 
        href: pathname, 
        icon: null, 
        isHome: false, 
        id: `breadcrumb-board-${boardName.replace(/[^a-zA-Z0-9]/g, '-')}-${uniqueId}` 
      }
    ];
    return items;
  }, [boardName, pathname]);

  return (
    <nav className="flex items-center text-xs text-zinc-500">
      {breadcrumbItems.map((item, index) => (
        // ✅ FIXED: Use unique IDs to prevent duplicate keys
        <React.Fragment key={item.id}>
          {index > 0 && (
            <FaChevronRight className="w-2.5 h-2.5 mx-1.5 text-zinc-600" />
          )}
          <div className="flex items-center">
            {item.icon && <item.icon className="w-3 h-3 mr-1" />}
            {index === breadcrumbItems.length - 1 ? (
              <span className="text-zinc-300 font-medium truncate max-w-[150px]">
                {item.label}
              </span>
            ) : (
              <Link
                href={item.href}
                className="hover:text-zinc-300 transition-colors truncate font-medium"
              >
                {item.label}
              </Link>
            )}
          </div>
        </React.Fragment>
      ))}
    </nav>
  );
});

Breadcrumbs.displayName = 'Breadcrumbs';

interface BoardActionsMenuProps {
  onEditBoard: () => void;
  onManageMembers: () => void;
  onArchiveBoard: () => void;
  onDeleteBoard: () => void;
  onRequestDeletion: () => void;
  boardId: string;
}

const BoardActionsMenu = React.memo(({ 
  onEditBoard, 
  onManageMembers,
  onArchiveBoard, 
  onDeleteBoard,
  onRequestDeletion,
  boardId
}: BoardActionsMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [buttonRect, setButtonRect] = useState<DOMRect | null>(null);
  const [mounted, setMounted] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // ✅ UPDATED: Use optimized RBAC hooks
  const boardPermissions = useBoardPermissions();
  const userMeta = useUserMeta();
  const { getAllUsers } = useGlobalUserData();

  // Check if admins or general agents exist
  const hasHigherAuthorityUsers = useMemo(() => {
    const allUsers = getAllUsers();
    return allUsers.some(user => user.type === 'ADMIN');
  }, [getAllUsers]);

  // Board deletion logic
  const canDeleteBoard = useMemo(() => {
    if (userMeta.isAdmin) return true;
    
    if (userMeta.isTeamLead) {
      return !hasHigherAuthorityUsers;
    }
    
    return false;
  }, [userMeta.isAdmin, userMeta.isTeamLead, hasHigherAuthorityUsers]);

  const canRequestDeletion = useMemo(() => {
    return userMeta.isTeamLead && hasHigherAuthorityUsers;
  }, [userMeta.isTeamLead, hasHigherAuthorityUsers]);

  const permissions = useMemo(() => {
    const canEdit = boardPermissions.canUpdate || userMeta.isAdmin;
    const canManageMembers = boardPermissions.canManageMembers || userMeta.isAdmin;
    const canArchive = boardPermissions.canArchive || userMeta.isAdmin;
    
    return {
      canEditBoard: canEdit,
      canManageMembers: canManageMembers,
      canArchiveBoard: canArchive,
      canDeleteBoard: canDeleteBoard,
      canRequestDeletion: canRequestDeletion
    };
  }, [boardPermissions, userMeta, canDeleteBoard, canRequestDeletion]);

  const canSeeActionsMenu = useMemo(() => {
    const hasAnyPermission = permissions.canEditBoard || 
                           permissions.canManageMembers || 
                           permissions.canArchiveBoard || 
                           permissions.canDeleteBoard ||
                           permissions.canRequestDeletion;
    
    const hasRequiredRole = userMeta.isAdmin || 
                           userMeta.isTeamLead || 
                           userMeta.isGeneralAgent ||
                           boardPermissions.canUpdate ||
                           boardPermissions.canManageMembers;
    
    return hasAnyPermission && hasRequiredRole;
  }, [permissions, userMeta, boardPermissions]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleClickOutside = useCallback((event: MouseEvent) => {
    if (menuRef.current && !menuRef.current.contains(event.target as Node) &&
        buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
      setIsOpen(false);
      setButtonRect(null);
    }
  }, []);

  const handleScroll = useCallback(() => {
    if (isOpen) {
      setIsOpen(false);
      setButtonRect(null);
    }
  }, [isOpen]);

  const handleResize = useCallback(() => {
    if (isOpen) {
      setIsOpen(false);
      setButtonRect(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('scroll', handleScroll, true);
      window.addEventListener('resize', handleResize);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen, handleClickOutside, handleScroll, handleResize]);

  const handleToggleMenu = useCallback(() => {
    if (!isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setButtonRect(rect);
      setIsOpen(true);
    } else {
      setIsOpen(false);
      setButtonRect(null);
    }
  }, [isOpen]);
  
  const menuItems = useMemo(() => [
    {
      label: 'Edit Board',
      icon: FaEdit,
      onClick: () => { 
        onEditBoard(); 
        setIsOpen(false); 
        setButtonRect(null);
      },
      show: permissions.canEditBoard,
      requiredRole: 'Board Manager or Admin'
    },
    {
      label: 'Manage Members',
      icon: FaUsers,
      onClick: () => { 
        onManageMembers(); 
        setIsOpen(false); 
        setButtonRect(null);
      },
      show: permissions.canManageMembers,
      divider: true,
      requiredRole: 'Board Manager or Admin'
    },
    {
      label: 'Archive Board',
      icon: FaArchive,
      onClick: () => { 
        onArchiveBoard(); 
        setIsOpen(false); 
        setButtonRect(null);
      },
      show: permissions.canArchiveBoard,
      dangerous: true,
      requiredRole: 'Board Manager or Admin'
    },
    {
      label: 'Delete Board',
      icon: FaTrash,
      onClick: () => { 
        onDeleteBoard(); 
        setIsOpen(false); 
        setButtonRect(null);
      },
      show: permissions.canDeleteBoard,
      dangerous: true,
      requiredRole: 'Admin or Team Lead (if no higher authority)'
    },
    {
      label: 'Request Deletion',
      icon: FaClock,
      onClick: () => { 
        onRequestDeletion(); 
        setIsOpen(false); 
        setButtonRect(null);
      },
      show: permissions.canRequestDeletion,
      dangerous: true,
      requiredRole: 'Team Lead (requires approval)'
    }
  ], [
    permissions,
    onEditBoard, 
    onManageMembers, 
    onArchiveBoard, 
    onDeleteBoard,
    onRequestDeletion
  ]);

  const visibleItems = useMemo(() => menuItems.filter(item => item.show), [menuItems]);

  const getDropdownStyle = useCallback(() => {
    if (!buttonRect) return {};

    const dropdownWidth = 200;
    const dropdownHeight = visibleItems.length * 44 + 12;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const scrollY = window.scrollY;

    let top = buttonRect.bottom + 8;
    let right = viewportWidth - buttonRect.right;

    if (right + dropdownWidth > viewportWidth - 8) {
      right = viewportWidth - buttonRect.left - dropdownWidth - 8;
    }
    if (right < 8) {
      right = 8;
    }

    if (top + dropdownHeight > viewportHeight + scrollY - 8) {
      top = buttonRect.top - dropdownHeight - 8;
    }

    return {
      position: 'fixed' as const,
      top: top,
      right: right,
      zIndex: 9999,
    };
  }, [buttonRect, visibleItems.length]);

  if (!canSeeActionsMenu) {
    return null;
  }

  const getRoleBasedTooltip = () => {
    if (userMeta.isAdmin) return 'Board actions (Admin)';
    if (userMeta.isTeamLead) return 'Board actions (Team Lead)';
    if (userMeta.isGeneralAgent) return 'Board actions (General Agent)';
    if (boardPermissions.canUpdate) return 'Board actions (Board Manager)';
    return 'Board actions';
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onClick={handleToggleMenu}
        className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/30 rounded-md transition-all duration-200"
        aria-label="Board actions"
        title={getRoleBasedTooltip()}
      >
        <FaEllipsisV className="w-3.5 h-3.5" />
      </button>

      {mounted && isOpen && buttonRect && createPortal(
        <div 
          ref={menuRef}
          className="relative"
          style={getDropdownStyle()}
        >
          <div 
            className="absolute -top-1 right-2 w-3 h-3 border-t border-l border-zinc-700/30 rotate-45"
            style={{
              backdropFilter: 'blur(12px)',
              zIndex: 1
            }}
          />
          
          <div className="relative bg-zinc-800/20 backdrop-blur-xl border border-zinc-700/30 rounded-lg shadow-2xl w-50 overflow-hidden">
            <div className="">
              {visibleItems.map((item, index) => {
                const IconComponent = item.icon;
                return (
                  <React.Fragment key={`menu-item-${item.label}-${index}`}>
                    <button
                      onClick={item.onClick}
                      className={`w-full text-left px-3 py-2.5 text-xs flex items-center gap-2.5 transition-all duration-200 relative z-10 ${
                        item.dangerous 
                          ? 'text-red-400 hover:bg-red-500/10 hover:text-red-300' 
                          : 'text-zinc-300 hover:bg-white/5 hover:text-zinc-100'
                      }`}
                      title={item.requiredRole}
                    >
                      <IconComponent className="w-3.5 h-3.5" />
                      {item.label}
                      {item.label === 'Request Deletion' && (
                        <span className="ml-auto text-xs text-orange-400">⏳</span>
                      )}
                    </button>
                    {item.divider && index < visibleItems.length - 1 && (
                      <div key={`divider-${index}`} className="h-px bg-zinc-700/30 my-0.5 mx-3" />
                    )}
                  </React.Fragment>
                );
              })}
              

            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
});

BoardActionsMenu.displayName = 'BoardActionsMenu';

// Board deletion request handler
const createDeletionRequest = async (
  boardId: string, 
  boardName: string, 
  requestedBy: string, 
  requestedByName: string,
  reason?: string
) => {
  const requestRef = push(ref(database, 'boardDeletionRequests'));
  const requestData: Omit<BoardDeletionRequest, 'id'> = {
    boardId,
    boardName,
    requestedBy,
    requestedByName,
    requestedAt: new Date().toISOString(),
    reason: reason || '',
    status: 'pending'
  };
  
  await set(requestRef, requestData);
  
  // Create notifications for admins and general agents
  const allUsers = await get(ref(database, 'invitedUsers'));
  if (allUsers.exists()) {
    const users = allUsers.val();
    
    // ✅ FIXED: Properly type the userData in the filter and loop
    const authorityUsers = Object.entries(users).filter(([_, userData]: [string, any]) => 
      userData && 
      typeof userData === 'object' && 
      userData.email &&
      (userData.type === 'ADMIN' || userData.type === 'ADMIN')
    );
    
    // ✅ FIXED: Type the loop variables properly
    for (const [userId, userData] of authorityUsers as [string, any][]) {
      // ✅ FIXED: Add safety check before accessing properties
      if (!userData || typeof userData !== 'object' || !userData.email) {
        console.warn(`Invalid user data for userId ${userId}:`, userData);
        continue;
      }
      
      try {
        const email = userData.email.replace(/\./g, '_');
        const notificationRef = push(ref(database, `notifications/${email}`));
        
        await set(notificationRef, {
          type: 'board_deletion_request',
          fromUser: requestedByName,
          message: `requested deletion of board "${boardName}"`,
          boardId,
          boardName,
          requestId: requestRef.key,
          timestamp: Date.now(),
          read: false
        });
        
        console.log(`Notification sent to ${userData.email} for board deletion request`);
      } catch (error) {
        console.error(`Failed to send notification to ${userData.email}:`, error);
      }
    }
  }
  
  return requestRef.key;
};


const CompactSearch = React.memo(({ onOpenGlobalSearch }: { onOpenGlobalSearch: () => void }) => {
  return (
    <button
      onClick={onOpenGlobalSearch}
      className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800/30 hover:bg-zinc-700/40 border border-zinc-700/50 text-zinc-400 hover:text-zinc-300 rounded-lg transition-all duration-200 min-w-[180px] text-left backdrop-blur-sm"
    >
      <FaSearch className="w-3.5 h-3.5" />
      <span className="text-xs">Search tasks, files...</span>
      <div className="ml-auto flex items-center gap-0.5 text-xs">
        <kbd className="px-1.5 py-0.5 bg-zinc-700/50 text-zinc-300 rounded text-xs">⌘</kbd>
        <kbd className="px-1.5 py-0.5 bg-zinc-700/50 text-zinc-300 rounded text-xs">K</kbd>
      </div>
    </button>
  );
});

CompactSearch.displayName = 'CompactSearch';

export function BoardHeader({ boardId }: { boardId: string }) {
  const { 
    board, 
    archiveBoard,
    deleteBoard 
  } = useSingleBoard(boardId);
  
  // ✅ FIXED: Use server session instead of useAuth
  const { session, isAuthenticated } = useServerSession();
  
  // ✅ FIXED: Create properly typed user data from session
  const userData = useMemo<UserData | null>(() => {
    if (session && isAuthenticated) {
      return {
        id: session.userId || '',
        displayName: session.name || 'User',
        email: session.email || '',
        photoURL: session.photoURL || '',
        type: session.userType || 'USER',
      };
    }
    
    return null;
  }, [session?.userId, session?.name, session?.email, session?.photoURL, session?.userType, isAuthenticated]);
  
  const userMeta = useUserMeta();
  
  const [isEditBoardOpen, setIsEditBoardOpen] = useState(false);
  const [isManageMembersOpen, setIsManageMembersOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
      event.preventDefault();
      setIsGlobalSearchOpen(true);
    }
  }, []);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const handleArchiveBoard = useCallback(async () => {
    if (window.confirm('Are you sure you want to archive this board? It will be hidden from your board list.')) {
      try {
        await archiveBoard();
      } catch (error) {
        console.error('Failed to archive board:', error);
      }
    }
  }, [archiveBoard]);

  const handleDeleteBoard = useCallback(async () => {
    if (!board) return;
    
    const boardName = board.name;
    const confirmation = window.prompt(
      `This will permanently delete the board "${boardName}" and all its data. Type "${boardName}" to confirm:`
    );
    
    if (confirmation === boardName) {
      try {
        await deleteBoard();
      } catch (error) {
        console.error('Failed to delete board:', error);
      }
    }
  }, [board, deleteBoard]);

  // ✅ FIXED: Handle deletion request with proper validation
  const handleRequestDeletion = useCallback(async () => {
    if (!board) {
      console.error('Board data not available');
      return;
    }
    
    if (!userData?.id) {
      console.error('User data not available or invalid');
      alert('Unable to process request. Please refresh and try again.');
      return;
    }
    
    const reason = window.prompt(
      `Please provide a reason for requesting deletion of "${board.name}":`
    );
    
    if (reason !== null && reason.trim()) {
      try {
        await createDeletionRequest(
          board.id,
          board.name,
          userData.id,
          userData.displayName || userData.email || 'Unknown User',
          reason.trim()
        );
        
        alert('Deletion request submitted. Admins and General Agents will be notified for approval.');
      } catch (error) {
        console.error('Failed to create deletion request:', error);
        alert('Failed to submit deletion request. Please try again.');
      }
    }
  }, [board, userData]);

  const handleOpenGlobalSearch = useCallback(() => setIsGlobalSearchOpen(true), []);
  const handleCloseGlobalSearch = useCallback(() => setIsGlobalSearchOpen(false), []);
  const handleOpenEditBoard = useCallback(() => setIsEditBoardOpen(true), []);
  const handleCloseEditBoard = useCallback(() => setIsEditBoardOpen(false), []);
  const handleOpenManageMembers = useCallback(() => setIsManageMembersOpen(true), []);
  const handleCloseManageMembers = useCallback(() => setIsManageMembersOpen(false), []);

  if (!board) {
    return (
      <div className="bg-zinc-900/80 border-b border-zinc-800/30 backdrop-blur-xl relative z-10">
        <div className="w-full max-w-[80vw] mx-auto px-4 py-2">
          <div className="space-y-2">
            <div className="h-3 bg-zinc-800/50 rounded w-24 animate-pulse" />
            <div className="h-px bg-zinc-800/30" />
            <div className="flex items-center justify-between gap-4">
              <div className="h-6 bg-zinc-800/50 rounded animate-pulse w-48" />
              <div className="h-7 w-28 bg-emerald-900/20 rounded animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-zinc-900/30 border-b border-white/10 backdrop-blur-xl relative z-10">
        <div className="w-full max-w-[80vw] mx-auto pl-4 pr-6 py-2">
          <div className="space-y-2">
            <Breadcrumbs boardName={board.name} />
            
            <div className="h-px bg-white/10" />
            
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-bold text-zinc-100 truncate">
                      {board.name}
                    </h1>
                    
                    {board.isDefault && (
                      <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 text-xs font-semibold rounded-full border border-blue-500/30">
                        Default
                      </span>
                    )}
                    
                    {userMeta.userType && (
                      <span className="px-2 py-0.5 bg-zinc-700/50 text-zinc-400 text-xs rounded-full border border-zinc-600/30">
                        {userMeta.isAdmin ? 'Admin' : 
                         userMeta.isTeamLead ? 'Team Lead' :
                         userMeta.isGeneralAgent ? 'General Agent' :
                         'Member'}
                      </span>
                    )}
                  </div>
                  
                  {board.description && (
                    <p className="text-xs text-zinc-400 mt-0.5 truncate">
                      {board.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="hidden lg:block">
                <CompactSearch onOpenGlobalSearch={handleOpenGlobalSearch} />
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleOpenGlobalSearch}
                  className="lg:hidden p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/30 rounded-md transition-all duration-200"
                  aria-label="Search"
                >
                  <FaSearch className="w-3.5 h-3.5" />
                </button>

                {/* ✅ UPDATED: Member avatars with proper keys */}
                <div className="flex items-center">
                  {board.members.slice(0, 4).map((memberId: string, index: number) => (
                    <div
                      key={`member-${memberId}-${index}`}
                      className="relative"
                      style={{ 
                        marginLeft: index > 0 ? '-0.375rem' : '0',
                        zIndex: 10 - index
                      }}
                    >
                      <GlobalUserAvatar 
                        userId={memberId}
                        size="sm"
                        showTooltip={true}
                        showOnlineStatus={true}
                        className="relative ring-2 ring-zinc-900 hover:ring-zinc-700 transition-all duration-200"
                      />
                    </div>
                  ))}
                  {board.members.length > 4 && (
                    <div 
                      key="additional-members"
                      className="relative w-7 h-7 bg-zinc-700/80 backdrop-blur-sm rounded-full flex items-center justify-center text-xs text-zinc-300 font-semibold ring-2 ring-zinc-900 hover:bg-zinc-600/80 transition-colors cursor-pointer"
                      style={{ 
                        marginLeft: '-0.375rem',
                        zIndex: 5
                      }}
                      title={`${board.members.length - 4} more members`}
                    >
                      +{board.members.length - 4}
                    </div>
                  )}
                </div>

                {/* Board actions menu with enhanced deletion approval system */}
                <BoardActionsMenu
                  onEditBoard={handleOpenEditBoard}
                  onManageMembers={handleOpenManageMembers}
                  onArchiveBoard={handleArchiveBoard}
                  onDeleteBoard={handleDeleteBoard}
                  onRequestDeletion={handleRequestDeletion}
                  boardId={boardId}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <EditBoardModal
        isOpen={isEditBoardOpen}
        onClose={handleCloseEditBoard}
        board={board}
        boardId={boardId}
      />

      <ManageMembersModal
        isOpen={isManageMembersOpen}
        onClose={handleCloseManageMembers}
        board={board}
        boardId={boardId}
      />
      
      <GlobalSearchModal
        isOpen={isGlobalSearchOpen}
        onClose={handleCloseGlobalSearch}
        boardId={board.id}
      />
    </>
  );
}