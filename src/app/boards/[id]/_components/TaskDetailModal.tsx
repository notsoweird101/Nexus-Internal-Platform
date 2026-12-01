'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { deleteField } from 'firebase/firestore';
import { X, Save, Trash2, Edit3, ChevronDown, Plus, Check, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { BoardTask } from '../../_types/board.types';
import { GlobalUserAvatar } from '@/app/components/GlobalUserAvatar';
import { useSingleBoard } from '../../_hooks/useSingleBoard';
import { useCurrentUserId, useIsAdmin, useTaskPermissions } from '@/app/hooks/usePermissions';
import { useUserDataStore } from '@/app/stores/user-data-store';
import { TaskCommentSection } from './TaskCommentSection';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth } from 'date-fns';
import { toDate } from '../../_utils/timestampUtils';
import { useRouter } from 'next/navigation';

// ✅ FIXED: Changed task prop to accept null explicitly
interface TaskDetailModalProps {
  task: BoardTask | null; // ✅ Changed from optional to nullable
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
  isLoading?: boolean;
}

function CustomDatePicker({ value, onChange, onClose }: { value: string; onChange: (date: string) => void; onClose: () => void; }) {
  const [currentMonth, setCurrentMonth] = useState(value ? new Date(value) : new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(value ? new Date(value) : null);
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const handleDateSelect = (date: Date) => {
    setSelectedDate(date);
    onChange(format(date, 'yyyy-MM-dd'));
    onClose();
  };

  const handleClear = () => {
    setSelectedDate(null);
    onChange('');
    onClose();
  };

  return (
    <div className="absolute top-full left-0 mt-1 bg-zinc-800 border border-zinc-600 rounded-xl shadow-xl z-50 p-4 w-80">
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-1 hover:bg-zinc-700 rounded">
          <ChevronLeft className="w-4 h-4 text-zinc-400" />
        </button>
        <h3 className="text-zinc-200 font-medium">{format(currentMonth, 'MMMM yyyy')}</h3>
        <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-1 hover:bg-zinc-700 rounded">
          <ChevronRight className="w-4 h-4 text-zinc-400" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 mb-4">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => 
          <div key={day} className="text-center text-xs text-zinc-500 p-2">{day}</div>
        )}
        {days.map(day => (
          <button 
            key={day.toISOString()} 
            onClick={() => handleDateSelect(day)} 
            className={`p-2 text-sm rounded-lg transition-colors ${
              selectedDate && isSameDay(day, selectedDate) 
                ? 'bg-blue-600 text-white' 
                : isSameMonth(day, currentMonth) 
                ? 'text-zinc-300 hover:bg-zinc-700' 
                : 'text-zinc-600'
            }`}
          >
            {format(day, 'd')}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={handleClear} className="flex-1 py-2 px-3 bg-zinc-700 text-zinc-300 rounded-lg hover:bg-zinc-600 text-sm">Clear</button>
        <button onClick={onClose} className="flex-1 py-2 px-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">Close</button>
      </div>
    </div>
  );
}

function SearchableMultiSelect({ options, selected, onChange, placeholder, renderOption, renderSelected }: {
  options: any[];
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder: string;
  renderOption: (option: any) => React.ReactNode;
  renderSelected: (id: string) => React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filteredOptions = options.filter(option => 
    option.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    option.type?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleOption = (optionId: string) => {
    if (selected.includes(optionId)) {
      onChange(selected.filter(id => id !== optionId));
    } else {
      onChange([...selected, optionId]);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button onClick={() => setIsOpen(!isOpen)} className="w-full p-2 bg-zinc-800/50 border border-zinc-600 rounded-lg text-left text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50 flex items-center justify-between min-h-[40px]">
        <div className="flex-1 min-w-0">
          {selected.length === 0 ? (
            <span className="text-zinc-500 text-sm">{placeholder}</span>
          ) : (
            <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
              {selected.slice(0, 3).map(id => renderSelected(id))}
              {selected.length > 3 && <span className="text-xs bg-zinc-700 text-zinc-300 px-2 py-1 rounded">+{selected.length - 3} more</span>}
            </div>
          )}
        </div>
        <ChevronDown className="w-4 h-4 text-zinc-400 flex-shrink-0" />
      </button>
      
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-800 border border-zinc-600 rounded-lg shadow-xl z-50 max-h-64 overflow-hidden">
          <div className="p-2 border-b border-zinc-700">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-400" />
              <input 
                type="text" 
                value={searchQuery} 
                onChange={(e) => setSearchQuery(e.target.value)} 
                placeholder="Search..." 
                className="w-full pl-9 pr-3 py-2 bg-zinc-700 border border-zinc-600 rounded text-sm text-zinc-100 focus:outline-none focus:ring-1 focus:ring-blue-500" 
              />
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto">
            {filteredOptions.map(option => (
              <div key={option.id} onClick={() => toggleOption(option.id)} className="flex items-center gap-3 p-2 hover:bg-zinc-700 cursor-pointer">
                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                  selected.includes(option.id) ? 'bg-blue-600 border-blue-600' : 'border-zinc-500'
                }`}>
                  {selected.includes(option.id) && <Check className="w-3 h-3 text-white" />}
                </div>
                {renderOption(option)}
              </div>
            ))}
            {filteredOptions.length === 0 && <div className="p-3 text-center text-zinc-500 text-sm">No options found</div>}
          </div>
        </div>
      )}
    </div>
  );
}

// ✅ SKELETON CONTENT COMPONENT
function TaskDetailSkeletonContent({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center p-2 sm:p-4 z-[999999]">
      <div className="bg-zinc-900/30 backdrop-blur-lg border border-zinc-700/50 rounded-xl w-full max-w-5xl max-h-[60vh] overflow-hidden flex flex-col lg:flex-row shadow-2xl">
        
        {/* Main Content Skeleton */}
        <div className="flex-1 flex flex-col min-h-0 max-h-[75vh]">
          {/* Header Skeleton */}
          <div className="p-3 sm:p-4 border-b border-zinc-800/50 bg-zinc-900/80 flex-shrink-0">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="h-6 sm:h-7 bg-zinc-700/50 rounded animate-pulse mb-2"></div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <div className="w-8 h-8 bg-zinc-700/50 rounded animate-pulse"></div>
                <div className="w-8 h-8 bg-zinc-700/50 rounded animate-pulse"></div>
                <div className="w-8 h-8 bg-zinc-700/50 rounded animate-pulse"></div>
                {/* Close button - functional even in skeleton */}
                <button onClick={onClose} className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <div className="h-6 w-16 bg-zinc-700/50 rounded animate-pulse"></div>
              <div className="h-6 w-20 bg-zinc-700/50 rounded animate-pulse"></div>
            </div>
          </div>

          {/* Content Skeleton */}
          <div className="flex-1 overflow-y-auto max-h-[50vh]">
            <div className="p-3 sm:p-4 space-y-4">
              
              {/* Date and Priority Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="h-4 w-16 bg-zinc-700/50 rounded animate-pulse mb-1"></div>
                  <div className="h-10 bg-zinc-700/50 rounded animate-pulse"></div>
                </div>
                <div className="space-y-1">
                  <div className="h-4 w-24 bg-zinc-700/50 rounded animate-pulse mb-1"></div>
                  <div className="flex gap-2">
                    <div className="h-10 flex-1 bg-zinc-700/50 rounded animate-pulse"></div>
                    <div className="h-10 flex-1 bg-zinc-700/50 rounded animate-pulse"></div>
                  </div>
                </div>
              </div>

              {/* Assigned Members */}
              <div className="space-y-2">
                <div className="h-4 w-32 bg-zinc-700/50 rounded animate-pulse"></div>
                <div className="flex gap-2">
                  <div className="w-8 h-8 bg-zinc-700/50 rounded-full animate-pulse"></div>
                  <div className="w-8 h-8 bg-zinc-700/50 rounded-full animate-pulse"></div>
                  <div className="w-8 h-8 bg-zinc-700/50 rounded-full animate-pulse"></div>
                </div>
              </div>

              {/* Tags */}
              <div className="space-y-2">
                <div className="h-4 w-12 bg-zinc-700/50 rounded animate-pulse"></div>
                <div className="flex gap-2">
                  <div className="h-6 w-16 bg-zinc-700/50 rounded animate-pulse"></div>
                  <div className="h-6 w-20 bg-zinc-700/50 rounded animate-pulse"></div>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <div className="h-4 w-20 bg-zinc-700/50 rounded animate-pulse"></div>
                <div className="space-y-2">
                  <div className="h-4 bg-zinc-700/50 rounded animate-pulse"></div>
                  <div className="h-4 bg-zinc-700/50 rounded animate-pulse w-3/4"></div>
                  <div className="h-4 bg-zinc-700/50 rounded animate-pulse w-1/2"></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Comments Section Skeleton */}
        <div className="w-full lg:w-80 xl:w-96 border-t lg:border-t-0 lg:border-l border-zinc-700/50 bg-zinc-900/50 flex flex-col max-h-[75vh]">
          <div className="p-3 border-b border-zinc-700/50 flex-shrink-0">
            <div className="h-5 w-24 bg-zinc-700/50 rounded animate-pulse"></div>
          </div>
          <div className="flex-1 p-3 space-y-3">
            {/* Comment Skeletons */}
            {[1, 2, 3].map(i => (
              <div key={i} className="flex space-x-2">
                <div className="w-6 h-6 bg-zinc-700/50 rounded-full animate-pulse flex-shrink-0"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-20 bg-zinc-700/50 rounded animate-pulse"></div>
                  <div className="h-4 bg-zinc-700/50 rounded animate-pulse"></div>
                  <div className="h-4 bg-zinc-700/50 rounded animate-pulse w-2/3"></div>
                </div>
              </div>
            ))}
          </div>
          {/* Comment Input Skeleton */}
          <div className="p-3 border-t border-zinc-700/50">
            <div className="h-10 bg-zinc-700/50 rounded animate-pulse"></div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ✅ FIXED: Updated to handle null task prop
function TaskDetailModalContent({ task, onClose, boardId }: { task: BoardTask | null; onClose: () => void; boardId: string; }) {
  const { updateTask, deleteTask, board } = useSingleBoard(boardId);
  const router = useRouter();
  
  const userId = useCurrentUserId();
  const canManageTask = useTaskPermissions();
  const isAdmin = useIsAdmin();
  
  const getUser = useUserDataStore(state => state.getUser);
  
  // ✅ Debug logging to track modal instances
  useEffect(() => {
    console.log('🔍 TaskDetailModal mounted for task:', task?.id || 'no task');
    return () => {
      console.log('🔍 TaskDetailModal unmounted for task:', task?.id || 'no task');
    };
  }, [task?.id]);
  
  // ✅ FIXED: Handle null task properly
  const safeTask = {
    title: task?.title || '',
    description: task?.description || '',
    priority: task?.priority || 'medium',
    status: task?.status || 'todo',
    tags: task?.tags || [],
    assignedTo: task?.assignedTo || [],
    dueDate: task?.dueDate || null,
    id: task?.id || '',
  };
  
  const [isEditing, setIsEditing] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editedTitle, setEditedTitle] = useState(safeTask.title);
  const [editedDescription, setEditedDescription] = useState(safeTask.description);
  const [editedDueDate, setEditedDueDate] = useState(() => {
    if (!safeTask.dueDate) return '';
    try {
      const dateObj = toDate(safeTask.dueDate);
      return format(dateObj, 'yyyy-MM-dd');
    } catch (error) {
      return '';
    }
  });
  const [editedPriority, setEditedPriority] = useState(safeTask.priority);
  const [editedStatus, setEditedStatus] = useState(safeTask.status);
  const [editedTags, setEditedTags] = useState(safeTask.tags);
  const [editedAssignedTo, setEditedAssignedTo] = useState(safeTask.assignedTo);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const permissions = {
    canEditTasks: canManageTask.canUpdate || isAdmin,
    canDeleteTasks: canManageTask.canDelete || isAdmin,
  };

  const handleClose = () => {
    console.log('🎯 Modal close button clicked');
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget && !hasChanges) {
      console.log('🎯 Modal backdrop clicked');
      handleClose();
    }
  };

  useEffect(() => {
    if (task) {
      setEditedTitle(task.title || '');
      setEditedDescription(task.description || '');
      setEditedPriority(task.priority || 'medium');
      setEditedStatus(task.status || 'todo');
      setEditedTags(task.tags || []);
      setEditedAssignedTo(task.assignedTo || []);
      
      if (task.dueDate) {
        try {
          const dateObj = toDate(task.dueDate);
          setEditedDueDate(format(dateObj, 'yyyy-MM-dd'));
        } catch (error) {
          setEditedDueDate('');
        }
      } else {
        setEditedDueDate('');
      }
    }
  }, [task]);

  useEffect(() => {
    if (isEditing) {
      setEditingUserId(userId);
    } else {
      setEditingUserId(null);
    }
  }, [isEditing, userId]);

  useEffect(() => {
    if (!task) return;
    
    const originalDueDate = task.dueDate ? (() => {
      try {
        return format(toDate(task.dueDate), 'yyyy-MM-dd');
      } catch {
        return '';
      }
    })() : '';
    
    const hasFormChanges = 
      editedTitle !== (task.title || '') ||
      editedDescription !== (task.description || '') ||
      editedDueDate !== originalDueDate ||
      editedPriority !== (task.priority || 'medium') ||
      editedStatus !== (task.status || 'todo') ||
      JSON.stringify(editedTags) !== JSON.stringify(task.tags || []) ||
      JSON.stringify(editedAssignedTo) !== JSON.stringify(task.assignedTo || []);

    setHasChanges(hasFormChanges);
  }, [editedTitle, editedDescription, editedDueDate, editedPriority, editedStatus, editedTags, editedAssignedTo, task]);

  const handleSave = async () => {
    if (!task?.id) return;
    
    try {
      const updates: Partial<BoardTask> = {
        title: editedTitle.trim(),
        description: editedDescription.trim(),
        priority: editedPriority,
        status: editedStatus,
        tags: editedTags,
        assignedTo: editedAssignedTo,
        updatedAt: new Date()
      };

      if (editedDueDate) {
        updates.dueDate = new Date(editedDueDate);
      } else if (task.dueDate) {
        updates.dueDate = deleteField() as any;
      }

      await updateTask(task.id, updates);
      setIsEditing(false);
      setEditingUserId(null);
      setHasChanges(false);
    } catch (error) {
      console.error('Failed to update task:', error);
    }
  };

  const handleCancel = () => {
    if (!task) return;
    
    setEditedTitle(task.title || '');
    setEditedDescription(task.description || '');
    
    if (task.dueDate) {
      try {
        setEditedDueDate(format(toDate(task.dueDate), 'yyyy-MM-dd'));
      } catch {
        setEditedDueDate('');
      }
    } else {
      setEditedDueDate('');
    }
    
    setEditedPriority(task.priority || 'medium');
    setEditedStatus(task.status || 'todo');
    setEditedTags(task.tags || []);
    setEditedAssignedTo(task.assignedTo || []);
    setIsEditing(false);
    setEditingUserId(null);
    setHasChanges(false);
  };

  const handleDelete = async () => {
    if (!task?.id || !task?.title) return;
    
    if (!window.confirm(`Are you sure you want to delete "${task.title}"?`)) return;

    setIsDeleting(true);
    try {
      await deleteTask(task.id);
      handleClose();
    } catch (error) {
      console.error('Failed to delete task:', error);
      setIsDeleting(false);
    }
  };

  const handleAddTag = () => {
    if (newTag.trim() && !editedTags.includes(newTag.trim())) {
      setEditedTags([...editedTags, newTag.trim()]);
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setEditedTags(editedTags.filter(tag => tag !== tagToRemove));
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-400 bg-red-500/10 border-red-500/30';
      case 'medium': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
      case 'low': return 'text-green-400 bg-green-500/10 border-green-500/30';
      default: return 'text-zinc-400 bg-zinc-500/10 border-zinc-500/30';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'done': return 'text-green-400 bg-green-500/10 border-green-500/30';
      case 'in-progress': return 'text-blue-400 bg-blue-500/10 border-blue-500/30';
      case 'review': return 'text-purple-400 bg-purple-500/10 border-purple-500/30';
      default: return 'text-zinc-400 bg-zinc-500/10 border-zinc-500/30';
    }
  };

  const availableMembers = (board?.members || []).map(memberId => {
    const user = getUser(memberId);
    return {
      id: memberId,
      name: user?.name || `Member ${memberId.slice(0, 8)}...`,
      type: user?.type || 'USER'
    };
  });

  const showSaveButton = hasChanges && editingUserId === userId;

  return (
    <div role="dialog" aria-modal="true" aria-label="Task details" className="fixed inset-0 bg-black/30 flex items-center justify-center p-2 sm:p-4 z-[999999]" onClick={handleBackdropClick}>
      <div className="bg-zinc-900/30 backdrop-blur-lg border border-zinc-700/50 rounded-xl w-full max-w-5xl max-h-[60vh] overflow-hidden flex flex-col lg:flex-row shadow-2xl" onClick={(e) => e.stopPropagation()}>
        
        <div className="flex-1 flex flex-col min-h-0 max-h-[75vh]">
          <div className="p-3 sm:p-4 border-b border-zinc-800/50 bg-zinc-900/80 flex-shrink-0">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                {isEditing ? (
                  <input 
                    type="text" 
                    value={editedTitle} 
                    onChange={(e) => setEditedTitle(e.target.value)} 
                    className="w-full text-lg font-semibold bg-zinc-800/50 border border-zinc-600 rounded-lg px-3 py-2 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50" 
                    placeholder="Task title..." 
                  />
                ) : (
                  <h1 className="text-lg sm:text-xl font-semibold text-zinc-100 break-words leading-tight">{safeTask.title || 'Untitled Task'}</h1>
                )}
              </div>

              <div className="flex items-center gap-1 flex-shrink-0">
                {showSaveButton && (
                  <button onClick={handleSave} className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm">
                    <Save className="w-3 h-3" />Save
                  </button>
                )}
                {isEditing && (
                  <button onClick={handleCancel} className="px-3 py-1.5 bg-zinc-600 hover:bg-zinc-700 text-white rounded-lg transition-colors text-sm">Cancel</button>
                )}
                {permissions.canEditTasks && !isEditing && (
                  <button aria-label="Edit task" onClick={() => setIsEditing(true)} className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors">
                    <Edit3 className="w-4 h-4" />
                  </button>
                )}
                {permissions.canDeleteTasks && (
                  <button aria-label="Delete task" onClick={handleDelete} disabled={isDeleting} className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button aria-label="Close task" onClick={handleClose} className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span className={`px-2 py-1 rounded-lg border text-xs font-medium ${getPriorityColor(safeTask.priority)}`}>{safeTask.priority.toUpperCase()}</span>
              <span className={`px-2 py-1 rounded-lg border text-xs font-medium ${getStatusColor(safeTask.status)}`}>{safeTask.status.toUpperCase().replace('-', ' ')}</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[50vh]">
            <div className="p-3 sm:p-4 space-y-4">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-400">Due Date</label>
                  {isEditing ? (
                    <div className="relative">
                      <button onClick={() => setShowDatePicker(!showDatePicker)} className="w-full p-2 bg-zinc-800/50 border border-zinc-600 rounded-lg text-left text-zinc-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50">
                        {editedDueDate ? format(new Date(editedDueDate), 'MMM dd, yyyy') : 'Select date'}
                      </button>
                      {showDatePicker && (
                        <CustomDatePicker value={editedDueDate} onChange={setEditedDueDate} onClose={() => setShowDatePicker(false)} />
                      )}
                    </div>
                  ) : (
                    <div className="p-2 bg-zinc-800/30 rounded-lg text-zinc-300 text-sm">
                      {safeTask.dueDate ? (() => {
                        try {
                          return format(toDate(safeTask.dueDate), 'MMM dd, yyyy');
                        } catch {
                          return 'Invalid date';
                        }
                      })() : 'No due date'}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-400">Priority & Status</label>
                  {isEditing ? (
                    <div className="flex gap-2">
                      <select value={editedPriority} onChange={(e) => setEditedPriority(e.target.value as any)} className="flex-1 p-2 bg-zinc-800/50 border border-zinc-600 rounded-lg text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50">
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                      <select value={editedStatus} onChange={(e) => setEditedStatus(e.target.value as any)} className="flex-1 p-2 bg-zinc-800/50 border border-zinc-600 rounded-lg text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50">
                        <option value="todo">To Do</option>
                        <option value="in-progress">In Progress</option>
                        <option value="review">Review</option>
                        <option value="done">Done</option>
                      </select>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <span className={`px-2 py-1 rounded text-xs ${getPriorityColor(safeTask.priority)}`}>{safeTask.priority}</span>
                      <span className={`px-2 py-1 rounded text-xs ${getStatusColor(safeTask.status)}`}>{safeTask.status}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-zinc-400">Assigned Members ({editedAssignedTo.length})</label>
                {isEditing ? (
                  <SearchableMultiSelect
                    options={availableMembers}
                    selected={editedAssignedTo}
                    onChange={setEditedAssignedTo}
                    placeholder="Select members..."
                    renderOption={(member) => (
                      <>
                        <GlobalUserAvatar 
                          userId={member.id} 
                          size="sm" 
                          showTooltip={false}
                          showOnlineStatus={true}
                        />
                        <div>
                          <div className="text-zinc-200 text-sm">{member.name}</div>
                          <div className="text-zinc-500 text-xs">{member.type}</div>
                        </div>
                      </>
                    )}
                    renderSelected={(memberId) => {
                      const user = getUser(memberId);
                      return (
                        <div key={memberId} className="flex items-center gap-1 bg-zinc-700 px-2 py-1 rounded text-xs">
                          <GlobalUserAvatar 
                            userId={memberId} 
                            size="xs"
                            showTooltip={false}
                            showOnlineStatus={false}
                          />
                          <span className="text-zinc-300 truncate max-w-20">{user?.name || 'Member'}</span>
                        </div>
                      );
                    }}
                  />
                ) : (
                  <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                    {safeTask.assignedTo && safeTask.assignedTo.length > 0 ? (
                      safeTask.assignedTo.map(userId => {
                        const user = getUser(userId);
                        return (
                          <div key={userId} className="flex items-center gap-1 bg-zinc-800/50 px-2 py-1 rounded text-xs">
                            <GlobalUserAvatar 
                              userId={userId} 
                              size="xs"
                              showTooltip={true}
                              showOnlineStatus={true}
                            />
                            <span className="text-zinc-300 truncate max-w-20">{user?.name || 'Member'}</span>
                          </div>
                        );
                      })
                    ) : (
                      <span className="text-zinc-500 text-sm">No members assigned</span>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-zinc-400">Tags</label>
                <div className="max-h-20 overflow-y-auto">
                  <div className="flex flex-wrap gap-1">
                    {editedTags.map((tag, index) => (
                      <span key={index} className="inline-flex items-center gap-1 px-2 py-1 bg-blue-600/20 text-blue-400 text-xs rounded border border-blue-500/30">
                        {tag}
                        {isEditing && (
                          <button onClick={() => handleRemoveTag(tag)} className="text-blue-400 hover:text-blue-300">
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))}
                    
                    {isEditing && (
                      <div className="flex items-center gap-1">
                        <input 
                          type="text" 
                          value={newTag} 
                          onChange={(e) => setNewTag(e.target.value)} 
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddTag();
                            }
                          }} 
                          className="w-20 px-2 py-1 bg-zinc-800 border border-zinc-600 rounded text-xs text-zinc-100 focus:outline-none focus:ring-1 focus:ring-blue-500" 
                          placeholder="Add tag..." 
                        />
                        <button onClick={handleAddTag} className="p-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-zinc-400">Description</label>
                {isEditing ? (
                  <textarea 
                    value={editedDescription} 
                    onChange={(e) => setEditedDescription(e.target.value)} 
                    rows={3} 
                    className="w-full p-2 bg-zinc-800/50 border border-zinc-600 rounded-lg text-zinc-100 text-sm placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 resize-none" 
                    placeholder="Add a description..." 
                  />
                ) : (
                  <div className="p-2 bg-zinc-800/30 rounded-lg max-h-24 overflow-y-auto">
                    {safeTask.description ? (
                      <p className="text-zinc-300 text-sm whitespace-pre-wrap leading-relaxed">{safeTask.description}</p>
                    ) : (
                      <p className="text-zinc-500 italic text-sm">No description</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="w-full lg:w-80 xl:w-96 border-t lg:border-t-0 lg:border-l border-zinc-700/50 bg-zinc-900/50 flex flex-col max-h-[75vh]">
          <TaskCommentSection boardId={boardId} taskId={safeTask.id} className="h-full max-h-[75vh]" />
        </div>
      </div>
    </div>
  );
}

// ✅ MAIN EXPORT WITH SKELETON SUPPORT AND FIXED PROP TYPES
export function TaskDetailModal({ task, isOpen, onClose, boardId, isLoading = false }: TaskDetailModalProps) {
  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <>
      {isOpen && (
        <>
          {/* Show skeleton if loading or no task data */}
          {(isLoading || !task) ? (
            <TaskDetailSkeletonContent onClose={onClose} />
          ) : (
            <TaskDetailModalContent task={task} onClose={onClose} boardId={boardId} />
          )}
        </>
      )}
    </>,
    document.body
  );
}
