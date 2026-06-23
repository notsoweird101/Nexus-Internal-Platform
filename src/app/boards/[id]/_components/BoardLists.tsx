// BoardLists.tsx - COMPLETE FIXED VERSION WITH Z-INDEX ISSUE RESOLVED
'use client';

import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useSingleBoard } from '../../_hooks/useSingleBoard';
import { BoardList } from './BoardList';
import { CreateListForm } from './CreateListForm';
import { ListSkeleton, AddListButtonSkeleton } from './skeletons';
import { useStableTasks } from '../../_hooks/useStableTasks';
import type { BoardList as BoardListType } from '../../_types/board.types';

// ✅ Use your existing RBAC hooks
import { useListPermissions } from '@/app/hooks/usePermissions';

interface DragState {
  isDragging: boolean;
  dragType: 'list' | 'task' | null;
  draggedItemId: string | null;
  sourceListId: string | null;
  draggedOverListId: string | null;
  draggedOverPosition: number | null;
}

interface MinimalDragState {
  isDragging: boolean;
  dragType: 'list' | 'task' | null;
  isThisListDragged: boolean;
  isThisListDropTarget: boolean;
  isThisListTaskSource: boolean;
  isThisListTaskTarget: boolean;
  draggedOverPosition: number | null;
  draggedItemId: string | null;
  sourceListId: string | null;
}

interface BoardListsProps {
  boardId: string;
  skipInitialSkeleton?: boolean;
}

const OptimizedListWrapper = React.memo(({
  list,
  minimalDragState,
  onTaskDragStart,
  onTaskDrop,
  onDragEnd,
  onListDragStart,
  onUpdateDragState,
  boardId,
  containerHeight,
  skipInitialSkeleton = false,
  canUpdate,
}: {
  list: any;
  minimalDragState: MinimalDragState;
  onTaskDragStart: (taskId: string, sourceListId: string) => void;
  onTaskDrop: (targetListId: string, newPosition: number) => void;
  onDragEnd: () => void;
  onListDragStart: (e: React.DragEvent<HTMLDivElement>, listId: string) => void;
  onUpdateDragState: (listId: string, position: number | null) => void;
  boardId: string;
  containerHeight: number;
  skipInitialSkeleton?: boolean;
  canUpdate: boolean;
}) => {
  const { tasks, loading } = useStableTasks(boardId, list.id);

  const fullDragState = useMemo(() => ({
    isDragging: minimalDragState.isDragging,
    dragType: minimalDragState.dragType,
    draggedItemId: minimalDragState.draggedItemId,
    sourceListId: minimalDragState.sourceListId,
    draggedOverListId: minimalDragState.isDragging && minimalDragState.dragType === 'task'
      ? (minimalDragState.isThisListTaskTarget ? list.id : null)
      : null,
    draggedOverPosition: minimalDragState.isThisListTaskTarget ? minimalDragState.draggedOverPosition : null,
  }), [minimalDragState, list.id]);

  const isDraggedList = minimalDragState.isThisListDragged;
  const isDragOverList = minimalDragState.isThisListDropTarget;
  const showSkeleton = loading && !skipInitialSkeleton;

  const isNewEmptyList = useMemo(() => {
    if (!list.createdAt) return false;
    const listAge = Date.now() - new Date(list.createdAt).getTime();
    return listAge < 10000 && (list.isNewlyCreated === true || list.createdVia === 'add');
  }, [list.createdAt, list.isNewlyCreated, list.createdVia]);

  if (isNewEmptyList) {
    return (
      <div>
        <BoardList
          list={list}
          tasks={[]}
          dragState={fullDragState}
          onTaskDragStart={onTaskDragStart}
          onTaskDrop={onTaskDrop}
          onDragEnd={onDragEnd}
          onUpdateDragState={onUpdateDragState}
          isLoading={false}
          boardId={boardId}
          maxContainerHeight={containerHeight}
        />
      </div>
    );
  }

  if (showSkeleton) {
    return (
      <div className="flex-shrink-0 smooth-scroll-item" data-list-wrapper data-list-id={list.id}>
        <ListSkeleton containerHeight={containerHeight} />
      </div>
    );
  }

  return (
    <div
      className="flex-shrink-0 smooth-scroll-item"
      data-list-wrapper
      data-list-id={list.id}
    >
      <div
        className={`w-full rounded-lg transition-all duration-150 ${
          isDraggedList ? 'shadow-2xl opacity-60 scale-105 transform rotate-1' : ''
        } ${isDragOverList ? 'ring-2 ring-zinc-500/50 scale-102' : ''}`}
        style={{ 
          position: 'relative',
          // ✅ Z-INDEX FIX: Only set z-index during active drag to avoid stacking context issues
          ...(isDraggedList && minimalDragState.isDragging && {
            zIndex: 50
          })
        }}
      >
        <div
          draggable={canUpdate}
          onDragStart={(e) => onListDragStart(e, list.id)}
          onDragEnd={onDragEnd}
          className={`w-full h-full transition-colors duration-150 ${
            canUpdate ? 'cursor-move' : 'cursor-default'
          }`}
        >
          <BoardList
            list={list}
            tasks={tasks}
            dragState={fullDragState}
            onTaskDragStart={onTaskDragStart}
            onTaskDrop={onTaskDrop}
            onDragEnd={onDragEnd}
            onUpdateDragState={onUpdateDragState}
            isLoading={false}
            boardId={boardId}
            maxContainerHeight={containerHeight}
          />
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.list.id === nextProps.list.id &&
    prevProps.list.name === nextProps.list.name &&
    prevProps.boardId === nextProps.boardId &&
    prevProps.containerHeight === nextProps.containerHeight &&
    prevProps.canUpdate === nextProps.canUpdate &&
    JSON.stringify(prevProps.minimalDragState) === JSON.stringify(nextProps.minimalDragState)
  );
});
OptimizedListWrapper.displayName = 'OptimizedListWrapper';

export const BoardLists = React.memo(({ boardId, skipInitialSkeleton = false }: BoardListsProps) => {
  const singleBoardData = useSingleBoard(boardId);

  // ✅ RBAC permissions
  const useRBACStore = require('@/app/stores/rbac-store').useRBACStore;
  const permissions = useRBACStore((state: { permissions: any; }) => state.permissions);
  const canManageListFn = useListPermissions();
  
  const canUpdate = permissions?.canUpdateLists || false;
  const canCreate = permissions?.canCreateLists || false;

  const firstLoadDone = useRef(false);
  if (!firstLoadDone.current && !singleBoardData.loading) firstLoadDone.current = true;
  const boardLoading = !firstLoadDone.current;

  const lists = singleBoardData.lists;
  const loading = boardLoading;
  const error = singleBoardData.error;
  const moveTask = singleBoardData.moveTask;
  const reorderLists = singleBoardData.reorderLists;
  const activeListId = singleBoardData.activeListId;
  const setActiveListId = singleBoardData.setActiveListId;

  const [showCreateList, setShowCreateList] = useState(false);
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    dragType: null,
    draggedItemId: null,
    sourceListId: null,
    draggedOverListId: null,
    draggedOverPosition: null
  });

  const [containerHeight, setContainerHeight] = useState<number>(600);
  const listContainerRef = useRef<HTMLDivElement>(null);

  // ✅ Auto-close create form when permission is revoked
  useEffect(() => {
    if (showCreateList && !canCreate) {
      console.log('🚫 Closing create form - permission revoked');
      setShowCreateList(false);
    }
  }, [showCreateList, canCreate]);

  const handleWheel = useCallback((e: WheelEvent) => {
    if (e.shiftKey) {
      e.preventDefault();
      listContainerRef.current!.scrollLeft += e.deltaY;
    }
  }, []);

  useEffect(() => {
    const container = listContainerRef.current;
    if (!container) return;
    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  const forceResetDragState = useCallback(() => {
    setDragState({
      isDragging: false,
      dragType: null,
      draggedItemId: null,
      sourceListId: null,
      draggedOverListId: null,
      draggedOverPosition: null
    });
    setActiveListId(null);
  }, [setActiveListId]);

  useEffect(() => {
    if (!dragState.isDragging && (dragState.dragType !== null || dragState.draggedItemId !== null)) {
      const cleanupTimer = setTimeout(forceResetDragState, 200);
      return () => clearTimeout(cleanupTimer);
    }
  }, [dragState.isDragging, dragState.dragType, dragState.draggedItemId, forceResetDragState]);

  const measureContainerHeight = useCallback(() => {
    if (listContainerRef.current) {
      const availableHeight = window.innerHeight - 200;
      const newHeight = Math.max(availableHeight, 400);
      setContainerHeight(prevHeight => {
        const heightDiff = Math.abs(newHeight - prevHeight);
        if (heightDiff > 100) {
          return newHeight;
        }
        return prevHeight;
      });
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(measureContainerHeight, 200);
    return () => clearTimeout(timer);
  }, [measureContainerHeight]);

  useEffect(() => {
    let resizeTimer: NodeJS.Timeout;
    const handleResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measureContainerHeight, 300);
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(resizeTimer);
    };
  }, [measureContainerHeight]);

  const minimalDragStates = useMemo(() => {
    const states: Record<string, MinimalDragState> = {};
    for (const list of lists) {
      states[list.id] = {
        isDragging: dragState.isDragging,
        dragType: dragState.dragType,
        isThisListDragged: dragState.draggedItemId === list.id && dragState.dragType === 'list',
        isThisListDropTarget: dragState.draggedOverListId === list.id && dragState.dragType === 'list',
        isThisListTaskSource: dragState.sourceListId === list.id && dragState.dragType === 'task',
        isThisListTaskTarget: dragState.draggedOverListId === list.id && dragState.dragType === 'task',
        draggedOverPosition: dragState.draggedOverListId === list.id ? dragState.draggedOverPosition : null,
        draggedItemId: dragState.draggedItemId,
        sourceListId: dragState.sourceListId,
      };
    }
    return states;
  }, [
    lists.map((l: BoardListType) => l.id).join('|'),
    dragState.isDragging,
    dragState.dragType,
    dragState.draggedItemId,
    dragState.sourceListId,
    dragState.draggedOverListId,
    dragState.draggedOverPosition
  ]);

  const stableCallbacks = useMemo(() => {
    const handleListDragStart = (e: React.DragEvent<HTMLDivElement>, listId: string) => {
      if (!canUpdate) {
        e.preventDefault();
        return;
      }
      setDragState({
        isDragging: true,
        dragType: 'list',
        draggedItemId: listId,
        sourceListId: null,
        draggedOverListId: null,
        draggedOverPosition: null
      });

      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', listId);
    };

    const handleListDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      if (dragState.dragType !== 'list' || !dragState.draggedItemId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';

      const container = e.currentTarget;
      const listElements = Array.from(container.querySelectorAll('[data-list-wrapper]'));
      const mouseX = e.clientX;
      let targetListId: string | null = null;
      let insertPosition = 0;
      for (let i = 0; i < listElements.length; i++) {
        const element = listElements[i] as HTMLElement;
        const listId = element.getAttribute('data-list-id');
        if (!listId || listId === dragState.draggedItemId) continue;
        const rect = element.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        if (mouseX >= rect.left && mouseX <= rect.right) {
          targetListId = listId;
          insertPosition = mouseX < centerX ? i : i + 1;
          break;
        } else if (mouseX < rect.left) {
          targetListId = listId;
          insertPosition = i;
          break;
        } else if (i === listElements.length - 1) {
          targetListId = listId;
          insertPosition = i + 1;
        }
      }
      setDragState(prev => {
        if (prev.draggedOverListId === targetListId && prev.draggedOverPosition === insertPosition) {
          return prev;
        }
        return {
          ...prev,
          draggedOverListId: targetListId,
          draggedOverPosition: insertPosition
        };
      });
    };

    const handleListDrop = async (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (dragState.dragType !== 'list' || !dragState.draggedItemId) {
        forceResetDragState();
        return;
      }
      const sourceIndex = lists.findIndex((list: BoardListType) => list.id === dragState.draggedItemId);
      let targetIndex = dragState.draggedOverPosition;
      if (sourceIndex === -1) {
        forceResetDragState();
        return;
      }
      // Ensure targetIndex is a valid number
      let validTargetIndex: number;
      if (targetIndex === null || targetIndex === undefined) {
        validTargetIndex = dragState.draggedOverListId
          ? lists.findIndex((list: BoardListType) => list.id === dragState.draggedOverListId)
          : lists.length - 1;
      } else {
        validTargetIndex = targetIndex;
      }

      const finalTargetIndex = validTargetIndex > sourceIndex ? validTargetIndex - 1 : validTargetIndex;
      const safeTargetIndex = Math.max(0, Math.min(finalTargetIndex, lists.length - 1));
      forceResetDragState();
      if (sourceIndex !== safeTargetIndex) {
        try {
          await reorderLists(sourceIndex, safeTargetIndex);
        } catch (error) {
          console.error('❌ Failed to reorder lists:', error);
        }
      }
    };

    const handleTaskDragStart = (taskId: string, sourceListId: string) => {
      setActiveListId(sourceListId);
      setDragState({
        isDragging: true,
        dragType: 'task',
        draggedItemId: taskId,
        sourceListId,
        draggedOverListId: sourceListId,
        draggedOverPosition: null
      });
    };

    const handleUpdateDragState = (listId: string, position: number | null) => {
      if (dragState.dragType === 'task' && dragState.isDragging) {
        if (!listId || listId === '' || listId === null) {
          setDragState(prev => ({
            ...prev,
            draggedOverListId: null,
            draggedOverPosition: null
          }));
          return;
        }
        if (listId && listId !== activeListId && listId !== dragState.draggedOverListId) {
          setActiveListId(listId);
        }
        setDragState(prev => {
          if (prev.draggedOverListId === listId && prev.draggedOverPosition === position) {
            return prev;
          }
          return {
            ...prev,
            draggedOverListId: listId,
            draggedOverPosition: position
          };
        });
      }
    };

    const handleTaskDrop = async (targetListId: string, newPosition: number) => {
      if (dragState.dragType !== 'task' || !dragState.draggedItemId || !dragState.sourceListId) {
        handleDragEnd();
        return;
      }
      const taskId = dragState.draggedItemId;
      const sourceListId = dragState.sourceListId;
      setDragState({
        isDragging: false,
        dragType: null,
        draggedItemId: null,
        sourceListId: null,
        draggedOverListId: null,
        draggedOverPosition: null
      });
      setActiveListId(targetListId);
      try {
        await moveTask(taskId, targetListId, newPosition);
      } catch (error) {
        console.error('❌ Failed to move task:', error);
        setActiveListId(null);
      }
    };

    const handleDragEnd = () => {
      forceResetDragState();
      setTimeout(() => {
        setActiveListId(null);
      }, 800);
    };

    return {
      handleListDragStart,
      handleListDragOver,
      handleListDrop,
      handleTaskDragStart,
      handleTaskDrop,
      handleDragEnd,
      handleUpdateDragState,
    };
  }, [
    canUpdate,
    dragState,
    lists.length,
    reorderLists,
    moveTask,
    activeListId,
    setActiveListId,
    forceResetDragState
  ]);

  if (loading && !skipInitialSkeleton) {
    return (
      <div className="h-full flex flex-col" data-board-lists-container>
        <div 
          ref={listContainerRef}
          className="flex-1 overflow-x-auto overflow-y-hidden p-6"
          style={{ 
            height: 'calc(100% - 0px)',
            minHeight: '400px',
            scrollbarWidth: 'thin',
            scrollbarColor: '#52525B #18181B',
          }}
        >
          <div className="flex gap-6 h-full min-w-max pb-4">
            {[...Array(4)].map((_, index) => (
              <div key={index} className="flex-shrink-0">
                <ListSkeleton containerHeight={containerHeight} index={index} />
              </div>
            ))}
            <AddListButtonSkeleton containerHeight={containerHeight} />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">⚠️</div>
          <p className="text-red-400 text-lg font-medium mb-2">Error loading lists</p>
          <p className="text-zinc-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col" data-board-lists-container>
      <div 
        ref={listContainerRef}
        className="flex-1 overflow-x-auto overflow-y-hidden p-6"
        style={{ 
          height: 'calc(100% - 0px)',
          minHeight: '400px',
          scrollbarWidth: 'thin',
          scrollbarColor: '#52525B #18181B',
        }}
      >
        <div 
          className="flex gap-6 h-full min-w-max pb-4"
          onDragOver={stableCallbacks.handleListDragOver}
          onDrop={stableCallbacks.handleListDrop}
        >
          {lists.map((list: BoardListType, index: number) => (
            <React.Fragment key={list.id}>
              {dragState.isDragging && 
               dragState.dragType === 'list' && 
               dragState.draggedOverPosition === index && (
                <div
                  className="w-1 bg-zinc-500 rounded-full self-stretch mx-1"
                  style={{ minHeight: '200px' }}
                />
              )}
              
              <div 
                onDragOver={(e) => {
                  if (dragState.dragType === 'task' && dragState.isDragging) {
                    e.preventDefault();
                    e.stopPropagation();
                    
                    if (dragState.draggedOverListId !== list.id) {
                      stableCallbacks.handleUpdateDragState(list.id, 0);
                    }
                  }
                }}
              >
                <OptimizedListWrapper
                  list={list}
                  minimalDragState={minimalDragStates[list.id] || {
                    isDragging: false,
                    dragType: null,
                    isThisListDragged: false,
                    isThisListDropTarget: false,
                    isThisListTaskSource: false,
                    isThisListTaskTarget: false,
                    draggedOverPosition: null,
                    draggedItemId: null,
                    sourceListId: null,
                  }}
                  onTaskDragStart={stableCallbacks.handleTaskDragStart}
                  onTaskDrop={stableCallbacks.handleTaskDrop}
                  onDragEnd={stableCallbacks.handleDragEnd}
                  onListDragStart={stableCallbacks.handleListDragStart}
                  onUpdateDragState={stableCallbacks.handleUpdateDragState}
                  boardId={boardId}
                  containerHeight={containerHeight}
                  skipInitialSkeleton={skipInitialSkeleton}
                  canUpdate={canUpdate}
                />
              </div>
              
              {dragState.isDragging && 
               dragState.dragType === 'list' && 
               dragState.draggedOverPosition === lists.length && 
               index === lists.length - 1 && (
                <div
                  className="w-1 bg-zinc-500 rounded-full self-stretch mx-1"
                  style={{ minHeight: '200px' }}
                />
              )}
            </React.Fragment>
          ))}

          {canCreate && !loading && (
            <div 
              className="flex-shrink-0"
              style={{ height: `${Math.min(containerHeight, 550)}px` }}
            >
              {showCreateList ? (
                <div className="h-full">
                  <CreateListForm
                    onSubmit={() => setShowCreateList(false)}
                    onCancel={() => setShowCreateList(false)}
                    boardId={boardId}
                  />
                </div>
              ) : (
                <button
                  onClick={() => setShowCreateList(true)}
                  className="w-72 h-full bg-zinc-800/30 hover:bg-zinc-800/50 border-2 border-dashed border-zinc-600 hover:border-zinc-500 rounded-lg flex items-center justify-center transition-all duration-150 group hover:scale-102"
                >
                  <div className="text-center">
                    <div className="w-10 h-10 bg-zinc-700/50 rounded-full flex items-center justify-center mx-auto mb-3 transition-all duration-150 group-hover:rotate-90">
                      <svg className="w-5 h-5 text-zinc-400 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                    </div>
                    <span className="text-zinc-400 group-hover:text-zinc-300 font-medium text-sm">
                      Add List
                    </span>
                    <p className="text-zinc-500 text-xs mt-1 group-hover:text-zinc-400">
                      Create a new task list
                    </p>
                  </div>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Drag Indicators */}
      {dragState.isDragging && dragState.dragType === 'list' && (
        <div className="fixed inset-0 pointer-events-none z-40">
          <div className="absolute top-4 left-1/2 transform -translate-x-1/2 text-white px-6 py-3 rounded-xl shadow-2xl backdrop-blur-sm bg-zinc-900/80">
            <div className="flex items-center gap-3">
              <svg 
                className="w-5 h-5 animate-pulse" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16l-4-4m0 0l4-4m-4 4h18" />
              </svg>
              <span className="text-sm font-medium">Reordering lists...</span>
              <div className="w-2 h-2 bg-white rounded-full animate-bounce" />
            </div>
          </div>
        </div>
      )}

      {dragState.isDragging && dragState.dragType === 'task' && (
        <div className="fixed inset-0 pointer-events-none z-40">
          <div className="absolute top-4 left-1/2 transform -translate-x-1/2 text-white px-6 py-3 rounded-xl shadow-2xl backdrop-blur-sm bg-zinc-900/80">
            <div className="flex items-center gap-3">
              <svg 
                className="w-5 h-5 animate-pulse" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7l3 3 3-3m0 6l-3-3-3 3" />
              </svg>
              <span className="text-sm font-medium">
                Moving task {dragState.sourceListId !== dragState.draggedOverListId ? 'between lists' : 'within list'}...
              </span>
              <div className="w-2 h-2 bg-white rounded-full animate-bounce" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  return prevProps.boardId === nextProps.boardId && 
         prevProps.skipInitialSkeleton === nextProps.skipInitialSkeleton;
});
BoardLists.displayName = 'BoardLists';
