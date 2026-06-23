'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useSingleBoard } from '../../_hooks/useSingleBoard';
import { useQueryClient } from '@tanstack/react-query';
import { GlobalUserAvatar } from '@/app/components/GlobalUserAvatar';
import { useUserDataStore } from '@/app/stores/user-data-store';
import { enhancedBoardService } from '../../_services/boardService';
import { CreateTaskData, TaskAttachment } from '../../_types/board.types';
import { useLenisContainer } from "@/app/hooks/useLenis";
import { 
  useIsAdmin, 
  useCurrentUserType,
  useTaskPermissions,

} from '@/app/hooks/usePermissions';
import { useAuth } from '@/app/context/AuthContext';

interface CreateTaskProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
}

interface FileUpload {
  file: File;
  id: string;
  name: string;
  size: string;
  uploading: boolean;
  progress: number;
  url?: string;
  error?: string;
}

// Custom hook for debounced value
const useDebounce = (value: string, delay: number) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

// ✅ FIXED: Use RBAC permissions directly - no fallback logic needed!
const useTaskCreationPermissions = () => {
  const canCreateTask = useTaskPermissions().canCreate;
  const canAssignTasks = useTaskPermissions().canAssign;

  const isAdmin = useIsAdmin();
  const currentUserType = useCurrentUserType();

  return {
    canCreateTask,      // ✅ Trust RBAC completely
    canAssignTasks,
    isAdmin,
    currentUserType
  };
};

// Skeleton Components (keeping all existing...)
const InputSkeleton = () => (
  <div className="animate-pulse">
    <div className="h-3 bg-zinc-700 rounded w-20 mb-2"></div>
    <div className="h-8 bg-zinc-800 rounded-lg border border-zinc-700"></div>
  </div>
);

const TextAreaSkeleton = () => (
  <div className="animate-pulse">
    <div className="h-3 bg-zinc-700 rounded w-24 mb-2"></div>
    <div className="h-20 bg-zinc-800 rounded-lg border border-zinc-700"></div>
  </div>
);

const ThreeColumnSkeleton = () => (
  <div className="animate-pulse grid grid-cols-3 gap-4">
    <div>
      <div className="h-3 bg-zinc-700 rounded w-12 mb-2"></div>
      <div className="h-8 bg-zinc-800 rounded-lg border border-zinc-700"></div>
    </div>
    <div>
      <div className="h-3 bg-zinc-700 rounded w-16 mb-2"></div>
      <div className="h-8 bg-zinc-800 rounded-lg border border-zinc-700"></div>
    </div>
    <div>
      <div className="h-3 bg-zinc-700 rounded w-20 mb-2"></div>
      <div className="h-8 bg-zinc-800 rounded-lg border border-zinc-700"></div>
    </div>
  </div>
);

const TagsSkeleton = () => (
  <div className="animate-pulse">
    <div className="h-3 bg-zinc-700 rounded w-16 mb-2"></div>
    <div className="flex gap-2 mb-2">
      <div className="h-6 bg-zinc-700 rounded-full w-16"></div>
      <div className="h-6 bg-zinc-700 rounded-full w-20"></div>
    </div>
    <div className="flex gap-2">
      <div className="flex-1 h-8 bg-zinc-800 rounded-lg border border-zinc-700"></div>
      <div className="h-8 w-16 bg-zinc-800 rounded-lg border border-zinc-700"></div>
    </div>
  </div>
);

const LinksSkeleton = () => (
  <div className="animate-pulse">
    <div className="h-3 bg-zinc-700 rounded w-16 mb-2"></div>
    <div className="h-8 bg-zinc-800 rounded-lg border border-zinc-700"></div>
  </div>
);

const FilesSkeleton = () => (
  <div className="animate-pulse">
    <div className="h-3 bg-zinc-700 rounded w-24 mb-2"></div>
    <div className="h-24 bg-zinc-800 rounded-lg border-2 border-dashed border-zinc-700"></div>
  </div>
);

const MemberSkeleton = () => (
  <div className="animate-pulse flex items-center p-3 rounded-lg bg-zinc-800/50 border border-zinc-700/50">
    <div className="w-4 h-4 bg-zinc-700 rounded mr-2"></div>
    <div className="w-6 h-6 bg-zinc-700 rounded-full mr-2"></div>
    <div className="flex-1">
      <div className="h-3 bg-zinc-700 rounded w-20 mb-1"></div>
      <div className="h-2 bg-zinc-700 rounded w-24"></div>
    </div>
  </div>
);

// Searchable Select Component (keeping existing...)
const SearchableSelect = ({ 
  options, 
  value, 
  onChange, 
  placeholder, 
  disabled 
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  disabled: boolean;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filteredOptions = options.filter(option =>
    option.label.toLowerCase().includes(search.toLowerCase())
  );

  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div className="relative">
      <motion.button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className="w-full h-8 px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 text-left focus:outline-none focus:border-zinc-500/50 focus:ring-1 focus:ring-zinc-500/20 transition-all duration-200 backdrop-blur-sm text-sm flex items-center justify-between"
        disabled={disabled}
        whileTap={{ scale: 0.99 }}
      >
        <span className={selectedOption ? 'text-zinc-100' : 'text-zinc-400'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <motion.svg 
          className="w-4 h-4 text-zinc-400" 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </motion.svg>
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="absolute top-full left-0 right-0 mt-1 bg-zinc-800 border border-zinc-700 rounded-lg shadow-xl z-50 max-h-48 overflow-hidden"
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
          >
            <div className="p-2 border-b border-zinc-700">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full px-2 py-1 bg-zinc-700 border border-zinc-600 rounded text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-500 text-sm"
                autoFocus
              />
            </div>
            <div className="max-h-32 overflow-y-auto scrollbar-hidden">
              {filteredOptions.map((option) => (
                <motion.button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                    setSearch('');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-zinc-700 text-zinc-100 transition-colors text-sm"
                  whileHover={{ backgroundColor: 'rgba(63, 63, 70, 0.5)' }}
                >
                  {option.label}
                </motion.button>
              ))}
              {filteredOptions.length === 0 && (
                <div className="px-3 py-2 text-zinc-400 text-sm">No options found</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {isOpen && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};

// Animation variants (keeping existing...)
const modalVariants = {
  hidden: { opacity: 0, scale: 0.96, y: 10 },
  visible: { 
    opacity: 1, scale: 1, y: 0,
    transition: { type: "spring", duration: 0.4, bounce: 0.1, stiffness: 300, damping: 30 }
  },
  exit: { opacity: 0, scale: 0.96, y: 10, transition: { duration: 0.2, ease: "easeInOut" } }
};

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2, ease: "easeOut" } },
  exit: { opacity: 0, transition: { duration: 0.15, ease: "easeIn" } }
};

const sidebarVariants = {
  hidden: { x: 280, opacity: 0 },
  visible: { 
    x: 0, opacity: 1,
    transition: { type: "spring", duration: 0.4, bounce: 0.1, stiffness: 300, damping: 30, delay: 0.05 }
  }
};

const formVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { 
    opacity: 1, y: 0,
    transition: { duration: 0.3, staggerChildren: 0.05, ease: "easeOut" }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: "easeOut" } }
};

function CreateTaskContent({ onClose, isOpen, boardId }: { onClose: () => void; isOpen: boolean; boardId: string }) {
  const { 
    board,
    lists, 
    selectedListId, 
    setSelectedListId,
    setCreateTaskModalOpen,
    mutations: { createTask: createTaskMutation }
  } = useSingleBoard(boardId);
  
  // ✅ FIXED: Use clean RBAC permissions without fallback
  const permissions = useTaskCreationPermissions();
  const { userData } = useAuth();
  
  const userProfiles = useUserDataStore(state => state.userProfiles);
  const loading = useUserDataStore(state => state.loading);
  const queryClient = useQueryClient();

  // Form state (keeping all existing...)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedMembers, setAssignedMembers] = useState<string[]>([]);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [dueDate, setDueDate] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [linksInput, setLinksInput] = useState('');
  const [files, setFiles] = useState<FileUpload[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const formScrollRef = useRef<HTMLDivElement>(null);
  useLenisContainer(formScrollRef.current);

  const [memberSearch, setMemberSearch] = useState('');
  const debouncedMemberSearch = useDebounce(memberSearch, 300);
  const [estimatedDays, setEstimatedDays] = useState<number | undefined>(undefined);

  // Get available members
  const availableMembers = useMemo(() => {
    if (!board || !userProfiles || Object.keys(userProfiles).length === 0) return [];
    
    return board.members
      .map((memberId: string) => ({ userId: memberId, ...userProfiles[memberId] }))
      .filter((member: any) => member.name && member.status === 'Joined')
      .sort((a: any, b: any) => (a.name || '').localeCompare(b.name || ''));
  }, [board, userProfiles]);

  // Filtered members
  const filteredMembers = useMemo(() => {
    if (!debouncedMemberSearch.trim()) return availableMembers;
    const lowerSearch = debouncedMemberSearch.toLowerCase();
    return availableMembers.filter((member: any) =>
      (member.name && member.name.toLowerCase().includes(lowerSearch)) ||
      (member.email && member.email.toLowerCase().includes(lowerSearch))
    );
  }, [availableMembers, debouncedMemberSearch]);

  useEffect(() => {
    if (isOpen) {
      setIsLoading(true);
      const timer = setTimeout(() => setIsLoading(false), 600);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const isValidUrl = useCallback((url: string): boolean => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }, []);

  const extractedLinks = useMemo(() => {
    if (!linksInput.trim()) return [];
    return linksInput.split(',').map(link => link.trim()).filter(link => link.length > 0);
  }, [linksInput]);

  const resetForm = useCallback(() => {
    setTitle('');
    setDescription('');
    setAssignedMembers([]);
    setPriority('medium');
    setDueDate('');
    setTags([]);
    setNewTag('');
    setLinksInput('');
    setFiles([]);
    setError(null);
    setMemberSearch('');
    setEstimatedDays(undefined);
  }, []);

  useEffect(() => {
    if (isOpen) resetForm();
  }, [isOpen, resetForm]);

  const validateFile = useCallback((file: File): { valid: boolean; error?: string } => {
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = [
      'image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'text/plain',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ];

    if (file.size > maxSize) {
      return { valid: false, error: 'File size exceeds 10MB limit' };
    }
    if (!allowedTypes.includes(file.type)) {
      return { valid: false, error: 'File type not supported' };
    }
    return { valid: true };
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    const validFiles: FileUpload[] = [];
    const errors: string[] = [];

    selectedFiles.forEach(file => {
      const validation = validateFile(file);
      if (validation.valid) {
        validFiles.push({
          file,
          id: Math.random().toString(36).substr(2, 9),
          name: file.name,
          size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
          uploading: false,
          progress: 0
        });
      } else {
        errors.push(`${file.name}: ${validation.error}`);
      }
    });

    if (errors.length > 0) {
      setError(`File validation errors: ${errors.join(', ')}`);
    }
    setFiles(prev => [...prev, ...validFiles]);
    e.target.value = '';
  }, [validateFile]);

  const removeFile = useCallback((fileId: string) => {
    setFiles(prev => prev.filter(f => f.id !== fileId));
  }, []);

  const toggleMemberAssignment = useCallback((memberId: string) => {
    setAssignedMembers(prev => 
      prev.includes(memberId) 
        ? prev.filter(id => id !== memberId)
        : [...prev, memberId]
    );
  }, []);

  const addTag = useCallback(() => {
    if (newTag.trim() && !tags.includes(newTag.trim())) {
      setTags(prev => [...prev, newTag.trim()]);
      setNewTag('');
    }
  }, [newTag, tags]);

  const removeTag = useCallback((tagToRemove: string) => {
    setTags(prev => prev.filter(tag => tag !== tagToRemove));
  }, []);

  const handleClose = useCallback(() => {
    if (!createTaskMutation.isPending) {
      setCreateTaskModalOpen(false);
      onClose();
    }
  }, [createTaskMutation.isPending, setCreateTaskModalOpen, onClose]);

  // ✅ FIXED: Clean submit handler that trusts RBAC
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();

    
    // ✅ CLEAN: Simple RBAC check - no fallbacks
    if (!permissions.canCreateTask) {
      setError(`Access denied. You cannot create tasks. (Role: ${permissions.currentUserType})`);
      return;
    }
    
    if (!title.trim() || !selectedListId || !board || !userData?.id) {
      setError('Please fill in all required fields');
      return;
    }

    setError(null);
    setIsCreatingTask(true);

    try {
      const validLinks = extractedLinks.filter(link => isValidUrl(link));
      
      // Process due date
      let dueDateObj: Date | undefined = undefined;
      if (dueDate && dueDate.trim()) {
        try {
          const parsedDate = new Date(dueDate.trim());
          if (!isNaN(parsedDate.getTime())) {
            dueDateObj = parsedDate;
          }
        } catch (error) {
          console.warn('Invalid date format:', dueDate);
        }
      }

      // ✅ CLEAN: Process assignments based on RBAC
      const validAssignedMembers = permissions.canAssignTasks ? assignedMembers : [];
      
      // ✅ CLEAN: Process priority based on RBAC  
      const finalPriority = priority || 'medium';

      console.log('📝 Creating task with:', {
        title: title.trim(),
        assignedTo: validAssignedMembers,
        priority: finalPriority,
        hasFiles: files.length > 0,
        hasLinks: validLinks.length > 0
      });

      let taskId: string;

      if (files.length > 0 || validLinks.length > 0) {

        
        if (files.length > 0) {
          setFiles(prev => prev.map(f => ({ ...f, uploading: true, progress: 0 })));
        }
        
        const enhancedTaskData = {
          listId: selectedListId,
          title: title.trim(),
          description: description.trim() || undefined,
          priority: finalPriority,
          position: 0,
          assignedTo: validAssignedMembers,
          tags: tags.length > 0 ? tags : [],
          links: validLinks.length > 0 ? validLinks : [],
          files: files.map(f => f.file) || [],
          dueDate: dueDateObj,
          estimatedDays: estimatedDays && estimatedDays > 0 ? estimatedDays : undefined
        };

        const result = await enhancedBoardService.createTaskWithEnhancedPreviews(
          boardId,
          enhancedTaskData,
          userData.id
        );
        taskId = result.taskId;
        
      } else {
        const taskData: CreateTaskData = {
          listId: selectedListId,
          title: title.trim(),
          description: description.trim() || '',
          priority: finalPriority,
          position: 0,
          assignedTo: validAssignedMembers,
          tags: tags.length > 0 ? tags : [],
          links: [],
          linkPreviews: [],
          attachments: [],
          dueDate: dueDateObj,
          estimatedDays: estimatedDays && estimatedDays > 0 ? estimatedDays : undefined
        };
        
        taskId = await createTaskMutation.mutateAsync({ 
          data: taskData, 
          createdBy: userData.id 
        });
      }

      // Refresh queries
      await Promise.all([
        queryClient.invalidateQueries({ 
          queryKey: ['board', boardId, 'list', selectedListId, 'tasks'],
          exact: true
        }),
        queryClient.invalidateQueries({ 
          queryKey: ['board', boardId, 'lists'],
          exact: true
        })
      ]);

      await queryClient.refetchQueries({ 
        queryKey: ['board', boardId, 'list', selectedListId, 'tasks'],
        exact: true
      });

      console.log('✅ Task created successfully:', taskId);
      handleClose();
      
    } catch (error) {
      console.error('❌ Task creation failed:', error);
      setError(error instanceof Error ? error.message : 'Failed to create task. Please try again.');
      
      if (files.length > 0) {
        setFiles(prev => prev.map(f => ({ ...f, uploading: false, progress: 0 })));
      }
    } finally {
      setIsCreatingTask(false);
    }
  }, [
    permissions,
    title,
    selectedListId,
    board,
    userData,
    extractedLinks,
    isValidUrl,
    description,
    assignedMembers,
    priority,
    tags,
    dueDate,
    estimatedDays,
    files,
    createTaskMutation,
    queryClient,
    boardId,
    handleClose
  ]);

  // ✅ CLEAN: Simple permission check - no fallback logic
  if (!permissions.canCreateTask) {
    return (
      <>
        <style jsx global>{`
          input, textarea, select, button {
            background-color: transparent !important;
            -webkit-appearance: none !important;
            -moz-appearance: none !important;
            appearance: none !important;
          }
        `}</style>
        
        <motion.div 
          className="fixed inset-0 bg-black/40 flex items-center justify-center p-3"
          style={{ zIndex: 2147483647 }}
          variants={overlayVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              handleClose();
            }
          }}
        >
          <motion.div 
            className="bg-zinc-900/70 backdrop-blur-xl border border-zinc-700/50 rounded-xl w-full max-w-md p-6 text-center"
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <div className="text-red-400 text-4xl mb-4">🚫</div>
            <h2 className="text-xl font-semibold text-zinc-100 mb-2">Access Denied</h2>
            <p className="text-zinc-400 mb-4">You don't have permission to create tasks on this board.</p>
            <p className="text-sm text-zinc-500 mb-6">Your role: {permissions.currentUserType}</p>
            <p className="text-xs text-zinc-600 mb-6">
              Only ADMIN, General Agents, and Team Leads can create tasks.
            </p>
            <button
              onClick={handleClose}
              className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg transition-colors"
            >
              Close
            </button>
          </motion.div>
        </motion.div>
      </>
    );
  }

  const isSubmitting = createTaskMutation.isPending || isCreatingTask;

  // List options for searchable dropdown
  const listOptions = lists.map((list: any) => ({
    value: list.id,
    label: list.name
  }));

  // Priority options for searchable dropdown
  const priorityOptions = [
    { value: 'low', label: '🟢 Low' },
    { value: 'medium', label: '🟡 Medium' },
    { value: 'high', label: '🔴 High' }
  ];

  return (
    <>
      {/* Enhanced global styles */}
      <style jsx global>{`
        input, textarea, select, button {
          background-color: transparent !important;
          -webkit-appearance: none !important;
          -moz-appearance: none !important;
          appearance: none !important;
        }
        
        input:focus, textarea:focus, select:focus {
          background-color: transparent !important;
          box-shadow: none !important;
          outline: none !important;
          border-color: rgba(113, 113, 122, 0.5) !important;
        }
        
        input::-webkit-outer-spin-button,
        input::-webkit-inner-spin-button {
          -webkit-appearance: none !important;
          margin: 0 !important;
        }
        
        input[type=number] {
          -moz-appearance: textfield !important;
        }
        
        input[type="date"]::-webkit-calendar-picker-indicator {
          background-color: #71717a;
          border-radius: 4px;
          cursor: pointer;
          padding: 2px;
        }
        
        input[type="date"]::-webkit-calendar-picker-indicator:hover {
          background-color: #52525b;
        }
        
        input[type="date"]::-webkit-datetime-edit {
          color: #f4f4f5;
        }
        
        input[type="date"]::-webkit-datetime-edit-fields-wrapper {
          background: transparent;
        }
        
        input[type="date"]::-webkit-datetime-edit-text {
          color: #a1a1aa;
        }
        
        input[type="date"]::-webkit-datetime-edit-month-field,
        input[type="date"]::-webkit-datetime-edit-day-field,
        input[type="date"]::-webkit-datetime-edit-year-field {
          color: #f4f4f5;
          background: transparent;
        }
        
        .scrollbar-hidden {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        
        .scrollbar-hidden::-webkit-scrollbar {
          display: none;
        }
      `}</style>
      
      <motion.div 
        className="fixed inset-0 bg-black/40 flex items-center justify-center p-3"
        style={{ zIndex: 2147483647 }}
        variants={overlayVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isSubmitting) {
            handleClose();
          }
        }}
      >
        <motion.div 
          className="bg-zinc-900/70 backdrop-blur-xl border border-zinc-700/50 rounded-xl w-full overflow-hidden flex shadow-2xl"
          style={{ maxWidth: '56rem', maxHeight: '75vh' }}
          variants={modalVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => e.stopPropagation()}
        >
          
          {/* Main Form */}
          <div className="flex-1 flex flex-col">
            {/* Header */}
            <motion.div 
              className="p-4 border-b border-zinc-800/50 flex items-center justify-between h-[88px]"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.2 }}
            >
              <div>
                <motion.h2 
                  className="text-lg font-semibold text-zinc-100"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15, duration: 0.2 }}
                >
                  Create New Task
                </motion.h2>
                {board && (
                  <motion.p 
                    className="text-xs text-zinc-400 mt-1"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2, duration: 0.2 }}
                  >
                    Creating in: <span className="text-zinc-300 font-medium">{board.name}</span>
                  </motion.p>
                )}
                {/* ✅ CLEAN: Simple permission display */}
                <motion.p 
                  className="text-xs text-zinc-500 mt-1"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.25, duration: 0.2 }}
                >
                  Role: {permissions.currentUserType} • 
                  {permissions.canAssignTasks ? ' Can assign' : ' Cannot assign'} • 

                </motion.p>
                <AnimatePresence>
                  {isSubmitting && (
                    <motion.p 
                      className="text-xs text-zinc-400 mt-1 flex items-center gap-2"
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      transition={{ duration: 0.2 }}
                    >
                      <motion.svg 
                        className="w-3 h-3" 
                        fill="none" 
                        stroke="currentColor" 
                        viewBox="0 0 24 24"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </motion.svg>
                      Creating task...
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
              <motion.button
                onClick={handleClose}
                disabled={isSubmitting}
                className="text-zinc-400 hover:text-zinc-300 transition-colors disabled:opacity-50 p-1 hover:bg-zinc-800/50 rounded-lg"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                transition={{ duration: 0.1 }}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </motion.button>
            </motion.div>

            {/* Error Display */}
            <AnimatePresence>
              {error && (
                <motion.div 
                  className="mx-4 mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg"
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex items-start gap-2">
                    <svg className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div className="flex-1">
                      <p className="text-red-400 font-medium text-sm">Error</p>
                      <p className="text-red-300 text-xs mt-1">{error}</p>
                    </div>
                    <motion.button
                      onClick={() => setError(null)}
                      className="text-red-400 hover:text-red-300 ml-auto p-1 hover:bg-red-500/10 rounded transition-colors"
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      transition={{ duration: 0.1 }}
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Form Content */}
            <div className="flex-1 overflow-y-auto scrollbar-hidden" style={{ scrollBehavior: 'smooth' }}>
              {isLoading ? (
                <div className="p-4 space-y-4">
                  <InputSkeleton />
                  <TextAreaSkeleton />
                  <ThreeColumnSkeleton />
                  <TagsSkeleton />
                  <LinksSkeleton />
                  <FilesSkeleton />
                </div>
              ) : (
                <motion.form 
                  onSubmit={handleSubmit} 
                  className="h-full flex flex-col"
                  variants={formVariants}
                  initial="hidden"
                  animate="visible"
                >
                  {/* Form Fields Container */}
                  <div className="flex-1 p-4 space-y-4 overflow-y-auto" ref={formScrollRef}>
                    
                    {/* Title */}
                    <motion.div variants={itemVariants}>
                      <label className="block text-xs font-medium text-zinc-300 mb-2">
                        Task Title *
                      </label>
                      <motion.input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-500/50 focus:ring-1 focus:ring-zinc-500/20 transition-all duration-200 text-sm"
                        placeholder="Enter task title..."
                        required
                        disabled={isSubmitting}
                        maxLength={200}
                        whileFocus={{ scale: 1.005 }}
                        transition={{ duration: 0.1 }}
                      />
                      <div className="text-xs text-zinc-500 mt-1 flex justify-between">
                        <span>{title.length}/200 characters</span>
                        {title.length > 180 && (
                          <span className="text-amber-400">Approaching limit</span>
                        )}
                      </div>
                    </motion.div>

                    {/* Description */}
                    <motion.div variants={itemVariants}>
                      <label className="block text-xs font-medium text-zinc-300 mb-2">
                        Description
                      </label>
                      <motion.textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-500/50 focus:ring-1 focus:ring-zinc-500/20 transition-all duration-200 resize-none text-sm"
                        placeholder="Add a more detailed description..."
                        rows={3}
                        disabled={isSubmitting}
                        maxLength={1000}
                        whileFocus={{ scale: 1.005 }}
                        transition={{ duration: 0.1 }}
                      />
                      <div className="text-xs text-zinc-500 mt-1">
                        {description.length}/1000 characters
                      </div>
                    </motion.div>

                    {/* List, Priority, Due Date, and Estimated Days */}
                    <motion.div className="grid grid-cols-2 gap-4" variants={itemVariants}>
                      <div>
                        <label className="block text-xs font-medium text-zinc-300 mb-2">
                          List *
                        </label>
                        <SearchableSelect
                          options={listOptions}
                          value={selectedListId || ''}
                          onChange={setSelectedListId}
                          placeholder="Select list..."
                          disabled={isSubmitting}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-300 mb-2">
                          Priority *
                        </label>
                        <SearchableSelect
                          options={priorityOptions}
                          value={priority}
                          onChange={(value) => setPriority(value as 'low' | 'medium' | 'high')}
                          placeholder="Select priority..."
                          disabled={isSubmitting}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-300 mb-2">
                          Due Date
                        </label>
                        <motion.input
                          type="date"
                          value={dueDate}
                          onChange={(e) => setDueDate(e.target.value)}
                          className="w-full h-8 px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 focus:outline-none focus:border-zinc-500/50 focus:ring-1 focus:ring-zinc-500/20 transition-all duration-200 text-sm [color-scheme:dark]"
                          disabled={isSubmitting}
                          min={new Date().toISOString().split('T')[0]}
                          whileFocus={{ scale: 1.005 }}
                          transition={{ duration: 0.1 }}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-300 mb-2">
                          Estimated Days
                        </label>
                        <motion.input
                          type="number"
                          value={estimatedDays || ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            setEstimatedDays(value ? Number(value) : undefined);
                          }}
                          className="w-full h-8 px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-500/50 focus:ring-1 focus:ring-zinc-500/20 transition-all duration-200 text-sm"
                          placeholder="Enter estimated days..."
                          min="0"
                          step="0.5"
                          disabled={isSubmitting}
                          whileFocus={{ scale: 1.005 }}
                          transition={{ duration: 0.1 }}
                        />
                      </div>
                    </motion.div>

                    {/* Tags */}
                    <motion.div variants={itemVariants}>
                      <label className="block text-xs font-medium text-zinc-300 mb-2">
                        Tags
                      </label>
                      <AnimatePresence>
                        <div className="flex flex-wrap gap-1 mb-2">
                          {tags.map(tag => (
                            <motion.span
                              key={tag}
                              className="px-2 py-1 bg-zinc-700/50 text-zinc-300 rounded-full text-xs flex items-center gap-1 border border-zinc-600/50"
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.8 }}
                              whileHover={{ scale: 1.05 }}
                              transition={{ duration: 0.1 }}
                            >
                              {tag}
                              <motion.button
                                type="button"
                                onClick={() => removeTag(tag)}
                                className="text-zinc-400 hover:text-zinc-300 hover:bg-zinc-600/50 rounded-full p-0.5 transition-colors"
                                disabled={isSubmitting}
                                whileHover={{ scale: 1.2 }}
                                whileTap={{ scale: 0.8 }}
                                transition={{ duration: 0.1 }}
                              >
                                <svg className="w-2 h-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </motion.button>
                            </motion.span>
                          ))}
                        </div>
                      </AnimatePresence>
                      <div className="flex gap-2">
                        <motion.input
                          type="text"
                          value={newTag}
                          onChange={(e) => setNewTag(e.target.value)}
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addTag();
                            }
                          }}
                          className="flex-1 px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-500/50 focus:ring-1 focus:ring-zinc-500/20 transition-all duration-200 text-sm"
                          placeholder="Add a tag..."
                          disabled={isSubmitting}
                          maxLength={30}
                          whileFocus={{ scale: 1.005 }}
                          transition={{ duration: 0.1 }}
                        />
                        <motion.button
                          type="button"
                          onClick={addTag}
                          disabled={!newTag.trim() || tags.includes(newTag.trim()) || isSubmitting}
                          className="px-4 py-2 bg-zinc-700/50 text-zinc-300 rounded-lg hover:bg-zinc-700/70 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed border border-zinc-600/50 text-sm font-medium"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          transition={{ duration: 0.1 }}
                        >
                          Add
                        </motion.button>
                      </div>
                    </motion.div>

                    {/* Links */}
                    <motion.div variants={itemVariants}>
                      <label className="block text-xs font-medium text-zinc-300 mb-2">
                        Links
                        {extractedLinks.length > 0 && (
                          <span className="ml-2 text-xs text-zinc-400 bg-zinc-700/50 px-2 py-0.5 rounded-full border border-zinc-600/50">
                            {extractedLinks.length} link{extractedLinks.length !== 1 ? 's' : ''} detected
                          </span>
                        )}
                      </label>
                      <motion.input
                        type="text"
                        value={linksInput}
                        onChange={(e) => setLinksInput(e.target.value)}
                        className="w-full px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-500/50 focus:ring-1 focus:ring-zinc-500/20 transition-all duration-200 text-sm"
                        placeholder="Enter links separated by commas"
                        disabled={isSubmitting}
                        whileFocus={{ scale: 1.005 }}
                        transition={{ duration: 0.1 }}
                      />
                      {extractedLinks.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {extractedLinks.map((link, index) => (
                            <div key={index} className="flex items-center gap-2 text-xs">
                              {isValidUrl(link) ? (
                                <svg className="w-3 h-3 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              ) : (
                                <svg className="w-3 h-3 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              )}
                              <span className={isValidUrl(link) ? 'text-zinc-300' : 'text-red-400'}>
                                {link}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>

                    {/* File Attachments */}

                      <motion.div variants={itemVariants}>
                        <label className="block text-xs font-medium text-zinc-300 mb-2">
                          File Attachments
                        </label>
                        
                        <motion.div 
                          className="border-2 border-dashed border-zinc-700/50 rounded-lg p-6 text-center hover:border-zinc-600/50 transition-all duration-200 bg-zinc-800/20"
                          whileHover={{ scale: 1.005 }}
                          transition={{ duration: 0.1 }}
                        >
                          <input
                            type="file"
                            multiple
                            onChange={handleFileSelect}
                            className="hidden"
                            id="file-upload"
                            disabled={isSubmitting}
                            accept=".jpg,.jpeg,.png,.gif,.pdf,.txt,.docx,.xlsx,.pptx"
                          />
                          <label
                            htmlFor="file-upload"
                            className={`cursor-pointer text-zinc-400 hover:text-zinc-300 transition-colors ${isSubmitting ? 'pointer-events-none opacity-50' : ''}`}
                          >
                            <div className="flex flex-col items-center gap-3">
                              <motion.svg 
                                className="w-8 h-8" 
                                fill="none" 
                                stroke="currentColor" 
                                viewBox="0 0 24 24"
                                whileHover={{ scale: 1.05 }}
                                transition={{ duration: 0.1 }}
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                              </motion.svg>
                              <div>
                                <span className="font-medium text-sm">Click to upload files or drag and drop</span>
                                <p className="text-xs text-zinc-500 mt-1">
                                  Max file size: 10MB • Supported: Images, PDFs, Documents
                                </p>
                              </div>
                            </div>
                          </label>
                        </motion.div>

                        <AnimatePresence>
                          {files.length > 0 && (
                            <motion.div 
                              className="mt-3 space-y-2"
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 10 }}
                              transition={{ duration: 0.2 }}
                            >
                              <p className="text-xs text-zinc-400 font-medium">
                                {files.length} file{files.length !== 1 ? 's' : ''} selected
                              </p>
                              {files.map((file, index) => (
                                <motion.div 
                                  key={file.id} 
                                  className="flex items-center justify-between p-3 bg-zinc-800/50 rounded-lg border border-zinc-700/50"
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: -10 }}
                                  transition={{ delay: index * 0.05, duration: 0.2 }}
                                >
                                  <div className="flex items-center gap-2">
                                    <svg className="w-4 h-4 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    <div>
                                      <span className="text-xs text-zinc-300 font-medium">{file.name}</span>
                                      <p className="text-xs text-zinc-500">({file.size})</p>
                                    </div>
                                  </div>
                                  <motion.button
                                    type="button"
                                    onClick={() => removeFile(file.id)}
                                    className="text-red-400 hover:text-red-300 hover:bg-red-500/10 p-1 rounded transition-colors disabled:opacity-50"
                                    disabled={isSubmitting}
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    transition={{ duration: 0.1 }}
                                  >
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                  </motion.button>
                                </motion.div>
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>

                  </div>

                  {/* Footer INSIDE form */}
                  <motion.div 
                    className="p-4 border-t border-zinc-800/50 flex justify-between items-center"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3, duration: 0.2 }}
                  >
                    <div className="text-xs text-zinc-400">
                      <AnimatePresence>
                        {assignedMembers.length > 0 && permissions.canAssignTasks && (
                          <motion.span
                            initial={{ opacity: 0, x: -5 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -5 }}
                            transition={{ duration: 0.2 }}
                          >
                            {assignedMembers.length} member{assignedMembers.length !== 1 ? 's' : ''} assigned
                          </motion.span>
                        )}
                        {assignedMembers.length > 0 && !permissions.canAssignTasks && (
                          <motion.span
                            initial={{ opacity: 0, x: -5 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -5 }}
                            transition={{ duration: 0.2 }}
                            className="text-amber-400"
                          >
                            Assignment will be skipped (no permission)
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="flex gap-2">
                      <motion.button
                        type="button"
                        onClick={handleClose}
                        className="px-4 py-2 text-zinc-400 hover:text-zinc-300 transition-colors disabled:opacity-50 font-medium text-sm border border-zinc-700/50 rounded-lg hover:border-zinc-600/50"
                        disabled={isSubmitting}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        transition={{ duration: 0.1 }}
                      >
                        Cancel
                      </motion.button>
                      <motion.button
                        type="submit"
                        disabled={!title.trim() || !selectedListId || isSubmitting}
                        className="px-6 py-2 bg-zinc-700 hover:bg-zinc-600 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-2 min-w-[100px] justify-center font-medium text-sm shadow-lg border border-zinc-700/50 hover:border-zinc-600/50"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        transition={{ duration: 0.1 }}
                      >
                        <AnimatePresence mode="wait">
                          {isSubmitting ? (
                            <motion.div
                              key="loading"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="flex items-center gap-2"
                              transition={{ duration: 0.1 }}
                            >
                              <motion.div 
                                className="w-3 h-3 border-2 border-zinc-300 border-t-transparent rounded-full"
                                animate={{ rotate: 360 }}
                                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                              />
                              <span>Creating Task</span>
                            </motion.div>
                          ) : (
                            <motion.span
                              key="create"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.1 }}
                            >
                              Create Task
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </motion.button>
                    </div>
                  </motion.div>
                </motion.form>
              )}
            </div>
          </div>

          {/* Sidebar with RBAC-aware member assignment */}
          <motion.div 
            className="w-72 bg-zinc-800/50 border-l border-zinc-700/50 flex flex-col"
            variants={sidebarVariants}
            initial="hidden"
            animate="visible"
          >
            {/* Header */}
            <motion.div 
              className="p-4 border-b border-zinc-700/50 h-[88px] flex flex-col justify-center"
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.2 }}
            >
              <h3 className="font-semibold text-zinc-100 text-sm">
                Assign Members {!permissions.canAssignTasks && <span className="text-amber-400">(Preview Only)</span>}
              </h3>
              <motion.p 
                className="text-xs text-zinc-400 mt-1"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25, duration: 0.2 }}
              >
                {assignedMembers.length} member{assignedMembers.length !== 1 ? 's' : ''} selected{!permissions.canAssignTasks ? ' (won\'t be assigned)' : ''}
              </motion.p>
            </motion.div>

            {/* Search Bar */}
            <motion.div 
              className="sticky top-0 z-10 bg-zinc-800/70 backdrop-blur-sm border-b border-zinc-700/50 px-3 py-3"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.2 }}
            >
              <motion.input
                type="text"
                placeholder="Search members"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-700/50 border border-zinc-600 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500/20 text-sm transition-all duration-200"
                disabled={isSubmitting}
                whileFocus={{ scale: 1.005 }}
                transition={{ duration: 0.1 }}
              />
            </motion.div>
            
            {/* Members List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-hidden" style={{ scrollBehavior: 'smooth' }}>
              {isLoading || loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <MemberSkeleton key={i} />
                ))
              ) : (
                <AnimatePresence mode="wait">
                  {filteredMembers.map((member: any, index: number) => (
                    <motion.div
                      key={member.userId}
                      className={`flex items-center p-3 rounded-lg border cursor-pointer transition-all duration-200 ${
                        assignedMembers.includes(member.userId)
                          ? 'bg-zinc-700/50 border-zinc-600/50 ring-1 ring-zinc-500/20 shadow-md'
                          : 'bg-zinc-800/50 border-zinc-700/50 hover:bg-zinc-800/70 hover:border-zinc-600/50'
                      } ${isSubmitting ? 'opacity-50 pointer-events-none' : ''} ${
                        !permissions.canAssignTasks ? 'opacity-75' : ''
                      }`}
                      onClick={() => !isSubmitting && toggleMemberAssignment(member.userId)}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      transition={{ 
                        delay: index * 0.03, 
                        duration: 0.2,
                        ease: "easeOut"
                      }}
                      layout
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                    >
                      <motion.div 
                        className={`w-4 h-4 rounded border-2 mr-2 flex items-center justify-center transition-all duration-200 ${
                          assignedMembers.includes(member.userId)
                            ? 'bg-zinc-600 border-zinc-500 shadow-sm'
                            : 'border-zinc-600'
                        }`}
                        whileHover={{ scale: 1.05 }}
                        transition={{ duration: 0.1 }}
                      >
                        <AnimatePresence>
                          {assignedMembers.includes(member.userId) && (
                            <motion.svg 
                              className="w-2 h-2 text-white" 
                              fill="none" 
                              stroke="currentColor" 
                              viewBox="0 0 24 24"
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              exit={{ scale: 0 }}
                              transition={{ duration: 0.1 }}
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </motion.svg>
                          )}
                        </AnimatePresence>
                      </motion.div>

                      {/* Use GlobalUserAvatar with online status */}
                      <GlobalUserAvatar 
                        userId={member.userId} 
                        size="sm"
                        showTooltip={false}
                        showOnlineStatus={true}
                        className="mr-2 flex-shrink-0"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-zinc-100 truncate text-sm">
                          {member.name}
                        </div>
                        <div className="text-xs text-zinc-400 truncate">
                          {member.email}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
              
              {!isLoading && !loading && filteredMembers.length === 0 && (
                <motion.div 
                  className="text-center py-12 text-zinc-500"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2, duration: 0.2 }}
                  layout
                >
                  <motion.svg 
                    className="w-16 h-16 mx-auto mb-4 opacity-50" 
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.3, type: "spring", duration: 0.3 }}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
                  </motion.svg>
                  <p className="font-medium mb-2">
                    {memberSearch.trim() ? 'No members found' : 'No members available'}
                  </p>
                  <p className="text-xs opacity-75">
                    {memberSearch.trim() 
                      ? 'Try adjusting your search terms' 
                      : 'Add members to the board first'
                    }
                  </p>
                </motion.div>
              )}
            </div>
          </motion.div>
        </motion.div>
      </motion.div>
    </>
  );
}

export function CreateTask({ isOpen, onClose, boardId }: CreateTaskProps) {
  // ✅ CLEAN: Direct RBAC check - no fallback needed
  const canCreateTask = useTaskPermissions().canCreate;

  // ✅ CLEAN: Trust RBAC completely
  if (!canCreateTask || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence mode="wait">
      {isOpen && (
        <CreateTaskContent 
          key="create-task-modal"
          onClose={onClose} 
          isOpen={isOpen} 
          boardId={boardId} 
        />
      )}
    </AnimatePresence>,
    document.body
  );
}
