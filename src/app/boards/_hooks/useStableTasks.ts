// hooks/useStableTasks.ts - OPTIMIZED WITH LAZY LOADING SUPPORT
import { useEffect, useMemo, useState } from 'react';
import {
  useTasks,
  useLoading,
  useGetIsFullyReady,
  useGetIsListContentReady
} from '../_stores/single-board-store';

interface UseStableTasksOptions {
  enabled?: boolean; // Enable/disable task loading (for lazy loading)
}

export function useStableTasks(
  boardId: string | null,
  listId: string | null,
  options: UseStableTasksOptions = {}
) {
  const { enabled = true } = options;
  const allTasks = useTasks();
  const storeLoading = useLoading();
  const getIsListContentReady = useGetIsListContentReady();
  const getIsFullyReady = useGetIsFullyReady();
  
  // ✅ ADD: Timeout tracker for empty lists
  const [emptyListTimeout, setEmptyListTimeout] = useState(false);
  
  const tasks = useMemo(() => {
    if (!listId) return [];
    
    const matchedTasks = allTasks.filter(task => {
      return task.listId === listId || 
             task.listId.endsWith(listId) || 
             listId.endsWith(task.listId.slice(-4));
    });
    
    return matchedTasks.sort((a, b) => (a.position || 0) - (b.position || 0));
  }, [allTasks, listId]);
  
  // ✅ ADD: Set timeout for empty lists
  useEffect(() => {
    if (tasks.length === 0 && !storeLoading && listId) {
      const timeoutId = setTimeout(() => {

        setEmptyListTimeout(true);
      }, 1200); // 2 second timeout for empty lists
      
      return () => clearTimeout(timeoutId);
    } else if (tasks.length > 0) {
      setEmptyListTimeout(false);
    }
  }, [tasks.length, storeLoading, listId]);
  
  const loading = useMemo(() => {
    // ✅ NEW: If lazy loading disabled, don't load at all
    if (!enabled) return false;

    if (storeLoading) return true;

    const isEmpty = tasks.length === 0;
    const listReady = listId ? getIsListContentReady(listId) : true;

    // ✅ FIXED: Use timeout for empty lists
    if (isEmpty) {
      if (listReady || emptyListTimeout) {
        return false;
      } else {
        return true;
      }
    } else {
      // Non-empty lists: wait for both conditions
      const globalReady = getIsFullyReady();
      return !(globalReady && listReady);
    }
  }, [enabled, storeLoading, getIsFullyReady, listId, getIsListContentReady, tasks.length, emptyListTimeout]);
  
  return {
    tasks: enabled ? tasks : [], // Return empty array if disabled
    loading: enabled ? loading : false,
    isEmpty: tasks.length === 0,
    error: null,
    enabled, // ✅ NEW: Indicate if loading is enabled
    meta: {
      listId,
      taskCount: tasks.length,
      isListReady: listId ? getIsListContentReady(listId) : true,
      isGlobalReady: getIsFullyReady(),
      emptyListTimeout,
      lazyLoadingEnabled: !enabled // ✅ NEW: Indicates lazy loading mode
    }
  };
}

