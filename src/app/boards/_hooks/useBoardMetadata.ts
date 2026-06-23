/**
 * LAZY LOADING HOOK: Load only board metadata (name, members, settings)
 * PURPOSE: Fast sidebar/navigation without loading all lists/tasks
 * PERFORMANCE: ~50-100ms vs 1-2s for full board
 */

import { useState, useEffect } from 'react';
import { doc, getDoc, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { db } from '../../utils/init-firebase';
import { Board } from '../_types/board.types';

interface UseBoardMetadataReturn {
  board: Board | null;
  loading: boolean;
  error: string | null;
}

export function useBoardMetadata(boardId: string | null): UseBoardMetadataReturn {
  const [board, setBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!boardId) {
      setBoard(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    // Real-time subscription to board metadata only
    const boardRef = doc(db, 'boards', boardId);

    const unsubscribe: Unsubscribe = onSnapshot(
      boardRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setBoard({
            id: snapshot.id,
            ...data,
          } as Board);
          setLoading(false);
        } else {
          setError('Board not found');
          setLoading(false);
        }
      },
      (err) => {
        console.error('Error loading board metadata:', err);
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [boardId]);

  return { board, loading, error };
}
