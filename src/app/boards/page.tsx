'use client';

import React, { Suspense, useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { database } from '@/app/utils/init-firebase';
import { ref, push, get } from 'firebase/database';

// Dashboard imports
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ToggleLeft, ToggleRight, Folder, Lock, Send, Home, CheckCircle, X, AlertTriangle } from 'lucide-react';
import { useBoards } from './_hooks/useBoards';
import { useUserTasks } from './_hooks/useUserTasks';
import { useAllBoardTasks } from './_hooks/useAllBoardTasks';
import { useIsAdmin, useCurrentUserType, useCurrentUserId } from '@/app/hooks/usePermissions';
import { GlobalUserAvatar } from '@/app/components/GlobalUserAvatar';
import { useLenisContainer } from '@/app/hooks/useLenis';
import { useGlobalUserData } from '@/app/hooks/useGlobalUserData';
import CustomDropdown from './_components/CustomDropdown';

// Individual board imports
import { useSingleBoard } from './_hooks/useSingleBoard';
import { BoardHeader } from './[id]/_components/BoardHeader';
import { BoardLists } from './[id]/_components/BoardLists';
import { CreateTask } from './[id]/_components/CreateTask';
import { TaskDetailModal } from './[id]/_components/TaskDetailModal';
import { BoardTask } from './_types/board.types';
import { enableFirestoreCache } from '../utils/init-firebase';
import {
  ListSkeleton,
  BoardHeaderSkeleton,
  AddListButtonSkeleton,
} from './[id]/_components/skeletons';

// Priority and Status configs
const priorityConfig = {
  high: { 
    color: 'text-red-400 bg-red-950/50 border border-red-800/50',
    label: 'High'
  },
  medium: { 
    color: 'text-amber-400 bg-amber-950/50 border border-amber-800/50',
    label: 'Medium'
  },
  low: { 
    color: 'text-emerald-400 bg-emerald-950/50 border border-emerald-800/50',
    label: 'Low'
  }
};

const statusConfig = {
  'todo': { 
    color: 'text-zinc-300 bg-zinc-800/50 border border-zinc-600/50',
    label: 'To Do',
    dot: 'bg-zinc-400'
  },
  'in-progress': { 
    color: 'text-blue-400 bg-blue-950/50 border border-blue-800/50',
    label: 'In Progress',
    dot: 'bg-blue-500'
  },
  'review': { 
    color: 'text-purple-400 bg-purple-950/50 border border-purple-800/50',
    label: 'Review',
    dot: 'bg-purple-500'
  },
  'done': { 
    color: 'text-emerald-400 bg-emerald-950/50 border border-emerald-800/50',
    label: 'Done',
    dot: 'bg-emerald-500'
  }
};

// Custom Dialog Component
interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  type: 'success' | 'error';
}

const CustomDialog: React.FC<DialogProps> = ({ isOpen, onClose, title, message, type }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-black/10 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          
          {/* Dialog */}
          <motion.div
            className="relative bg-zinc-800/50 backdrop-blur-xl border border-white/10 rounded-xl p-6 max-w-md w-full shadow-2xl"
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            {/* Close Button */}
            <button
              onClick={onClose}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Icon */}
            <div className="flex items-center justify-center mb-4">
              <motion.div
                className={`p-3 rounded-full ${
                  type === 'success' 
                    ? 'bg-emerald-500/20 border border-emerald-500/30' 
                    : 'bg-red-500/20 border border-red-500/30'
                }`}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.1, type: "spring", stiffness: 300 }}
              >
                {type === 'success' ? (
                  <CheckCircle className="w-8 h-8 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-8 h-8 text-red-400" />
                )}
              </motion.div>
            </div>

            {/* Content */}
            <motion.div
              className="text-center"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <h3 className="text-lg font-semibold text-white mb-2">{title}</h3>
              <p className="text-zinc-400 text-sm">{message}</p>
            </motion.div>

            {/* Action Button */}
            <motion.div
              className="mt-6 flex justify-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <button
                onClick={onClose}
                className={`px-6 py-2 rounded-lg font-medium transition-all duration-200 ${
                  type === 'success'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-red-600 hover:bg-red-700 text-white'
                }`}
              >
                Got it
              </button>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// Loading Button Component
interface LoadingButtonProps {
  onClick: () => void;
  disabled: boolean;
  isLoading: boolean;
  isRequestSent: boolean;
}

const LoadingButton: React.FC<LoadingButtonProps> = ({ 
  onClick, 
  disabled, 
  isLoading, 
  isRequestSent 
}) => {
  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:opacity-50 text-white rounded-lg transition-all duration-200 font-medium flex items-center justify-center gap-3 min-w-[140px] text-sm"
      whileHover={!disabled ? { scale: 1.02 } : {}}
      whileTap={!disabled ? { scale: 0.98 } : {}}
    >
      <AnimatePresence mode="wait">
        {isLoading ? (
          <motion.div
            key="loading"
            className="flex items-center gap-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            >
              <Send className="w-4 h-4" />
            </motion.div>
            <span>Sending...</span>
          </motion.div>
        ) : isRequestSent ? (
          <motion.div
            key="sent"
            className="flex items-center gap-2"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <CheckCircle className="w-4 h-4" />
            <span>Request Sent</span>
          </motion.div>
        ) : (
          <motion.div
            key="default"
            className="flex items-center gap-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Send className="w-4 h-4" />
            <span>Ask for Invite</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
};

// ACCESS DENIED COMPONENT WITH INVITE SYSTEM - BEAUTIFIED
const AccessDenied: React.FC<{ boardId: string; boardOwnerId: string; boardName: string }> = ({ 
  boardId, 
  boardOwnerId, 
  boardName 
}) => {
  const router = useRouter();
  const currentUserId = useCurrentUserId();
  const [isRequestSent, setIsRequestSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [dialog, setDialog] = useState<{
    isOpen: boolean;
    type: 'success' | 'error';
    title: string;
    message: string;
  }>({
    isOpen: false,
    type: 'success',
    title: '',
    message: ''
  });

  const showDialog = (type: 'success' | 'error', title: string, message: string) => {
    setDialog({ isOpen: true, type, title, message });
  };

  const handleAskInvite = async () => {
    if (!currentUserId || !boardOwnerId) return;
    
    setIsLoading(true);
    
    try {
      // Get current user info for notification
      const userRef = ref(database, `invitedUsers/${currentUserId}`);
      const userSnapshot = await get(userRef);
      const userData = userSnapshot.val();
      
      if (!userData?.name || !userData?.email) {
        showDialog('error', 'User Data Not Found', 'Unable to find your user information. Please try logging in again.');
        setIsLoading(false);
        return;
      }

      // Get board owner info for notification path
      const ownerRef = ref(database, `invitedUsers/${boardOwnerId}`);
      const ownerSnapshot = await get(ownerRef);
      const ownerData = ownerSnapshot.val();
      
      if (!ownerData?.email) {
        showDialog('error', 'Board Owner Not Found', 'Unable to contact the board owner. The board may have been deleted or the owner is no longer available.');
        setIsLoading(false);
        return;
      }

      // Create notification for board owner
      const ownerEmailKey = ownerData.email.replace(/\./g, "_");
      const notificationRef = ref(database, `notifications/${ownerEmailKey}`);
      
      const notification = {
        type: "board_invite_request",
        fromUser: userData.name,
        fromUserId: currentUserId,
        boardId: boardId,
        boardName: boardName,
        message: `${userData.name} is requesting access to board "${boardName}"`,
        timestamp: Date.now(),
        read: false,
        status: 'pending'
      };

      await push(notificationRef, notification);
      
      setIsRequestSent(true);
      showDialog('success', 'Request Sent Successfully!', 'The board owner has been notified of your access request and will review it shortly.');
      
    } catch (error) {
      console.error('Error sending invite request:', error);
      showDialog('error', 'Failed to Send Request', 'Something went wrong while sending your request. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <>
      <div className="h-full w-full flex items-center justify-center p-6">
        <motion.div 
          className="text-center pt-8 px-4 pb-4 max-w-md bg-zinc-900/40 border border-white/10 rounded-2xl backdrop-blur-2xl shadow-2xl"
          initial={{ opacity: 0, y: 20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          {/* Animated Lock Icon */}
          <motion.div 
            className="flex items-center justify-center mb-6"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 300 }}
          >
            <motion.div
              className="p-4 bg-red-500/20 border border-red-500/30 rounded-full"
              animate={{ 
                boxShadow: [
                  "0 0 0 0 rgba(239, 68, 68, 0.4)",
                  "0 0 0 20px rgba(239, 68, 68, 0)",
                ]
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            >
              <Lock className="w-12 h-12 text-red-400" />
            </motion.div>
          </motion.div>

          {/* Title and Description */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <h2 className="text-xl font-bold text-zinc-100 mb-4">
              Board Access Required
            </h2>
            <p className="text-zinc-400 mb-2 text-sm">
              You don't have access to this board.
            </p>
            <p className="text-zinc-500 text-xs mb-2">
              Only board members can view this content.
            </p>
            <p className="text-zinc-500 text-xs mb-8">
              Request access from the board owner.
            </p>
          </motion.div>
          
          {/* Action Buttons */}
          <motion.div 
            className="flex justify-between gap-4"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <LoadingButton
              onClick={handleAskInvite}
              disabled={isLoading || isRequestSent}
              isLoading={isLoading}
              isRequestSent={isRequestSent}
            />
            
            <motion.button
              onClick={() => router.push('/boards')}
              className="px-6 py-3 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg transition-all duration-200 font-medium flex items-center justify-center gap-2 text-sm"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Home className="w-4 h-4" />
              <span>Go to Boards</span>
            </motion.button>
          </motion.div>
        </motion.div>
      </div>

      {/* Custom Dialog */}
      <CustomDialog
        isOpen={dialog.isOpen}
        onClose={() => setDialog({ ...dialog, isOpen: false })}
        title={dialog.title}
        message={dialog.message}
        type={dialog.type}
      />
    </>
  );
};

// UnifiedBoardSkeleton
const UnifiedBoardSkeleton: React.FC = React.memo(() => {
  const [containerHeight, setContainerHeight] = useState<number>(600);

  useEffect(() => {
    const updateHeight = () => {
      const HEADER_HEIGHT = 70;
      const CONTAINER_PADDING = 16;
      const TASKS_PADDING = 12;
      
      const taskHeight = 80;
      const tasksCount = 3;
      const actualTasksHeight = tasksCount * taskHeight;
      const spacingHeight = (tasksCount - 1) * 6;
      const totalTasksAreaHeight = actualTasksHeight + spacingHeight + TASKS_PADDING;
      const naturalTotalHeight = HEADER_HEIGHT + totalTasksAreaHeight + CONTAINER_PADDING + 30;
      
      const maxContainerHeight = 600;
      const finalHeight = Math.min(naturalTotalHeight, maxContainerHeight);
      setContainerHeight(finalHeight);
    };

    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  return (
    <div className="h-full w-full bg-gradient-to-br from-zinc-900 via-zinc-900 to-zinc-800 flex flex-col overflow-hidden">
      <BoardHeaderSkeleton />
      
      <div className="flex-1 min-h-0 relative">
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="w-full overflow-y-hidden"
            style={{ height: 'calc(100% + 20px)'}}
          >
            <div className="flex-1 overflow-x-auto overflow-y-hidden p-6">
              <div className="flex gap-6 h-full min-w-max">
                {[0, 1, 2, 3].map((i) => (
                  <ListSkeleton
                    key={i}
                    containerHeight={500}
                    index={i}
                  />
                ))}
                <AddListButtonSkeleton containerHeight={450} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

UnifiedBoardSkeleton.displayName = 'UnifiedBoardSkeleton';

// BoardErrorState
const BoardErrorState: React.FC<{ error: string; onRetry?: () => void }> = React.memo(({ error, onRetry }) => (
  <div className="h-full w-full bg-zinc-900 flex items-center justify-center">
    <div className="text-center p-8 max-w-md">
      <div className="text-red-400 text-6xl mb-4">⚠️</div>
      <h2 className="text-xl font-bold text-zinc-100 mb-3">
        Error Loading Board
      </h2>
      <p className="text-zinc-400 mb-6">{error}</p>
      <button
        onClick={onRetry || (() => window.location.reload())}
        className="px-6 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 transition-colors"
      >
        Retry
      </button>
    </div>
  </div>
));

BoardErrorState.displayName = 'BoardErrorState';

// ✅ CRITICAL FIX: OPTIMIZED BOARD CONTENT WITH MINIMAL RENDER LOGGING
const BoardContent = React.memo<{ boardId: string }>(({ boardId }) => {
  // ✅ CRITICAL FIX #1: Controlled render logging with throttling
  const renderCount = useRef(0);
  const lastLoggedState = useRef<string>('');
  const lastRenderLogTime = useRef<number>(0);
  
  renderCount.current++;
  
  const currentUserId = useCurrentUserId();
  const { getUser } = useGlobalUserData();
  const searchParams = useSearchParams();
  const router = useRouter();
  // Support both taskId and task_id for backwards compatibility
  const taskId = searchParams.get('taskId') || searchParams.get('task_id');
  
  const [selectedTask, setSelectedTask] = useState<BoardTask | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  
  const singleBoardData = useSingleBoard(boardId);
  const { 
    loading, 
    dataFullyReady, 
    taskSubscriptionsReady, 
    basicDataLoaded,
    hasBoardData,
    hasListsData,
    board, 
    lists,
    tasks,
    getTasksByListId,
    getTaskById
  } = singleBoardData;

  // Track state changes (logging disabled in production)
  const currentState = `${loading}-${dataFullyReady}-${taskSubscriptionsReady}-${basicDataLoaded}-${modalOpen}`;
  lastLoggedState.current = currentState;

  const hasAccess = useMemo(() => {
    if (!currentUserId) {
      return null;
    }
    
    if (loading || !board) {
      return null;
    }
    
    const isMember = board.members?.includes(currentUserId);
    return isMember || false;
  }, [currentUserId, board, loading, boardId]);

  // MODAL STATE MANAGEMENT - Open immediately if taskId exists
  useEffect(() => {
    if (taskId) {
      setModalOpen(true);
    } else {
      setModalOpen(false);
      setSelectedTask(null);
    }
  }, [taskId]);

  // CRITICAL FIX: Direct Firestore lookup for immediate task access
  useEffect(() => {
    if (!taskId || !modalOpen || !boardId) {
      return;
    }

    // ✅ Method 1: Direct Firestore query - FASTEST
    const fetchTaskDirectly = async () => {
      try {
        const { getFirestore, doc, getDoc } = await import('firebase/firestore');
        const db = getFirestore();
        const taskRef = doc(db, 'boards', boardId, 'tasks', taskId);
        const taskSnap = await getDoc(taskRef);

        if (taskSnap.exists()) {
          const taskData = { id: taskSnap.id, ...taskSnap.data() } as BoardTask;
          setSelectedTask(taskData);
          return true;
        }
      } catch (error) {
        console.warn('❌ Direct lookup failed:', error);
      }
      return false;
    };

    // Try direct lookup first
    fetchTaskDirectly().then(found => {
      if (found) return; // Success, we're done

      // ✅ Method 2: Wait for data to be ready and search in memory
      if (!dataFullyReady) {
        return;
      }
    });
  }, [taskId, modalOpen, boardId, dataFullyReady]);

  // Secondary effect for in-memory search (fallback)
  useEffect(() => {
    if (!taskId || !modalOpen || selectedTask) {
      return; // Skip if we already have the task
    }

    // Wait for basic data readiness
    if (!dataFullyReady) {
      return;
    }

    // Also wait for actual task data to exist
    const totalTasksInLists = lists.reduce((count, list) => {
      const listTasks = getTasksByListId(list.id);
      return count + listTasks.length;
    }, 0);
    
    const hasActualTaskData = totalTasksInLists > 0 || tasks.length > 0;
    
    if (!hasActualTaskData) {
      return; // Keep waiting
    }
    
    let foundTask = null;
    
    // Method 1: Search in global tasks array
    if (tasks && tasks.length > 0) {
      foundTask = tasks.find(task => task.id === taskId);
    }

    // Method 2: Search in lists' tasks via getTasksByListId
    if (!foundTask) {
      for (const list of lists) {
        const listTasks = getTasksByListId(list.id);
        if (listTasks && listTasks.length > 0) {
          foundTask = listTasks.find(task => task.id === taskId);
          if (foundTask) break;
        }
      }
    }

    // Method 3: Search in lists' direct task arrays (if they exist)
    if (!foundTask) {
      for (const list of lists) {
        if (list.tasks && Array.isArray(list.tasks) && list.tasks.length > 0) {
          foundTask = list.tasks.find(task => task && task.id === taskId);
          if (foundTask) break;
        }
      }
    }

    // Method 4: Try hook's getTaskById function
    if (!foundTask) {
      const hookTask = getTaskById(taskId);
      if (hookTask) {
        foundTask = hookTask;
      }
    }

    if (foundTask) {
      setSelectedTask(foundTask);
    } else {
      
      const newUrl = `/boards?boardId=${boardId}`;
      router.replace(newUrl, { scroll: false });
      setModalOpen(false);
      setSelectedTask(null);
    }
  }, [
    taskId,
    modalOpen,
    selectedTask, // Skip if we already found it
    dataFullyReady,
    lists,
    tasks,
    getTasksByListId,
    getTaskById,
    boardId,
    router,
    loading,
    taskSubscriptionsReady,
    basicDataLoaded,
    hasBoardData,
    hasListsData
  ]);

  // Emergency timeout for task search
  useEffect(() => {
    if (!taskId || !modalOpen || !dataFullyReady) return;
    
    const emergencyTimeout = setTimeout(() => {
      // Emergency timeout: Forcing task search after 5 seconds
      
      // Force search even if no tasks detected
      const foundTask = tasks.find(t => t.id === taskId) || 
                       lists.flatMap(l => getTasksByListId(l.id))
                            .find(t => t.id === taskId) ||
                       lists.flatMap(l => l.tasks || [])
                            .find(t => t && t.id === taskId);
      
      if (foundTask) {
        setSelectedTask(foundTask);
      } else {
        router.replace(`/boards?boardId=${boardId}`);
        setModalOpen(false);
        setSelectedTask(null);
      }
    }, 5000);
    
    return () => clearTimeout(emergencyTimeout);
  }, [taskId, modalOpen, dataFullyReady, tasks, lists, getTasksByListId, boardId, router]);

  const handleCloseTaskModal = useCallback(() => {
    setModalOpen(false);
    setSelectedTask(null);
    
    const newUrl = `/boards?boardId=${boardId}`;
    router.replace(newUrl, { scroll: false });
  }, [boardId, router]);

  const stableBoardData = useMemo(() => ({
    board: singleBoardData.board,
    lists: singleBoardData.lists,
    loading: singleBoardData.loading,
    error: singleBoardData.error,
    isCreateTaskModalOpen: singleBoardData.isCreateTaskModalOpen,
    setCreateTaskModalOpen: singleBoardData.setCreateTaskModalOpen,
    refreshBoard: singleBoardData.refreshBoard
  }), [
    singleBoardData.board?.id,
    singleBoardData.lists.length,
    singleBoardData.loading,
    singleBoardData.error,
    singleBoardData.isCreateTaskModalOpen,
    singleBoardData.setCreateTaskModalOpen,
    singleBoardData.refreshBoard
  ]);

  const [timeoutReached, setTimeoutReached] = useState(false);
  const loadingStartTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (loading && !board) {
      if (!loadingStartTimeRef.current) {
        const startTime = Date.now();
        loadingStartTimeRef.current = startTime;
      }
      
      const timeoutId = setTimeout(() => {
        setTimeoutReached(true);
      }, 12000);
      
      return () => clearTimeout(timeoutId);
    } else {
      if (loadingStartTimeRef.current && !loading) {
        loadingStartTimeRef.current = null;
      }
      setTimeoutReached(false);
    }
  }, [loading, board]);

  const { isInitialLoading, hasNoData, listsNotReady } = useMemo(() => ({
    isInitialLoading: loading && !board,
    hasNoData: !board,
    listsNotReady: lists === undefined
  }), [loading, board, lists]);

  if (singleBoardData.error) {
    return <BoardErrorState error={singleBoardData.error} onRetry={singleBoardData.refreshBoard} />;
  }
  
  if (timeoutReached) {
    return <BoardErrorState error="Loading timed out. Please check your connection." onRetry={singleBoardData.refreshBoard} />;
  }
  
  // ✅ CRITICAL FIX #2: Only log loading state when it changes
  if (loading) {
    const loadingStateKey = `loading-${loading}-${dataFullyReady}-${taskSubscriptionsReady}-${basicDataLoaded}-${modalOpen}-${!!taskId}`;
    if (lastLoggedState.current !== loadingStateKey) {
      console.log('📦 Showing loading state:', {
        loading,
        dataFullyReady,
        taskSubscriptionsReady,
        basicDataLoaded,
        modalOpen,
        taskId
      });
      lastLoggedState.current = loadingStateKey;
    }
    
    return (
      <>
        <UnifiedBoardSkeleton />
        {modalOpen && (
          <TaskDetailModal
            task={selectedTask}
            isOpen={modalOpen}
            isLoading={!selectedTask}
            onClose={handleCloseTaskModal}
            boardId={boardId}
          />
        )}
      </>
    );
  }

  if (hasAccess === false) {
    return (
      <AccessDenied 
        boardId={boardId}
        boardOwnerId={singleBoardData.board?.createdBy || ''} 
        boardName={singleBoardData.board?.name || 'Unknown Board'}
      />
    );
  }

  // Main content rendering

  return (
    <div className="h-full w-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0">
        <BoardHeader boardId={boardId} />
      </div>

      <div className="flex-1 overflow-hidden min-h-0 relative">
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="w-full overflow-y-hidden"
            style={{ height: 'calc(100% + 20px)', paddingBottom: '20px' }}
          >
            <BoardLists boardId={boardId} skipInitialSkeleton />
            <div className="absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-zinc-950/80 via-zinc-950/50 to-transparent pointer-events-none z-10" />
            <div className="absolute right-0 top-0 bottom-0 w-4 bg-gradient-to-l from-zinc-950/80 via-zinc-950/50 to-transparent pointer-events-none z-10" />
          </div>
        </div>
      </div>

      {/* Task Detail Modal with proper loading state */}
      {modalOpen && (
        <TaskDetailModal
          task={selectedTask}
          isOpen={modalOpen}
          isLoading={!selectedTask}
          onClose={handleCloseTaskModal}
          boardId={boardId}
        />
      )}

      {stableBoardData.isCreateTaskModalOpen && (
        <CreateTask
          isOpen={stableBoardData.isCreateTaskModalOpen}
          onClose={() => stableBoardData.setCreateTaskModalOpen?.(false)}
          boardId={boardId}
        />
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  return prevProps.boardId === nextProps.boardId;
});

BoardContent.displayName = 'BoardContent';

// Error Boundary
class BoardPageErrorBoundary extends React.Component<
  { boardId: string; children: React.ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { boardId: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('🚨 ERROR BOUNDARY: Component error:', error, info);
  }

  componentDidUpdate(prev: { boardId: string }) {
    if (prev.boardId !== this.props.boardId && this.state.hasError) {
      this.setState({ hasError: false, error: undefined });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <BoardErrorState
          error={this.state.error?.message || 'Unknown component error'}
        />
      );
    }
    return this.props.children;
  }
}

// BOARDS DASHBOARD COMPONENT
const BoardsDashboard = () => {
  const { boards, loading: boardsLoading } = useBoards();
  const { allTasks: myTasks, isLoading: myTasksLoading } = useUserTasks(200);
  const { allBoardTasks, isLoading: allTasksLoading } = useAllBoardTasks(500);
  const isAdmin = useIsAdmin();
  const userType = useCurrentUserType();
  const { getUser } = useGlobalUserData();
  const router = useRouter();
  const chartScrollRef = useRef<HTMLDivElement>(null);
  useLenisContainer(chartScrollRef.current);

  // RBAC task view
  const canViewAllTasks = isAdmin || ['AGENT TRAINER TL', 'IN-HOUSE TEAM TL'].includes(userType ?? '');
  const canSeeAssigneeColumn = canViewAllTasks;

  const [viewAllTasks, setViewAllTasks] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'in-progress' | 'review' | 'done'>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');

  const displayTasks = useMemo(() => {
    return !canViewAllTasks || !viewAllTasks ? myTasks : allBoardTasks;
  }, [myTasks, allBoardTasks, viewAllTasks, canViewAllTasks]);

  // ✅ Get unique assignees with their names
  const uniqueAssignees = useMemo(() => {
    const assigneeMap = new Map<string, string>();
    displayTasks.forEach(task => {
      task.assignedTo?.forEach(assigneeId => {
        if (!assigneeMap.has(assigneeId)) {
          const user = getUser(assigneeId);
          const userName = user?.name || assigneeId;
          assigneeMap.set(assigneeId, userName);
        }
      });
    });
    return Array.from(assigneeMap.entries()).map(([id, name]) => ({ id, name }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayTasks]);

  const filteredTasks = useMemo(() => {
    let filtered = [...displayTasks];
    if (priorityFilter !== 'all') {
      filtered = filtered.filter(task => task.priority === priorityFilter);
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(task => task.status === statusFilter);
    }
    if (assigneeFilter !== 'all') {
      filtered = filtered.filter(task => task.assignedTo?.includes(assigneeFilter));
    }
    return filtered;
  }, [displayTasks, priorityFilter, statusFilter, assigneeFilter]);

  const formatTaskDate = useCallback((date: any) => {
    if (!date) return '—';
    try {
      let jsDate: Date;
      if (date instanceof Date) {
        jsDate = date;
      } else if (date && typeof date === 'object' && 'toDate' in date) {
        jsDate = date.toDate();
      } else if (typeof date === 'object' && date.seconds) {
        jsDate = new Date(date.seconds * 1000);
      } else {
        jsDate = new Date(date);
      }
      if (isNaN(jsDate.getTime())) return '—';
      return jsDate.toLocaleDateString('en-US', { 
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return '—';
    }
  }, []);

  const handleTaskClick = useCallback((boardId: string, taskId: string) => {
    if (boardId && taskId) {
      router.push(`/boards?boardId=${boardId}&taskId=${taskId}`);
    }
  }, [router]);

  const handleToggle = useCallback(() => {
    setViewAllTasks(!viewAllTasks);
    setPriorityFilter('all');
    setStatusFilter('all');
    setAssigneeFilter('all');
  }, [viewAllTasks]);

  const loading = boardsLoading || (viewAllTasks ? allTasksLoading : myTasksLoading);

  if (loading) {
    return (
      <>
        <div className="bg-zinc-900/90 backdrop-blur-sm border-b border-white/10 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="h-8 w-48 bg-zinc-700/30 rounded-lg animate-pulse"></div>
              <div className="h-6 w-20 bg-zinc-700/30 rounded-full animate-pulse"></div>
            </div>
            <div className="flex gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-9 w-32 bg-zinc-700/30 rounded-lg animate-pulse"></div>
              ))}
            </div>
          </div>
        </div>
        <div className="p-6 space-y-8 relative top-[8vh]">
          <div className="bg-zinc-800/30 border border-white/10 rounded-xl p-6">
            <div className="space-y-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-14 bg-zinc-700/20 rounded-lg animate-pulse" />
              ))}
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Zinc Theme Header */}
      <motion.div 
        className="bg-zinc-900/90 backdrop-blur-sm border-b border-white/10 p-6 relative z-10"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-6">
            <motion.h1 
              className="text-2xl font-bold text-white flex items-center"
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
            >
              <motion.div
                initial={{ rotate: -90 }}
                animate={{ rotate: 0 }}
                transition={{ delay: 0.3, duration: 0.5 }}
              >
                <Folder className="w-6 h-6 mr-2" />
              </motion.div>
              {canViewAllTasks && viewAllTasks ? 'All Tasks' : 'My Tasks'}
            </motion.h1>
            <motion.span 
              className="text-sm text-white/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.5 }}
            >
              ({filteredTasks.length} tasks)
            </motion.span>
            {canViewAllTasks && (
              <motion.div 
                className="flex items-center gap-3 ml-6"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5, duration: 0.5 }}
              >
                <span className={`text-sm transition-all duration-300 ${!viewAllTasks ? 'text-white' : 'text-white/60'}`}>
                  My Tasks
                </span>
                <motion.button
                  onClick={handleToggle}
                  className="p-1 hover:bg-zinc-800/50 rounded-md transition-colors"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  {viewAllTasks ? (
                    <ToggleRight className="w-6 h-6 text-blue-400" />
                  ) : (
                    <ToggleLeft className="w-6 h-6 text-white/40" />
                  )}
                </motion.button>
                <span className={`text-sm transition-all duration-300 ${viewAllTasks ? 'text-white' : 'text-white/60'}`}>
                  All Tasks
                </span>
              </motion.div>
            )}
          </div>
          <motion.div
            className="flex items-center gap-4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
          >
            <CustomDropdown
              options={[
                { value: 'all', label: 'All Priorities' },
                { value: 'high', label: 'High Priority' },
                { value: 'medium', label: 'Medium Priority' },
                { value: 'low', label: 'Low Priority' }
              ]}
              value={priorityFilter}
              onChange={(val) => setPriorityFilter(val as any)}
              className="w-48"
            />
            <CustomDropdown
              options={[
                { value: 'all', label: 'All Status' },
                { value: 'todo', label: 'To Do' },
                { value: 'in-progress', label: 'In Progress' },
                { value: 'review', label: 'Review' },
                { value: 'done', label: 'Done' }
              ]}
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as any)}
              className="w-48"
            />
            {canSeeAssigneeColumn && uniqueAssignees.length > 0 && (
              <CustomDropdown
                options={[
                  { value: 'all', label: 'All Assignees' },
                  ...uniqueAssignees.map(({ id, name }) => ({
                    value: id,
                    label: name
                  }))
                ]}
                value={assigneeFilter}
                onChange={setAssigneeFilter}
                className="w-48"
                searchable
              />
            )}
          </motion.div>
        </div>
      </motion.div>

      {/* Content */}
      <div className="p-6 space-y-8 relative">
        <motion.div 
          className="bg-zinc-800/30 border border-white/10 rounded-xl overflow-hidden"
          style={{ height: 'calc(100vh - 8vh - 160px)' }}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <div className="h-full flex flex-col">
            {/* Table Header */}
            <div className="bg-zinc-900/50 border-b border-white/10 flex-shrink-0">
              <div className="grid grid-cols-12 gap-4 px-6 py-3">
                <div className="col-span-4 text-xs font-semibold text-white/70 uppercase tracking-wider">
                  Task
                </div>
                <div className="col-span-2 text-xs font-semibold text-white/70 uppercase tracking-wider">
                  Status
                </div>
                <div className="col-span-2 text-xs font-semibold text-white/70 uppercase tracking-wider">
                  Priority
                </div>
                {canSeeAssigneeColumn && (
                  <div className="col-span-1 text-xs font-semibold text-white/70 uppercase tracking-wider">
                    Assignee
                  </div>
                )}
                <div className={`${canSeeAssigneeColumn ? 'col-span-1' : 'col-span-2'} text-xs font-semibold text-white/70 uppercase tracking-wider`}>
                  Due Date
                </div>
                <div className={`${canSeeAssigneeColumn ? 'col-span-2' : 'col-span-2'} text-xs font-semibold text-white/70 uppercase tracking-wider`}>
                  Board
                </div>
              </div>
            </div>
            {/* Table Body */}
            <div 
              className="flex-1 overflow-y-auto"
              ref={chartScrollRef}
            >
              <style jsx>{`
                div::-webkit-scrollbar {
                  width: 6px;
                }
                div::-webkit-scrollbar-track {
                  background: #2a2a2a;
                }
                div::-webkit-scrollbar-thumb {
                  background-color: #4a4a4a;
                  border-radius: 3px;
                }
                div::-webkit-scrollbar-thumb:hover {
                  background-color: #5a5a5a;
                }
              `}</style>
              {filteredTasks.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    className="text-center py-20"
                  >
                    <div className="text-6xl mb-4 opacity-30">📋</div>
                    <h3 className="text-xl font-semibold text-white mb-2">No tasks found</h3>
                    <p className="text-white/60">Try adjusting your filters to see more tasks.</p>
                  </motion.div>
                </div>
              ) : (
                <div>
                  {filteredTasks.map((task, index) => {
                    const priorityStyle = priorityConfig[task.priority as keyof typeof priorityConfig] || priorityConfig.medium;
                    const statusStyle = statusConfig[task.status as keyof typeof statusConfig] || statusConfig.todo;
                    return (
                      <motion.div
                        key={task.id}
                        onClick={() => handleTaskClick(task.boardId, task.id)}
                        className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-white/5 hover:bg-zinc-700/20 cursor-pointer transition-all duration-300 group"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.02 }}
                      >
                        {/* Task */}
                        <div className="col-span-4">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white mb-1 group-hover:text-blue-300 transition-colors truncate">
                              {task.title || 'Untitled Task'}
                            </p>
                            {task.description && (
                              <p className="text-sm text-white/60 truncate">
                                {task.description}
                              </p>
                            )}
                          </div>
                        </div>
                        {/* Status */}
                        <div className="col-span-2 flex items-center">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${statusStyle.color}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot} mr-1.5`}></span>
                            {statusStyle.label}
                          </span>
                        </div>
                        {/* Priority */}
                        <div className="col-span-2 flex items-center">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${priorityStyle.color}`}>
                            {priorityStyle.label}
                          </span>
                        </div>
                        {/* Assignee */}
                        {canSeeAssigneeColumn && (
                          <div className="col-span-1 flex items-center">
                            <div className="flex -space-x-1">
                              {task.assignedTo?.slice(0, 2).map((assignee) => (
                                <GlobalUserAvatar
                                  key={assignee}
                                  userId={assignee}
                                  size="sm"
                                  showTooltip={true}
                                  showOnlineStatus={false}
                                  className="ring-2 ring-zinc-800"
                                />
                              ))}
                              {(task.assignedTo?.length || 0) > 2 && (
                                <div className="w-6 h-6 bg-zinc-600 text-white rounded-full text-xs font-medium flex items-center justify-center ring-2 ring-zinc-800">
                                  +{(task.assignedTo?.length || 0) - 2}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                        {/* Due Date */}
                        <div className={`${canSeeAssigneeColumn ? 'col-span-1' : 'col-span-2'} flex items-center`}>
                          <span className="text-sm text-white/70">
                            {formatTaskDate(task.dueDate)}
                          </span>
                        </div>
                        {/* Board */}
                        <div className={`${canSeeAssigneeColumn ? 'col-span-2' : 'col-span-2'} flex items-center`}>
                          <span className="text-sm text-white/70 truncate">
                            {task.boardName || 'Unknown Board'}
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
};

// MAIN PAGE EXPORT WITH CONDITIONAL RENDERING
export default function BoardsPage() {
  const searchParams = useSearchParams();
  // Support both boardId and board_id for backwards compatibility
  const boardId = searchParams.get('boardId') || searchParams.get('board_id');

  useEffect(() => {
    enableFirestoreCache().then(success => {
      if (success) {
        // Firebase cache initialized successfully
      }
    });
  }, []);

  // If boardId query parameter exists, render individual board
  if (boardId) {
    return (
      <BoardPageErrorBoundary boardId={boardId}>
        <Suspense fallback={<UnifiedBoardSkeleton />}>
          <BoardContent boardId={boardId} />
        </Suspense>
      </BoardPageErrorBoundary>
    );
  }

  // Otherwise, render boards dashboard
  return <BoardsDashboard />;
}
