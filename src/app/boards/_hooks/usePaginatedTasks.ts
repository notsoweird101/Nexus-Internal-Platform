// hooks/usePaginatedTasks.ts
import { useState, useCallback } from 'react';
import { DocumentSnapshot } from 'firebase/firestore';
import { BoardTask } from '../_types/board.types';
import { enhancedBoardService } from '../_services/boardService';

export const usePaginatedTasks = (boardId: string, listId: string) => {
  const [tasks, setTasks] = useState<BoardTask[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastDoc, setLastDoc] = useState<DocumentSnapshot | null>(null); // ✅ Store DocumentSnapshot

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const result = await enhancedBoardService.getFilteredListTasks(boardId, listId, {
        limit: 10,
startAfter: lastDoc || undefined, // ✅ Pass DocumentSnapshot directly
        permissions: { canViewAll: true, canViewOwn: true }
      });
      
      setTasks(prev => [...prev, ...result.tasks]);
      setHasMore(result.hasMore);
      setLastDoc(result.lastDocument || null); // ✅ Store the last DocumentSnapshot
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks');
      console.error('Failed to load more tasks:', err);
    } finally {
      setLoading(false);
    }
  }, [boardId, listId, loading, hasMore, lastDoc]);

  // Reset pagination when boardId or listId changes
  const reset = useCallback(() => {
    setTasks([]);
    setHasMore(true);
    setError(null);
    setLastDoc(null);
  }, []);

  return { 
    tasks,
    hasMore, 
    loading, 
    loadMore,
    error,
    reset
  };
};
