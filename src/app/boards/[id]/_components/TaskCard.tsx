'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation'; // ✅ ADDED: Import useRouter
import { BoardTask, LinkPreview } from '../../_types/board.types';
import { GlobalUserAvatar } from '@/app/components/GlobalUserAvatar'; // ✅ UPDATED: Use GlobalUserAvatar
import { useSingleBoard } from '../../_hooks/useSingleBoard';
import {
  useTaskPermissions,
  useCurrentUserType,
  useCurrentUserId,
  useIsAdmin,
  useIsTeamLead
} from '@/app/hooks/usePermissions'; // ✅ ADDED: RBAC hooks

interface TaskCardProps {
  task: BoardTask;
  onTaskClick?: (taskId: string) => void;
  boardId: string;
}

export function TaskCard({ task, onTaskClick, boardId }: TaskCardProps) {
  const [showEditMenu, setShowEditMenu] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const { updateTask, completeTaskByUser, uncompleteTaskByUser, getTaskCompletionStatus } = useSingleBoard(boardId);
  const router = useRouter(); // ✅ ADDED: Router for URL navigation

  // ✅ UPDATED: Use RBAC hooks instead of getUserPermissions
  const canManageTask = useTaskPermissions();
  const isAdmin = useIsAdmin();
  const isTeamLead = useIsTeamLead();
  const currentUserType = useCurrentUserType();
  const currentUserId = useCurrentUserId();

  // ✅ UPDATED: RBAC-based permissions
  const permissions = {
    canEditTasks: canManageTask.canUpdate || isAdmin
  };

  // ✅ FIXED: Only update URL, don't manage modal state locally
const handleTaskClick = (e: React.MouseEvent) => {
  e.stopPropagation();
  
  const newUrl = `/boards?boardId=${boardId}&taskId=${task.id}`;
  router.push(newUrl, { scroll: false }); // Changed from replace to push
};

  const handleEditMenuClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowEditMenu(!showEditMenu);
  };

  const handleMarkAsDone = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!currentUserId) {
      console.error('No current user ID available');
      return;
    }

    try {
      // Check if current user has already completed this task
      const userCompletion = task.completions?.find(c => c.userId === currentUserId);

      if (userCompletion) {
        // User has already completed - uncomplete it
        await uncompleteTaskByUser(task.id, currentUserId);
      } else {
        // User hasn't completed - mark as complete
        await completeTaskByUser(task.id, currentUserId, {
          userId: currentUserId,
          completionNote: '',
          timeSpentDays: 0
        });
      }
    } catch (error) {
      console.error('Failed to update task completion:', error);
    }
  };

  const handleLinkClick = (e: React.MouseEvent, url: string) => {
    e.stopPropagation();
    window.open(url, '_blank');
  };

  // ✅ CONSISTENT: Same colors for all cases
  const getPriorityConfig = (priority: string) => {
    switch (priority) {
      case 'high':
        return { 
          color: 'bg-red-500/20 text-red-400 border-red-500/30', 
          label: 'High',
          dot: 'bg-red-500'
        };
      case 'medium':
        return { 
          color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30', 
          label: 'Medium',
          dot: 'bg-yellow-500'
        };
      case 'low':
        return { 
          color: 'bg-green-500/20 text-green-400 border-green-500/30', 
          label: 'Low',
          dot: 'bg-green-500'
        };
      default:
        return null;
    }
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'done':
        return { color: 'bg-green-500/20 text-green-400 border-green-500/30', label: 'Done' };
      case 'in-progress':
        return { color: 'bg-blue-500/20 text-blue-400 border-blue-500/30', label: 'In Progress' };
      case 'review':
        return { color: 'bg-purple-500/20 text-purple-400 border-purple-500/30', label: 'Review' };
      case 'todo':
        return { color: 'bg-zinc-600/20 text-zinc-400 border-zinc-600/30', label: 'To Do' };
      default:
        return { color: 'bg-zinc-600/20 text-zinc-400 border-zinc-600/30', label: 'Unknown' };
    }
  };

  const formatDueDate = (dueDate: any) => {
    if (!dueDate) return null;
    
    let date;
    if (dueDate.seconds) {
      date = new Date(dueDate.seconds * 1000);
    } else if (dueDate._methodName) {
      return null;
    } else {
      date = new Date(dueDate);
    }
    
    const now = new Date();
    const isOverdue = date < now;
    
    return { isOverdue };
  };

  // Data extraction
  const dueInfo = formatDueDate(task.dueDate);
  const hasAttachments = task.attachments && task.attachments.length > 0;
  const hasLinkPreviews = task.linkPreviews && task.linkPreviews.length > 0;
  const priorityConfig = getPriorityConfig(task.priority);
  const statusConfig = getStatusConfig(task.status);

  // ✅ MULTI-USER COMPLETION LOGIC
  // For normal users: Show completed if THEY have completed it
  // For admins/TLs: Show completed only if ALL assigned users have completed it
  const currentUserHasCompleted = task.completions?.some(c => c.userId === currentUserId) || false;
  const allUsersCompleted = task.isFullyCompleted || task.status === 'done';

  // Determine what to show based on user role
  const isCompleted = (isAdmin || isTeamLead)
    ? allUsersCompleted // Admins/TLs see fully completed status
    : currentUserHasCompleted; // Normal users see their own completion

  const canEdit = permissions.canEditTasks;
  const hasAssignedUsers = task.assignedTo && task.assignedTo.length > 0;

  // Build consistent tags
  const topTags = [];
  if (priorityConfig) topTags.push({ ...priorityConfig, type: 'priority' });
  topTags.push({ ...statusConfig, type: 'status' });

  // ✅ SPECIAL TAG: Show when admin/TL has completed their part but task isn't fully complete
  if ((isAdmin || isTeamLead) && currentUserHasCompleted && !allUsersCompleted) {
    topTags.push({
      color: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
      label: '✓ You Completed',
      type: 'personal-completion'
    });
  }

  if (dueInfo?.isOverdue) {
    topTags.push({
      color: 'bg-red-500/20 text-red-400 border-red-500/30',
      label: 'Overdue',
      type: 'overdue'
    });
  }

  // Bottom tags (max 2 + count)
  const bottomTags = [];
  if (task.tags && task.tags.length > 0) {
    bottomTags.push(...task.tags.map(tag => ({ 
      color: 'bg-zinc-700/50 text-zinc-300 border-zinc-600/30', 
      label: tag,
      type: 'tag'
    })));
  }
  const visibleBottomTags = bottomTags.slice(0, 2);
  const remainingBottomCount = Math.max(0, bottomTags.length - 2);

  return (
    <div 
      className={`group relative bg-zinc-800/40 backdrop-blur-sm border border-zinc-700/50 rounded-lg overflow-hidden cursor-pointer transition-all duration-200 hover:border-zinc-600/50 ${
        isCompleted ? 'opacity-70' : ''
      }`}
      onClick={handleTaskClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      data-task-card
      data-task-id={task.id}
    >
      
      {/* LINK PREVIEW SECTION */}
      {hasLinkPreviews && task.linkPreviews && (
        <div className="relative">
          {/* ✅ COMPACT: Reduced screenshot height */}
          <div 
            className="w-full h-24 cursor-pointer"
            onClick={(e) => handleLinkClick(e, task.linkPreviews![0].url)}
          >
            <img
              src={task.linkPreviews[0].screenshot}
              alt={task.linkPreviews[0].title || 'Link preview'}
              className="w-full h-full object-cover"
            />
          </div>
          
          {/* ✅ CONSISTENT: Same tag colors as non-preview */}
          <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between">
            <div className="flex items-center gap-1">
              {topTags.map((tag, index) => (
                <span
                  key={`overlay-${tag.type}-${index}`}
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-medium backdrop-blur-sm ${tag.color}`}
                >
                  {tag.type === 'priority' && 'dot' in tag && (
                    <div className={`w-1 h-1 rounded-full ${tag.dot}`}></div>
                  )}
                  {tag.label}
                </span>
              ))}
            </div>

            {/* ✅ HOVER ONLY: Three dots only on hover */}
            {canEdit && (
              <button
                onClick={handleEditMenuClick}
                className={`p-1 bg-black/50 backdrop-blur-sm rounded text-white/80 transition-all duration-200 ${
                  isHovered ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}

      {/* NO LINK PREVIEW - COMPACT TOP TAGS */}
      {!hasLinkPreviews && (
        <div className="p-2 pb-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              {topTags.map((tag, index) => (
                <span
                  key={`top-${tag.type}-${index}`}
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-medium border ${tag.color}`}
                >
                  {tag.type === 'priority' && 'dot' in tag && (
                    <div className={`w-1 h-1 rounded-full ${tag.dot}`}></div>
                  )}
                  {tag.label}
                </span>
              ))}
            </div>

            {/* ✅ HOVER ONLY: Three dots only on hover */}
            {canEdit && (
              <button
                onClick={handleEditMenuClick}
                className={`transition-all duration-200 p-1 rounded ${
                  isHovered ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <svg className="w-3 h-3 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ✅ COMPACT: Card content with reduced padding */}
      <div className="p-2">
        
        {/* ✅ COMPACT: Title with minimal spacing */}
        <div className="mb-2">
          <div className="relative">
            {/* Checkbox positioned absolutely - only visible on hover */}
            <div className={`absolute left-0 top-0.5 z-10 transition-all duration-300 ease-in-out ${
              isHovered ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
            }`}>
              <button
                onClick={handleMarkAsDone}
                className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center transition-all duration-200 ease-in-out ${
                  isCompleted 
                    ? 'bg-green-500 border-green-500 text-white' 
                    : 'border-zinc-500 hover:border-green-400'
                }`}
              >
                {isCompleted && (
                  <svg 
                    className="w-2 h-2 transition-opacity duration-150" 
                    fill="none" 
                    stroke="currentColor" 
                    strokeWidth={3} 
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            </div>

            {/* ✅ COMPACT: Title with smaller font and reduced line height */}
            <h4 className={`font-medium text-sm text-zinc-100 line-clamp-2 leading-tight transition-all duration-300 ease-in-out truncate ${
              isCompleted ? 'line-through opacity-70' : ''
            } ${isHovered ? 'pl-5 transform translate-x-0' : 'pl-0 transform translate-x-0'}`}>
              {task.title}
            </h4>
          </div>
        </div>

        {/* ✅ COMPACT: Reduced file block size */}
        {hasAttachments && task.attachments && (
          <div className="mb-2">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400 py-1 px-2 bg-zinc-700/30 rounded">
              <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
              <span className="font-medium text-zinc-300 truncate text-xs">
                {task.attachments[0]?.name || 'Attachment'}
              </span>
              {task.attachments.length > 1 && (
                <span className="text-zinc-500 whitespace-nowrap text-xs">
                  +{task.attachments.length - 1}
                </span>
              )}
            </div>
          </div>
        )}

        {/* ✅ COMPACT: Bottom row with minimal spacing */}
        <div className="flex items-center justify-between">
          {/* Tags on left */}
          <div className="flex items-center gap-1 flex-1 min-w-0">
            {visibleBottomTags.map((tag, index) => (
              <span
                key={`bottom-${tag.type}-${index}`}
                className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium border ${tag.color} flex-shrink-0`}
              >
                {tag.label}
              </span>
            ))}
            
            {remainingBottomCount > 0 && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-zinc-600/30 text-zinc-400 border border-zinc-600/30 flex-shrink-0">
                +{remainingBottomCount}
              </span>
            )}
          </div>

          {/* ✅ UPDATED: Use GlobalUserAvatar for assigned members */}
          {hasAssignedUsers && task.assignedTo && (
            <div className="flex items-center gap-0.5 ml-1">
              <div className="flex -space-x-1">
                {task.assignedTo.slice(0, 3).map((userId, index) => (
                  <GlobalUserAvatar
                    key={userId}
                    userId={userId}
                    size="sm"
                    showTooltip={true}
                    showOnlineStatus={true}
                    className="ring-1 ring-zinc-800 relative w-5 h-5"
                  />
                ))}
                {task.assignedTo.length > 3 && (
                  <div className="w-5 h-5 bg-zinc-700 rounded-full flex items-center justify-center text-xs text-zinc-300 font-medium ring-1 ring-zinc-800">
                    +{task.assignedTo.length - 3}
                  </div>
                )}
              </div>

              {/* ✅ COMPLETION PROGRESS for Admins/TLs with multi-user tasks */}
              {(isAdmin || isTeamLead) && task.assignedTo.length > 1 && task.completions && (
                <div
                  className="ml-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-zinc-700/50 text-zinc-400 border border-zinc-600/30"
                  title={`${task.completions.length} of ${task.assignedTo.length} users completed`}
                >
                  {task.completions.length}/{task.assignedTo.length}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Edit Menu */}
      {showEditMenu && (
        <div className="absolute top-8 right-1 bg-zinc-800/95 backdrop-blur-sm border border-zinc-700/50 rounded-lg shadow-xl z-50 min-w-[120px] overflow-hidden">
          <div className="py-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                const newUrl = `/boards?boardId=${boardId}&taskId=${task.id}`;
                router.push(newUrl, { scroll: false });
                setShowEditMenu(false);
              }}
              className="w-full text-left px-3 py-2 text-sm text-zinc-300 hover:text-zinc-100 hover:bg-zinc-700/50 transition-colors flex items-center gap-2"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Edit
            </button>
            <button
              onClick={handleMarkAsDone}
              className="w-full text-left px-3 py-2 text-sm text-zinc-300 hover:text-zinc-100 hover:bg-zinc-700/50 transition-colors flex items-center gap-2"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              {isCompleted ? 'Undo' : 'Done'}
            </button>
          </div>
        </div>
      )}

      {/* Click outside to close menu */}
      {showEditMenu && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setShowEditMenu(false)}
        />
      )}
    </div>
  );
}
