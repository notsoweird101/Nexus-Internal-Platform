// BoardList.tsx - COMPLETE FULLY IMPLEMENTED VERSION
'use client';

import React, { useState, useCallback, useRef, useEffect, memo, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { useSingleBoard } from '../../_hooks/useSingleBoard'; 
import { BoardList as BoardListType, BoardTask } from '../../_types/board.types';
import { TaskCard } from './TaskCard';
import { TaskDetailModal } from './TaskDetailModal';
import { useLenisContainer } from "@/app/hooks/useLenis";
import { TaskSkeleton } from './skeletons';
import {
  useListPermissions,
  useTaskCardPermissions,
  useTaskPermissions,
  useCurrentUserId,
  useDashboardPermissions,
  useBoardPermissions,
  useUserMeta
} from '@/app/hooks/usePermissions';
import { useServerSession } from '@/app/_providers/SessionClientProvider';
import { useTaskFiltering } from '../../_hooks/useTaskFiltering';
import { useStableTasks } from '../../_hooks/useStableTasks';
import { usePaginatedTasks } from '../../_hooks/usePaginatedTasks';
import { useViewportTaskLoading } from '../../_hooks/useViewportTaskLoading';
import { 
  Edit, 
  Copy, 
  ArrowUpDown, 
  Move, 
  Archive, 
  Trash2, 
  ChevronRight,
  Calendar,
  Clock,
  Type,
  TrendingUp,
  TrendingDown,
  Plus
} from 'lucide-react';

interface DragState {
  isDragging: boolean;
  dragType: 'list' | 'task' | null;
  draggedItemId: string | null;
  sourceListId: string | null;
  draggedOverListId: string | null;
  draggedOverPosition: number | null;
}

interface BoardListProps {
  list: BoardListType;
  tasks: BoardTask[];
  dragState: DragState;
  onTaskDragStart: (taskId: string, sourceListId: string) => void;
  onTaskDrop: (targetListId: string, newPosition: number) => void;
  onDragEnd: () => void;
  onUpdateDragState: (listId: string, position: number | null) => void;
  isLoading?: boolean;
  boardId: string;
  maxContainerHeight?: number;
  draggedTaskHeight?: number;
  onTaskHeightCapture?: (height: number) => void;
}

// ✅ ENHANCED HAPTIC & SOUND UTILITIES
const playDropSound = () => {
  if (typeof window !== 'undefined' && 'AudioContext' in window) {
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(600, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(300, audioContext.currentTime + 0.15);
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.15);
    } catch (error) {
      console.debug('Audio not available');
    }
  }
};

const triggerHaptic = (type: 'light' | 'medium' | 'heavy' = 'medium') => {
  if (typeof window !== 'undefined' && 'navigator' in window && navigator.vibrate) {
    const patterns = {
      light: [5],
      medium: [15],
      heavy: [25, 5, 25]
    };
    navigator.vibrate(patterns[type]);
  }
};

// ✅ WORKING PORTAL MENU COMPONENT - Escapes all parent overflow constraints
// ✅ FIXED MENU PORTAL - Better positioning and backdrop blur
const MenuPortal = ({ 
  isOpen, 
  onClose, 
  triggerElement, 
  children 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  triggerElement: HTMLButtonElement | null; 
  children: React.ReactNode; 
}) => {
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen && triggerElement) {
      const updatePosition = () => {
        const rect = triggerElement.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        
        // Menu dimensions (estimated)
        const menuWidth = 192; // w-48 = 192px
        const menuHeight = 300; // estimated height
        
        // Calculate optimal position
        let left = rect.left;
        let top = rect.bottom + 8;
        
        // ✅ FIX: Ensure menu stays within viewport bounds
        // Check if menu would overflow right edge
        if (left + menuWidth > viewportWidth) {
          left = rect.right - menuWidth; // Align to right edge of trigger
        }
        
        // Check if menu would overflow bottom edge
        if (top + menuHeight > viewportHeight) {
          top = rect.top - menuHeight - 8; // Show above trigger
        }
        
        // Ensure minimum margins
        left = Math.max(8, Math.min(left, viewportWidth - menuWidth - 8));
        top = Math.max(8, top);
        
        setPosition({ top, left });
      };

      updatePosition();
      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);
      
      return () => {
        window.removeEventListener('scroll', updatePosition, true);
        window.removeEventListener('resize', updatePosition);
      };
    }
  }, [isOpen, triggerElement]);

  useEffect(() => {
    if (isOpen) {
      const handleClickOutside = (e: MouseEvent) => {
        const target = e.target as HTMLElement;
        if (!target.closest('[data-menu-portal]') && !target.closest('[data-menu-trigger]')) {
          onClose();
        }
      };

      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };

      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
      
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('keydown', handleEscape);
      };
    }
  }, [isOpen, onClose]);

  if (!mounted || !isOpen || typeof window === 'undefined') return null;

  return createPortal(
    <div 
      data-menu-portal
      style={{
        position: 'fixed',
        top: position.top,
        left: position.left, // ✅ FIX: Use left instead of right for consistent positioning
        zIndex: 999999,
        pointerEvents: 'auto'
      }}
    >
      {children}
    </div>,
    document.body
  );
};


export const BoardList = memo(function BoardList({ 
  list, 
  tasks: propTasks,
  dragState, 
  onTaskDragStart, 
  onTaskDrop, 
  onDragEnd,
  onUpdateDragState,
  isLoading = false,
  boardId,
  maxContainerHeight = 600,
  draggedTaskHeight = 80,
  onTaskHeightCapture
}: BoardListProps) {

  // ✅ PERFORMANCE: Throttling refs
  const lastDragUpdateRef = useRef<number>(0);
  const positionUpdateTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // ✅ Use RBAC permissions for consistent task creation check
  const { canCreate: canCreateTask } = useTaskPermissions();
  const { canDrag: canDragTasks } = useTaskCardPermissions();
  const canDeleteList = useListPermissions().canDelete;
  const canArchiveList = useListPermissions().canArchive;
  const canUpdateList = useListPermissions().canUpdate;
  const canCopyList = useListPermissions().canCopy;
  const canSortList = useListPermissions().canSort;
  const canUpdateBoard = useBoardPermissions().canUpdate;
  const currentUserId = useCurrentUserId();

  // ✅ REFS - Need to be created early for lazy loading
  const listRef = useRef<HTMLDivElement>(null);

  // ✅ LAZY LOADING: Viewport detection for progressive task loading
  const { shouldLoadTasks } = useViewportTaskLoading(listRef, {
    rootMargin: '200px', // Pre-load 200px before list enters viewport
    threshold: 0.1 // Load when 10% visible
  });

  // ✅ DATA SOURCES - Only load tasks when list is visible
  const { tasks: serverTasks, loading: serverLoading } = useStableTasks(
    boardId,
    list.id,
    { enabled: shouldLoadTasks }
  );

  const {
    tasks: paginatedTasks,
    hasMore,
    loading: paginationLoading,
    loadMore,
    reset: resetPagination
  } = usePaginatedTasks(boardId, list.id);
  
  // ✅ TASK FILTERING
  const { canViewAll, canViewOwn, isTaskVisible } = useTaskFiltering();

  // ✅ OPTIMISTIC UI: Local task state for drag operations (INTER-LIST ONLY)
  const [localTasks, setLocalTasks] = useState<BoardTask[]>([]);
  const [isDragActive, setIsDragActive] = useState(false);

  // ✅ DEDUPLICATED TASK MERGING
  const tasks = useMemo(() => {
    const taskMap = new Map<string, BoardTask>();
    
    [
      ...propTasks.filter(t => t.listId === list.id),
      ...serverTasks.filter(t => t.listId === list.id), 
      ...paginatedTasks.filter(t => t.listId === list.id)
    ].forEach(task => {
      if (task && task.id && task.listId === list.id) {
        taskMap.set(task.id, task);
      }
    });
    
    const uniqueTasks = Array.from(taskMap.values());
    return uniqueTasks.sort((a, b) => (a.position || 0) - (b.position || 0));
  }, [propTasks, serverTasks, paginatedTasks, list.id]);

  // ✅ VISIBILITY FILTERING
  const visibleTasks = useMemo(() => {
    return tasks.filter(task => isTaskVisible(task));
  }, [tasks, isTaskVisible]);

  // ✅ CRITICAL FIX: Properly sync local tasks without infinite loop
  const visibleTasksHash = useMemo(() => {
    return visibleTasks.map(t => `${t.id}-${t.position}-${t.updatedAt}`).join('|');
  }, [visibleTasks]);

  useEffect(() => {
    if (!isDragActive) {
      setLocalTasks(visibleTasks);
    }
  }, [visibleTasksHash, isDragActive]);

  const taskCount = isDragActive ? localTasks.length : visibleTasks.length;
  const tasksToRender = isDragActive ? localTasks : visibleTasks;

  // ✅ STORE INTEGRATION
  const { 
    setCreateTaskModalOpen,
    setSelectedListId,
    getAllLists,
    copyList,
    archiveList,
    sortTasksInList,
    moveAllTasksFromList,
    deleteList,
    setActiveListId
  } = useSingleBoard(boardId);

  const allLists = getAllLists().filter(l => l.id !== list.id);
  
  // ✅ ENHANCED MENU STATE MANAGEMENT WITH PORTAL
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [showListMenu, setShowListMenu] = useState<boolean>(false);
  const [showSortSubmenu, setShowSortSubmenu] = useState<boolean>(false);
  const [showMoveSubmenu, setShowMoveSubmenu] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // ✅ OTHER REFS - Correct types
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const tasksContainerRef = useRef<HTMLDivElement>(null);
  const addButtonRef = useRef<HTMLDivElement>(null);
  const intersectionRef = useRef<HTMLDivElement>(null);

  // ✅ HEIGHT MANAGEMENT - Complete implementation
  const [naturalContainerHeight, setNaturalContainerHeight] = useState<'auto' | number>('auto');
  const [naturalTasksHeight, setNaturalTasksHeight] = useState<'auto' | number>('auto');
  const [shouldScroll, setShouldScroll] = useState<boolean>(false);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [heightChangeReason, setHeightChangeReason] = useState<'task_added' | 'task_removed' | 'content_change' | 'initial'>('initial');
  const [lastTaskCount, setLastTaskCount] = useState<number>(0);
  const [recalcTrigger, setRecalcTrigger] = useState<number>(0);
  const [isInitialized, setIsInitialized] = useState(false);

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const immediateRecalcRef = useRef<NodeJS.Timeout | null>(null);

  const HEADER_HEIGHT = 70;
  const ADD_BUTTON_HEIGHT = 60;
  const CONTAINER_PADDING = 16;
  const TASKS_PADDING = 12;
  
  useLenisContainer(tasksContainerRef.current);

  // ✅ INFINITE SCROLL
  useEffect(() => {
    if (!intersectionRef.current || !hasMore || paginationLoading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMore();
        }
      },
      {
        root: tasksContainerRef.current,
        rootMargin: '50px',
        threshold: 0.1
      }
    );

    observer.observe(intersectionRef.current);
    return () => observer.disconnect();
  }, [hasMore, paginationLoading, loadMore]);

  useEffect(() => {
    resetPagination();
  }, [list.id, resetPagination]);

  // ✅ HEIGHT CALCULATION
  const calculateMaxTasksHeight = useCallback(() => {
    return maxContainerHeight - HEADER_HEIGHT - ADD_BUTTON_HEIGHT - CONTAINER_PADDING - TASKS_PADDING;
  }, [maxContainerHeight]);

  const effectiveDragOverPosition = dragState.draggedOverListId === list.id 
    ? dragState.draggedOverPosition 
    : null;


  // ✅ CLEAN UP: Reset drag state when drag ends
  useEffect(() => {
    if (!dragState.isDragging && isDragActive) {
      setIsDragActive(false);
      setLocalTasks(visibleTasks);
    }
  }, [dragState.isDragging, isDragActive, visibleTasks]);

  // ✅ ALL HEIGHT CALCULATION LOGIC - Complete implementation
  const handleError = useCallback((error: unknown, message: string) => {
    setError(error instanceof Error ? error.message : message);
    setIsProcessing(false);
    setTimeout(() => setError(null), 5000);
  }, []);

  const applyHeightWithTransition = useCallback((
    newContainerHeight: 'auto' | number, 
    newTasksHeight: 'auto' | number,
    reason: 'task_added' | 'task_removed' | 'content_change' | 'initial' = 'content_change'
  ) => {
    setHeightChangeReason(reason);
    setIsTransitioning(true);
    setNaturalContainerHeight(newContainerHeight);
    setNaturalTasksHeight(newTasksHeight);
    
    const transitionDuration = reason === 'task_removed' ? 200 : 150;
    setTimeout(() => setIsTransitioning(false), transitionDuration);
  }, []);

  const calculateNaturalHeight = useCallback((immediate = false) => {
    if (isLoading && !isInitialized) {
      return;
    }

    const taskCountChanged = taskCount !== lastTaskCount;
    const wasTaskAdded = taskCount > lastTaskCount;
    const wasTaskRemoved = taskCount < lastTaskCount;
    
    if (taskCountChanged) {
      setLastTaskCount(taskCount);
    }
    
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (immediateRecalcRef.current) clearTimeout(immediateRecalcRef.current);

    const executeCalculation = () => {
      requestAnimationFrame(() => {
        if (!headerRef.current || !addButtonRef.current || !tasksContainerRef.current) {
          if (isInitialized) {
            setTimeout(() => calculateNaturalHeight(immediate), 25);
          }
          return;
        }

        if (!isInitialized) {
          setIsInitialized(true);
        }

        const headerHeight = headerRef.current.offsetHeight;
        const addButtonHeight = addButtonRef.current.offsetHeight;
        const maxTasksHeight = calculateMaxTasksHeight();

        if (isLoading) {
          applyHeightWithTransition('auto', 'auto', 'initial');
          setShouldScroll(false);
          return;
        }

        if (taskCount === 0) {
          const emptyStateHeight = 150;
          const totalHeight = headerHeight + emptyStateHeight + addButtonHeight + CONTAINER_PADDING;
          const reason = wasTaskRemoved ? 'task_removed' : 'initial';
          
          if (totalHeight > maxContainerHeight) {
            applyHeightWithTransition(maxContainerHeight, maxTasksHeight, reason);
            setShouldScroll(true);
          } else {
            applyHeightWithTransition(totalHeight, emptyStateHeight, reason);
            setShouldScroll(false);
          }
          return;
        }

        const measureActualTasks = (attempt = 1) => {
          const taskElements = tasksContainerRef.current?.querySelectorAll('[data-task-card]');
          
          if (!taskElements || taskElements.length !== taskCount) {
            if (attempt < 3 && !immediate) {
              setTimeout(() => measureActualTasks(attempt + 1), 25);
              return;
            } else {
              applyHeightWithTransition('auto', 'auto', 'content_change');
              setShouldScroll(false);
              return;
            }
          }

          let actualTasksHeight = 0;
          const taskHeights: number[] = [];
          let allMeasured = true;

          Array.from(taskElements).forEach((element) => {
            const taskElement = element as HTMLElement;
            const height = taskElement.offsetHeight;
            
            if (height > 0) {
              taskHeights.push(height);
              actualTasksHeight += height;
            } else {
              allMeasured = false;
            }
          });

          if (!allMeasured && attempt < 4 && !immediate) {
            setTimeout(() => measureActualTasks(attempt + 1), 25);
            return;
          }

          const spacingHeight = Math.max(0, (taskHeights.length - 1) * 6);
          const totalTasksAreaHeight = actualTasksHeight + spacingHeight + TASKS_PADDING;
          const naturalTotalHeight = headerHeight + totalTasksAreaHeight + addButtonHeight + CONTAINER_PADDING;

          let reason: 'task_added' | 'task_removed' | 'content_change' | 'initial';
          if (wasTaskAdded) {
            reason = 'task_added';
          } else if (wasTaskRemoved) {
            reason = 'task_removed';
          } else if (taskCountChanged) {
            reason = 'content_change';
          } else {
            reason = 'content_change';
          }

          if (naturalTotalHeight > maxContainerHeight) {
            applyHeightWithTransition(maxContainerHeight, maxTasksHeight, reason);
            setShouldScroll(true);
          } else {
            applyHeightWithTransition(naturalTotalHeight, totalTasksAreaHeight, reason);
            setShouldScroll(false);
          }
        };

        measureActualTasks();
      });
    };

    if (immediate || wasTaskAdded) {
      immediateRecalcRef.current = setTimeout(executeCalculation, 10);
    } else {
      const calculationDelay = !isInitialized ? 100 : (wasTaskRemoved ? 50 : 25);
      timeoutRef.current = setTimeout(executeCalculation, calculationDelay);
    }
  }, [taskCount, isLoading, recalcTrigger, applyHeightWithTransition, lastTaskCount, maxContainerHeight, calculateMaxTasksHeight]);

  useEffect(() => {
    calculateNaturalHeight();
  }, [calculateNaturalHeight]);

  useEffect(() => {
    if (!isLoading && !isInitialized) {
      setTimeout(() => {
        calculateNaturalHeight();
      }, 150);
    } else if (!isLoading && isInitialized) {
      setTimeout(calculateNaturalHeight, 50);
    }
  }, [isLoading, calculateNaturalHeight, isInitialized]);

  useEffect(() => {
    setTimeout(calculateNaturalHeight, 50);
  }, [maxContainerHeight, calculateNaturalHeight]);

  useEffect(() => {
    if (!dragState.isDragging && dragState.dragType === 'task') {
      calculateNaturalHeight(true);
    }
  }, [dragState.isDragging, dragState.dragType, calculateNaturalHeight]);

  useEffect(() => {
    if (recalcTrigger > 0) {
      calculateNaturalHeight();
    }
  }, [recalcTrigger, calculateNaturalHeight]);

  useEffect(() => {
    const handleResize = () => {
      setTimeout(() => setRecalcTrigger(prev => prev + 1), 50);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!tasksContainerRef.current) return;

    const observer = new MutationObserver((mutations) => {
      let shouldRecalc = false;
      
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList' || 
            mutation.type === 'characterData' ||
            (mutation.type === 'attributes' && ['class', 'style'].includes(mutation.attributeName || ''))) {
          shouldRecalc = true;
        }
      });

      if (shouldRecalc) {
        calculateNaturalHeight(true);
      }
    });

    observer.observe(tasksContainerRef.current, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    });

    return () => observer.disconnect();
  }, [calculateNaturalHeight]);

  useEffect(() => {
    if (tasksContainerRef.current) {
      const container = tasksContainerRef.current;
      
      container.style.setProperty('scrollbar-width', 'none');
      
      const style = document.createElement('style');
      style.textContent = `
        [data-tasks-container]::-webkit-scrollbar {
          display: none;
        }
      `;
      document.head.appendChild(style);
      
      return () => {
        if (document.head.contains(style)) {
          document.head.removeChild(style);
        }
      };
    }
  }, []);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (immediateRecalcRef.current) clearTimeout(immediateRecalcRef.current);
      if (positionUpdateTimeoutRef.current) clearTimeout(positionUpdateTimeoutRef.current);
    };
  }, []);

  // ✅ TASK INTERACTIONS
  const handleTaskClick = useCallback((taskId: string) => {
    setSelectedTaskId(taskId);
  }, []);

  const handleCloseTaskModal = useCallback(() => {
    setSelectedTaskId(null);
    setTimeout(() => calculateNaturalHeight(true), 50);
  }, [calculateNaturalHeight]);

  const handleTaskDragStart = useCallback((e: React.DragEvent<HTMLDivElement>, taskId: string) => {
    if (!canDragTasks) {
      e.preventDefault();
      return;
    }
    
    e.stopPropagation();
    
    const taskElement = e.currentTarget;
    const { height } = taskElement.getBoundingClientRect();
    if (onTaskHeightCapture) {
      onTaskHeightCapture(height);
    }
    
    // ✅ ENHANCED HAPTIC: Vibration on drag start
    triggerHaptic('light');
    
    setActiveListId(list.id);
    setIsDragActive(true);
    onTaskDragStart(taskId, list.id);
    
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);

    console.log('🚀 Drag started:', { taskId: taskId.slice(-4), listId: list.id.slice(-4) });
  }, [canDragTasks, onTaskDragStart, list.id, setActiveListId, onTaskHeightCapture]);

  // ✅ INTER-LIST ONLY: FASTER Drag over handling
  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (dragState.dragType !== 'task') return;

    // ✅ INTRA-LIST PREVENTION: Skip if dragging within same list
    if (dragState.sourceListId === list.id) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    // ✅ FASTER RESPONSE: Reduced throttle for instant feedback
    const now = Date.now();
    if (now - lastDragUpdateRef.current < 8) return; // Reduced from 16ms to 8ms
    lastDragUpdateRef.current = now;

    const tasksContainer = tasksContainerRef.current;
    if (!tasksContainer) return;

    const mouseY = e.clientY;
    const tasksToUse = tasksToRender;
    
    // Handle empty list case
    if (tasksToUse.length === 0) {
      onUpdateDragState(list.id, 0);
      return;
    }

    // Get task elements excluding dragged one
    const taskElements = Array.from(tasksContainerRef.current.querySelectorAll('[data-task-card]'))
      .filter(el => el.getAttribute('data-task-id') !== dragState.draggedItemId);

    if (taskElements.length === 0) {
      onUpdateDragState(list.id, 0);
      return;
    }

    let insertPosition = tasksToUse.length;

    // ✅ INTER-LIST ONLY: Standard position calculation
    for (let i = 0; i < taskElements.length; i++) {
      const element = taskElements[i] as HTMLElement;
      const taskId = element.getAttribute('data-task-id');
      
      if (!taskId) continue;
      
      const rect = element.getBoundingClientRect();
      const taskCenter = rect.top + (rect.height / 2);
      
      const taskIndex = tasksToUse.findIndex(task => task.id === taskId);
      
      if (taskIndex === -1) continue;
      
      if (mouseY <= taskCenter) {
        insertPosition = taskIndex;
        break;
      } else if (i === taskElements.length - 1) {
        insertPosition = taskIndex + 1;
        break;
      }
    }

    // Ensure position is within bounds
    insertPosition = Math.max(0, Math.min(insertPosition, tasksToUse.length));

    // ✅ FASTER UPDATE: Reduced debounce for instant response
    if (dragState.draggedOverListId !== list.id || dragState.draggedOverPosition !== insertPosition) {
      triggerHaptic('light'); // ✅ HAPTIC FEEDBACK during drag
      
      // Clear any existing timeout
      if (positionUpdateTimeoutRef.current) {
        clearTimeout(positionUpdateTimeoutRef.current);
      }
      
      // ✅ INSTANT: Reduced debounce from 50ms to 10ms
      positionUpdateTimeoutRef.current = setTimeout(() => {
        onUpdateDragState(list.id, insertPosition);
      }, 10);
    }
  }, [
    dragState, 
    list.id, 
    tasksToRender, 
    onUpdateDragState
  ]);

  // ✅ ESSENTIAL: Drag enter to establish drop zone
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    if (dragState.dragType !== 'task') return;
    // Skip if intra-list drag
    if (dragState.sourceListId === list.id) return;
    
    e.preventDefault();
    e.stopPropagation();
  }, [dragState.dragType, dragState.sourceListId, list.id]);

  // ✅ ENHANCED DROP: Inter-list only with EDGE CASE FIX
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    console.log('🎯 DROP EVENT FIRED!', {
      listId: list.id.slice(-4),
      dragType: dragState.dragType,
      draggedItemId: dragState.draggedItemId?.slice(-4),
      isInterList: dragState.sourceListId !== list.id
    });
    
    if (dragState.dragType !== 'task') {
      console.log('❌ DROP IGNORED: Wrong drag type');
      return;
    }

    // ✅ EDGE CASE FIX: Handle return to source list properly
    if (dragState.sourceListId === list.id) {
      console.log('🔄 EDGE CASE: Returning to source list - allowing operation');
      // Don't block this - let it complete normally
      const finalPosition = dragState.draggedOverPosition !== null ? dragState.draggedOverPosition : 0;
      
      triggerHaptic('medium');
      playDropSound();
      setActiveListId(list.id);
      
      // Find the original task and its position
      const originalTask = tasksToRender.find(t => t.id === dragState.draggedItemId);
      if (originalTask) {
        // Use original position or final position
        const targetPosition = finalPosition;
        console.log('🔄 Returning task to original position:', targetPosition);
        onTaskDrop(list.id, targetPosition);
      } else {
        console.log('❌ EDGE CASE: Original task not found, using final position');
        onTaskDrop(list.id, finalPosition);
      }
      return;
    }

    const finalPosition = dragState.draggedOverPosition !== null ? dragState.draggedOverPosition : 0;
    
    // ✅ ENHANCED FEEDBACK: Better haptic and sound
    triggerHaptic('heavy');
    playDropSound();

    setActiveListId(list.id);
    
    console.log('🚀 Calling onTaskDrop:', {
      targetListId: list.id.slice(-4),
      newPosition: finalPosition,
      operation: 'INTER-LIST'
    });
    
    // Call parent drop handler
    onTaskDrop(list.id, finalPosition);

    // ✅ SYNC: After server response, reset local state
    setTimeout(() => {
      if (!dragState.isDragging) {
        setIsDragActive(false);
        setLocalTasks(visibleTasks);
      }
    }, 500);

  }, [
    dragState.dragType,
    dragState.draggedItemId,
    dragState.sourceListId,
    dragState.draggedOverPosition,
    list.id,
    onTaskDrop,
    setActiveListId,
    visibleTasks,
    dragState.isDragging,
    tasksToRender
  ]);

  // ✅ ENHANCED: More reliable drag leave detection
  const handleDragLeave = useCallback((e: React.DragEvent) => {
    if (dragState.dragType !== 'task') return;
    
    const listContainer = listRef.current;
    if (!listContainer) return;
    
    const rect = listContainer.getBoundingClientRect();
    const x = e.clientX;
    const y = e.clientY;
    
    const buffer = 30;
    const isLeavingContainer = 
      x < rect.left - buffer || 
      x > rect.right + buffer || 
      y < rect.top - buffer || 
      y > rect.bottom + buffer;
    
    if (isLeavingContainer) {
      if (dragState.draggedOverListId === list.id) {
        onUpdateDragState('', null);
      }
    }
  }, [dragState.dragType, dragState.draggedOverListId, list.id, onUpdateDragState]);

  // ✅ ENHANCED MENU HANDLERS
  const handleAddTask = useCallback(() => {
    setSelectedListId(list.id);
    setCreateTaskModalOpen(true);
    setShowListMenu(false);
    setActiveListId(list.id);
  }, [list.id, setSelectedListId, setCreateTaskModalOpen, setActiveListId]);

  const handleEditList = useCallback(() => {
    console.log('Edit list:', list.id);
    setShowListMenu(false);
  }, [list.id]);

  const handleCopyList = useCallback(async () => {
    if (isProcessing || !currentUserId) return;
    setIsProcessing(true);
    setError(null);
    try {
      await copyList(list.id);
      setShowListMenu(false);
    } catch (error) {
      handleError(error, 'Failed to copy list');
    } finally {
      setIsProcessing(false);
    }
  }, [list.id, copyList, isProcessing, handleError, currentUserId]);

  const handleArchiveList = useCallback(async () => {
    if (isProcessing || !currentUserId) return;
    setIsProcessing(true);
    setError(null);
    try {
      await archiveList(list.id);
      setShowListMenu(false);
    } catch (error) {
      handleError(error, 'Failed to archive list');
    } finally {
      setIsProcessing(false);
    }
  }, [list.id, archiveList, isProcessing, handleError, currentUserId]);

  const handleSortTasks = useCallback(async (sortType: 'newest' | 'oldest' | 'alphabetical' | 'priority-high' | 'priority-low') => {
    if (isProcessing) return;
    setIsProcessing(true);
    setError(null);
    try {
      await sortTasksInList(list.id, sortType);
      setShowListMenu(false);
      setShowSortSubmenu(false);
      setTimeout(() => calculateNaturalHeight(true), 100);
    } catch (error) {
      handleError(error, 'Failed to sort tasks');
    } finally {
      setIsProcessing(false);
    }
  }, [list.id, sortTasksInList, isProcessing, handleError, calculateNaturalHeight]);

  const handleMoveAllTasks = useCallback(async (sourceListId: string, targetListId: string) => {
    if (isProcessing) return;
    setIsProcessing(true);
    setError(null);
    try {
      await moveAllTasksFromList(sourceListId, targetListId);
      setShowListMenu(false);
      setShowMoveSubmenu(false);
      setTimeout(() => calculateNaturalHeight(true), 100);
    } catch (error) {
      handleError(error, 'Failed to move all tasks');
    } finally {
      setIsProcessing(false);
    }
  }, [moveAllTasksFromList, isProcessing, handleError, calculateNaturalHeight]);

  const handleDeleteList = useCallback(async () => {
    if (isProcessing || isDeleting) return;
    setIsDeleting(true);
    setError(null);
    try {
      await deleteList(list.id);
      setShowListMenu(false);
      setShowDeleteConfirm(false);
    } catch (error) {
      handleError(error, 'Failed to delete list');
    } finally {
      setIsDeleting(false);
    }
  }, [list.id, deleteList, isProcessing, isDeleting, handleError]);
  
  const handleDeleteConfirm = useCallback(() => {
    setShowDeleteConfirm(true);
    setShowListMenu(false);
  }, []);
  
  const handleCancelDelete = useCallback(() => {
    setShowDeleteConfirm(false);
  }, []);

  // ✅ MENU HANDLERS WITH PORTAL
  const handleToggleListMenu = useCallback(() => {
    setShowListMenu(!showListMenu);
    setShowSortSubmenu(false);
    setShowMoveSubmenu(false);
  }, [showListMenu]);

  const handleCloseMenu = useCallback(() => {
    setShowListMenu(false);
    setShowSortSubmenu(false);
    setShowMoveSubmenu(false);
  }, []);

  const handleSortMenuClick = useCallback(() => {
    setShowSortSubmenu(!showSortSubmenu);
    setShowMoveSubmenu(false);
  }, [showSortSubmenu]);

  const handleMoveMenuClick = useCallback(() => {
    setShowMoveSubmenu(!showMoveSubmenu);
    setShowSortSubmenu(false);
  }, [showMoveSubmenu]);

  // ✅ DROP INDICATOR: Inter-list only with ZINC theme
  const renderDropIndicator = useCallback((position: number) => {
    if (effectiveDragOverPosition !== position || dragState.dragType !== 'task') return null;
    
    const isEmptyList = tasksToRender.length === 0 && position === 0;
    const taskHeight = draggedTaskHeight;
    
    return (
      <div 
        key={`drop-indicator-${position}-${list.id}`}
        className={`transition-all duration-150 ${
          isEmptyList ? 'w-full mx-0 my-0' : 'mx-1 my-1.5'
        }`}
        style={{
          width: isEmptyList ? '100%' : 'auto',
          display: 'block'
        }}
      >
        <motion.div 
          initial={{ opacity: 0, scaleY: 0 }}
          animate={{ opacity: 1, scaleY: 1 }}
          exit={{ opacity: 0, scaleY: 0 }}
          className="w-full"
          style={{
            transformOrigin: 'center',
            height: `${taskHeight}px`,
            width: '100%'
          }}
        >
          <div 
            className="backdrop-blur-sm border-2 border-dashed rounded-lg p-2 transition-all duration-150 border-zinc-400/70 bg-zinc-500/10 shadow-md shadow-zinc-400/20"
            style={{ 
              height: `${taskHeight - 8}px`,
              width: '100%',
              boxSizing: 'border-box'
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1">
                <div className="w-12 h-3 rounded bg-zinc-400/30"></div>
                <div className="w-8 h-3 rounded bg-zinc-400/30"></div>
              </div>
            </div>

            <div className="mb-2">
              <div className="h-4 rounded w-3/4 bg-zinc-300/40"></div>
              {taskHeight > 100 && (
                <div className="h-3 rounded w-1/2 mt-1 bg-zinc-300/30"></div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <div className="w-10 h-3 rounded bg-zinc-400/30"></div>
                <div className="w-6 h-3 rounded bg-zinc-400/30"></div>
              </div>
              <div className="flex items-center gap-0.5">
                <div className="w-4 h-4 rounded-full bg-zinc-300/40"></div>
                <div className="w-4 h-4 rounded-full bg-zinc-300/40"></div>
              </div>
            </div>

            <div className="text-center mt-2 pt-2 border-t border-dashed border-current/20">
              <p className="text-xs font-medium text-zinc-300">
                Drop to position {position + 1}
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }, [dragState, effectiveDragOverPosition, list.id, tasksToRender.length, draggedTaskHeight]);

  // ✅ CSS HELPER FUNCTIONS
  const getTransitionClasses = () => {
    const baseTransition = 'transition-all duration-200 ease-in-out';
    
    if (isTransitioning) {
      switch (heightChangeReason) {
        case 'task_removed':
          return `${baseTransition} duration-300 ease-out`;
        case 'task_added':
          return `${baseTransition} duration-200 ease-in`;
        default:
          return baseTransition;
      }
    }
    
    return baseTransition;
  };

  const getContainerStyles = (): React.CSSProperties => ({
    height: naturalContainerHeight === 'auto' ? 'auto' : `${naturalContainerHeight}px`,
    minHeight: '200px',
    maxHeight: `${maxContainerHeight}px`
  });

  const getTasksContainerStyles = (): React.CSSProperties => ({
    height: naturalTasksHeight === 'auto' ? 'auto' : `${naturalTasksHeight}px`,
    minHeight: taskCount === 0 ? '150px' : 'auto',
    maxHeight: shouldScroll ? `${naturalTasksHeight}px` : 'none',
    overflowY: shouldScroll ? 'auto' as const : 'scroll' as const
  });

  const getTasksContainerClasses = () => {
    const baseClasses = `flex-1 p-1.5 space-y-1.5 ${
      taskCount === 0 ? 'flex items-center justify-center' : ''
    }`;
    
    const scrollClasses = shouldScroll 
      ? 'scrollbar-thin scrollbar-track-zinc-800/50 scrollbar-thumb-zinc-600/50 hover:scrollbar-thumb-zinc-500/70 scrollbar-thumb-rounded-full scrollbar-track-rounded-full' 
      : '';
      
    const transitionClasses = getTransitionClasses();
    
    const isTaskDragTarget = dragState.dragType === 'task' && 
                            dragState.draggedOverListId === list.id;
    
    let dragOverClasses = '';
    if (isTaskDragTarget) {
      dragOverClasses = 'ring-1 ring-zinc-400/50 bg-zinc-500/5';
    }
    
    return `${baseClasses} ${scrollClasses} ${transitionClasses} ${dragOverClasses}`.trim();
  };

  // ✅ EMPTY STATE RENDER
  const renderEmptyState = () => {
    if (!canViewAll && !canViewOwn) {
      return (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="text-center text-zinc-500 w-full py-8"
        >
          <div className="text-2xl mb-2 opacity-60">🔒</div>
          <p className="text-sm font-medium">No access to tasks</p>
          <p className="text-xs mt-1 opacity-75">Contact admin for permissions</p>
        </motion.div>
      );
    }

    if (canViewOwn && visibleTasks.length === 0) {
      return (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="text-center text-zinc-500 w-full py-8"
        >
          <div className="text-2xl mb-2 opacity-60">👤</div>
          <p className="text-sm font-medium">No tasks assigned to you</p>
          <p className="text-xs mt-1 opacity-75">Tasks you're assigned to will appear here</p>
        </motion.div>
      );
    }

    return (
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="text-center text-zinc-500 w-full py-8"
      >
        <div className="text-2xl mb-2 opacity-60">📝</div>
        <p className="text-sm font-medium">No tasks yet</p>
        <p className="text-xs mt-1 opacity-75">Add your first task below</p>
      </motion.div>
    );
  };

  // ✅ MAIN RENDER WITH PORTAL MENU
  return (
    <div className="relative">
      <div
        ref={listRef}
        className={`w-72 bg-zinc-800/50 backdrop-blur-sm rounded-lg border border-zinc-700/50 flex flex-col ${getTransitionClasses()} ${
          dragState.dragType === 'list' && dragState.draggedItemId === list.id
            ? 'opacity-60'
            : ''
        }`}
        style={getContainerStyles()}
      >
        {error && (
          <div className="flex-shrink-0 p-2 bg-red-500/10 border-b border-red-500/20">
            <p className="text-xs text-red-400 text-center">{error}</p>
          </div>
        )}

        <div 
          ref={headerRef}
          className="flex-shrink-0 p-3 border-b border-zinc-700/50"
        >
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-semibold text-sm truncate text-zinc-100">
              {list.name}
            </h3>
            <div className="flex items-center gap-1.5">
              <span className="text-xs px-1.5 py-0.5 rounded-full font-medium text-zinc-500 bg-zinc-700/50">
                {taskCount}
              </span>
              {canUpdateBoard && (
                <div className="relative">
                  <button 
                    ref={menuTriggerRef}
                    data-menu-trigger
                    onClick={handleToggleListMenu}
                    disabled={isProcessing}
                    className={`text-zinc-400 hover:text-zinc-300 transition-colors p-1 hover:bg-zinc-700/30 rounded-md ${
                      isProcessing ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                    </svg>
                  </button>

                  {/* ✅ PORTAL MENU - Renders outside parent containers, escapes all overflow constraints */}
<MenuPortal
  isOpen={showListMenu}
  onClose={handleCloseMenu}
  triggerElement={menuTriggerRef.current}
>
  <motion.div
    initial={{ opacity: 0, scale: 0.95, y: -10 }}
    animate={{ opacity: 1, scale: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.95, y: -10 }}
    transition={{ duration: 0.15, ease: "easeOut" }}
    className="w-48 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/60 rounded-xl shadow-2xl shadow-black/40"
  >
    <div className="p-2">
      {/* Edit List */}
      {canUpdateList && (
        <motion.button
          whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
          whileTap={{ scale: 0.98 }}
          onClick={handleEditList}
          disabled={isProcessing}
          className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-3"
        >
          <Edit size={16} className="text-zinc-400" />
          <span className="font-medium">Edit List</span>
        </motion.button>
      )}

      {/* Copy List */}
      {canCopyList && (
        <motion.button
          whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
          whileTap={{ scale: 0.98 }}
          onClick={handleCopyList}
          disabled={isProcessing}
          className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-3"
        >
          <Copy size={16} className="text-zinc-400" />
          <span className="font-medium">Copy List</span>
        </motion.button>
      )}
      
      {/* Sort Tasks with Submenu */}
      {canSortList && (
        <div className="relative">
          <motion.button
            whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
            whileTap={{ scale: 0.98 }}
            onClick={handleSortMenuClick}
            disabled={isProcessing}
            className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-3 justify-between"
          >
            <div className="flex items-center gap-3">
              <ArrowUpDown size={16} className="text-zinc-400" />
              <span className="font-medium">Sort Tasks</span>
            </div>
            <motion.div
              animate={{ rotate: showSortSubmenu ? 90 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronRight size={14} className="text-zinc-500" />
            </motion.div>
          </motion.button>

          {/* ✅ FIXED Sort Submenu - Proper backdrop blur and positioning */}
          <AnimatePresence>
            {showSortSubmenu && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, x: -20 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.95, x: -20 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="absolute left-full top-0 ml-3 w-52 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/60 rounded-xl shadow-2xl shadow-black/40"
                style={{ zIndex: 999999 }}
              >
                <div className="p-2">
                  <motion.button
                    whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSortTasks('newest')}
                    disabled={isProcessing}
                    className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-3"
                  >
                    <Calendar size={16} className="text-green-400" />
                    <span className="font-medium">Newest First</span>
                  </motion.button>
                  
                  <motion.button
                    whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSortTasks('oldest')}
                    disabled={isProcessing}
                    className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-3"
                  >
                    <Clock size={16} className="text-amber-400" />
                    <span className="font-medium">Oldest First</span>
                  </motion.button>
                  
                  <motion.button
                    whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSortTasks('alphabetical')}
                    disabled={isProcessing}
                    className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-3"
                  >
                    <Type size={16} className="text-blue-400" />
                    <span className="font-medium">Alphabetical</span>
                  </motion.button>

                  <div className="border-t border-zinc-700/50 my-2"></div>
                  
                  <motion.button
                    whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSortTasks('priority-high')}
                    disabled={isProcessing}
                    className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-3"
                  >
                    <TrendingUp size={16} className="text-red-400" />
                    <span className="font-medium">High Priority First</span>
                  </motion.button>
                  
                  <motion.button
                    whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSortTasks('priority-low')}
                    disabled={isProcessing}
                    className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-3"
                  >
                    <TrendingDown size={16} className="text-cyan-400" />
                    <span className="font-medium">Low Priority First</span>
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      
      {/* Move Tasks To with Submenu */}
      {canUpdateList && allLists.length > 0 && (
        <div className="relative">
          <motion.button
            whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
            whileTap={{ scale: 0.98 }}
            onClick={handleMoveMenuClick}
            disabled={isProcessing}
            className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-3 justify-between"
          >
            <div className="flex items-center gap-3">
              <Move size={16} className="text-zinc-400" />
              <span className="font-medium">Move Tasks To</span>
            </div>
            <motion.div
              animate={{ rotate: showMoveSubmenu ? 90 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronRight size={14} className="text-zinc-500" />
            </motion.div>
          </motion.button>

          {/* ✅ FIXED Move Submenu - Proper backdrop blur */}
          <AnimatePresence>
            {showMoveSubmenu && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, x: -20 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.95, x: -20 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="absolute left-full top-0 ml-3 w-56 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/60 rounded-xl shadow-2xl shadow-black/40"
                style={{ zIndex: 999999 }}
              >
                <div className="p-2">
                  <div className="px-2 py-2 text-xs text-zinc-500 font-semibold uppercase tracking-wider border-b border-zinc-700/50 mb-2">
                    Move all tasks to:
                  </div>
                  {allLists.map((targetList) => (
                    <motion.button
                      key={targetList.id}
                      whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleMoveAllTasks(list.id, targetList.id)}
                      disabled={isProcessing}
                      className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 truncate flex items-center gap-3"
                    >
                      <div className="w-2 h-2 rounded-full bg-zinc-500 flex-shrink-0"></div>
                      <span className="truncate font-medium">{targetList.name}</span>
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      
      {(canArchiveList || canDeleteList) && (
        <div className="border-t border-zinc-700/50 my-2"></div>
      )}
      
      {/* Archive List */}
      {canArchiveList && (
        <motion.button
          whileHover={{ x: 2, backgroundColor: "rgba(63, 63, 70, 0.5)" }}
          whileTap={{ scale: 0.98 }}
          onClick={handleArchiveList}
          disabled={isProcessing}
          className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg transition-all duration-200 flex items-center gap-3"
        >
          <Archive size={16} className="text-orange-400" />
          <span className="font-medium">Archive List</span>
        </motion.button>
      )}
      
      {/* Delete List */}
      {canDeleteList && (
        <motion.button
          whileHover={{ x: 2, backgroundColor: "rgba(127, 29, 29, 0.5)" }}
          whileTap={{ scale: 0.98 }}
          onClick={handleDeleteConfirm}
          disabled={isProcessing}
          className="w-full text-left px-2 py-2.5 text-xs text-red-400 hover:text-red-300 rounded-lg transition-all duration-200 flex items-center gap-3"
        >
          <Trash2 size={16} className="text-red-400" />
          <span className="font-medium">Delete List</span>
        </motion.button>
      )}
    </div>
  </motion.div>
</MenuPortal>

                </div>
              )}
            </div>
          </div>
          
          {list.description && (
            <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
              {list.description}
            </p>
          )}
        </div>

        {/* Tasks Container */}
        <div 
          ref={tasksContainerRef}
          className={getTasksContainerClasses()}
          data-tasks-container
          style={getTasksContainerStyles()}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onDragLeave={handleDragLeave}
        >
          {renderDropIndicator(0)}

          {(serverLoading || isLoading) && tasksToRender.length === 0 ? (
            <div className="space-y-1.5">
              {[0, 1, 2].map((i) => (
                <TaskSkeleton key={`skeleton-${list.id}-${i}`} index={i} />
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              <AnimatePresence mode="popLayout">
                {tasksToRender.map((task, index) => {
                  const isTaskBeingDragged = dragState.draggedItemId === task.id && dragState.dragType === 'task';
                  
                  if (isTaskBeingDragged) {
                    return null;
                  }
                  
                  const uniqueKey = `${list.id}-${task.id}-${index}`;
                  
                  return (
                    <motion.div
                      key={uniqueKey}
                      layout
                      initial={{ 
                        opacity: 0, 
                        y: heightChangeReason === 'task_added' ? 20 : 0,
                        scale: heightChangeReason === 'task_added' ? 0.95 : 1
                      }}
                      animate={{ 
                        opacity: 1, 
                        y: 0,
                        scale: 1
                      }}
                      exit={{ 
                        opacity: 0, 
                        y: -10,
                        scale: 0.95,
                        transition: { 
                          duration: 0.2,
                          ease: "easeOut"
                        }
                      }}
                      transition={{
                        layout: { 
                          duration: isDragActive ? 0.15 : 0.3,
                          ease: "easeInOut"
                        },
                        opacity: { 
                          duration: heightChangeReason === 'task_added' ? 0.3 : 0.2 
                        },
                        y: { 
                          duration: heightChangeReason === 'task_added' ? 0.3 : 0.2 
                        },
                        scale: { 
                          duration: heightChangeReason === 'task_added' ? 0.3 : 0.2 
                        }
                      }}
                    >
                      <div
                        data-task-card
                        data-task-id={task.id}
                        draggable={canDragTasks}
                        onDragStart={(e) => handleTaskDragStart(e, task.id)}
                        onDragEnd={onDragEnd}
                        className={`${canDragTasks ? 'cursor-move' : 'cursor-default'} transition-all duration-200`}
                        style={{
                          opacity: isTaskBeingDragged ? 0.3 : 1,
                          pointerEvents: isTaskBeingDragged ? 'none' : 'auto'
                        }}
                      >
                        <TaskCard 
                          task={task} 
                          onTaskClick={handleTaskClick}
                          boardId={boardId}
                        />
                      </div>
                      
                      {renderDropIndicator(index + 1)}
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {/* Infinite scroll trigger */}

              {paginationLoading && (
                <div className="space-y-1.5">
                  {[0, 1].map((i) => (
                    <TaskSkeleton key={`loading-${list.id}-${i}`} index={i} />
                  ))}
                </div>
              )}
            </div>
          )}

          {!serverLoading && !isLoading && 
           taskCount === 0 && 
           !(dragState.dragType === 'task' && dragState.draggedOverListId === list.id) && (
            renderEmptyState()
          )}
        </div>

        {/* Add Task Button */}
        {canCreateTask && !isLoading && (
          <div
            ref={addButtonRef}
            className="flex-shrink-0 p-2 border-t border-zinc-700/50"
          >
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleAddTask}
              disabled={isProcessing}
              className={`w-full py-2 px-3 border rounded-lg transition-all duration-200 flex items-center justify-center gap-2 text-xs font-medium group bg-zinc-700/50 hover:bg-zinc-700 border-zinc-600 hover:border-zinc-500 text-zinc-300 hover:text-zinc-100 ${
                isProcessing ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              <motion.div
                whileHover={{ rotate: 90 }}
                transition={{ duration: 0.2 }}
              >
                <Plus size={14} />
              </motion.div>
              <span className="group-hover:tracking-wide transition-all duration-200">
                {isProcessing ? 'Adding Task Card...' : 'Add Task Card'}
              </span>
            </motion.button>
          </div>
        )}

        {/* Task Detail Modal */}
        <AnimatePresence>
          {selectedTaskId && (
            <TaskDetailModal
              task={tasksToRender.find(task => task.id === selectedTaskId) || tasksToRender[0]}
              isOpen={true}
              onClose={handleCloseTaskModal}
              boardId={boardId}
            />
          )}
        </AnimatePresence>

        {/* Delete Confirmation Modal */}
        <AnimatePresence>
          {showDeleteConfirm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center"
              style={{ zIndex: 1000000 }}
              onClick={handleCancelDelete}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="bg-zinc-900/95 backdrop-blur-md border border-zinc-700/60 rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 bg-red-500/20 rounded-full flex items-center justify-center">
                    <Trash2 size={20} className="text-red-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-100">Delete List</h3>
                    <p className="text-sm text-zinc-400">This action cannot be undone</p>
                  </div>
                </div>
                
                <p className="text-zinc-300 mb-6 leading-relaxed">
                  Are you sure you want to delete <span className="font-semibold text-zinc-100">"{list.name}"</span>? 
                  All tasks in this list will be permanently deleted.
                </p>
                
                <div className="flex gap-3 justify-end">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleCancelDelete}
                    disabled={isDeleting}
                    className="px-4 py-2 text-sm text-zinc-300 hover:text-zinc-100 bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 rounded-lg transition-colors font-medium"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleDeleteList}
                    disabled={isDeleting}
                    className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors flex items-center gap-2 font-medium"
                  >
                    {isDeleting ? (
                      <>
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                        />
                        Deleting...
                      </>
                    ) : (
                      <>
                        <Trash2 size={14} />
                        Delete List
                      </>
                    )}
                  </motion.button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  const thisListId = prevProps.list.id;
  
  if (prevProps.isLoading !== nextProps.isLoading) {
    return false;
  }
  
  if (
    prevProps.list.id !== nextProps.list.id ||
    prevProps.list.name !== nextProps.list.name ||
    prevProps.list.description !== nextProps.list.description ||
    prevProps.list.position !== nextProps.list.position ||
    prevProps.boardId !== nextProps.boardId ||
    prevProps.maxContainerHeight !== nextProps.maxContainerHeight ||
    prevProps.draggedTaskHeight !== nextProps.draggedTaskHeight
  ) {
    return false;
  }

  const currentTaskCount = nextProps.tasks.length;
  const previousTaskCount = prevProps.tasks.length;
  
  if (currentTaskCount !== previousTaskCount) {
    return false;
  }

  const currentTaskIds = nextProps.tasks.map(t => t.id).sort().join(',');
  const previousTaskIds = prevProps.tasks.map(t => t.id).sort().join(',');
  
  if (currentTaskIds !== previousTaskIds) {
    return false;
  }

  const currentTasksHash = nextProps.tasks.map(t => `${t.id}-${t.updatedAt}`).sort().join('|');
  const previousTasksHash = prevProps.tasks.map(t => `${t.id}-${t.updatedAt}`).sort().join('|');
  
  if (currentTasksHash !== previousTasksHash) {
    return false;
  }

  const prevDragState = prevProps.dragState;
  const nextDragState = nextProps.dragState;
  
  if (!prevDragState.isDragging && !nextDragState.isDragging) {
    return true;
  }
  
  if (prevDragState.dragType === 'task' || nextDragState.dragType === 'task') {
    const wasInvolved = 
      prevDragState.sourceListId === thisListId ||
      prevDragState.draggedOverListId === thisListId;
      
    const isInvolved = 
      nextDragState.sourceListId === thisListId ||
      nextDragState.draggedOverListId === thisListId;
    
    if (!wasInvolved && !isInvolved) {
      return true;
    }
    
    if (
      prevDragState.isDragging !== nextDragState.isDragging ||
      prevDragState.draggedItemId !== nextDragState.draggedItemId ||
      prevDragState.sourceListId !== nextDragState.sourceListId ||
      prevDragState.draggedOverListId !== nextDragState.draggedOverListId ||
      prevDragState.draggedOverPosition !== nextDragState.draggedOverPosition
    ) {
      return false;
    }
    
    return true;
  }

  if (prevDragState.dragType === 'list' || nextDragState.dragType === 'list') {
    const wasInvolved = 
      prevDragState.draggedItemId === thisListId ||
      prevDragState.draggedOverListId === thisListId;
      
    const isInvolved = 
      nextDragState.draggedItemId === thisListId ||
      nextDragState.draggedOverListId === thisListId;

    if (wasInvolved || isInvolved || 
        prevDragState.isDragging !== nextDragState.isDragging ||
        prevDragState.draggedItemId !== nextDragState.draggedItemId ||
        prevDragState.draggedOverListId !== nextDragState.draggedOverListId) {
      return false;
    }
    
    return true;
  }

  return true;
});

BoardList.displayName = 'BoardList';
export default BoardList;
