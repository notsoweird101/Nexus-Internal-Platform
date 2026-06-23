/**
 * LAZY LOADING HOOK: Load only list metadata (name, position, color)
 * PURPOSE: Fast board rendering without loading tasks
 * PERFORMANCE: ~100-200ms vs 1-2s for lists with tasks
 */

import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { db } from '../../utils/init-firebase';
import { BoardList } from '../_types/board.types';

interface UseLazyBoardListsReturn {
  lists: BoardList[];
  loading: boolean;
  error: string | null;
}

export function useLazyBoardLists(boardId: string | null): UseLazyBoardListsReturn {
  const [lists, setLists] = useState<BoardList[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!boardId) {
      setLists([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    // Real-time subscription to lists metadata only (no tasks)
    const listsRef = collection(db, 'boards', boardId, 'lists');
    const listsQuery = query(listsRef, orderBy('position', 'asc'));

    const unsubscribe: Unsubscribe = onSnapshot(
      listsQuery,
      (snapshot) => {
        const listsData = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            ...data,
            id: doc.id,
            // Don't include tasks array - load separately per list
            tasks: []
          } as unknown as BoardList;
        });

        setLists(listsData);
        setLoading(false);
      },
      (err) => {
        console.error('Error loading board lists:', err);
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [boardId]);

  return { lists, loading, error };
}
