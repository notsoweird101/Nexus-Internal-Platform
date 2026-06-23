// /boards/[id]/_components/CreateListForm.tsx
/**
 * PURPOSE: Form for creating new lists
 * FEATURES: Inline list creation with validation
 * FIXED: Updated to use new Zustand + TanStack Query architecture
 */

'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useSingleBoard } from '../../_hooks/useSingleBoard'; // FIXED: Updated import

interface CreateListFormProps {
  onSubmit: () => void;
  onCancel: () => void;
  boardId: string; // FIXED: Add boardId prop
}

export function CreateListForm({ onSubmit, onCancel, boardId }: CreateListFormProps) {
  const { createList } = useSingleBoard(boardId); // FIXED: Pass boardId
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Focus on mount
  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      // ✅ FIXED: Add flags to distinguish new lists from copied lists
      await createList({
        name: name.trim(),
        description: description.trim() || undefined,
        color: '#71717a', // zinc-500 defaultelxIvZe8xRILrAD7NqSg
        isNewlyCreated: true, // ✅ Flag for new empty lists
        createdVia: 'add' // ✅ Track creation method
      });
      
      onSubmit();
    } catch (error) {
      console.error('Failed to create list:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onCancel();
    }
  };

  return (
    <div className="w-80 bg-zinc-800/90 backdrop-blur-sm rounded-xl border border-zinc-700/50 p-4">
      <form onSubmit={handleSubmit} onKeyDown={handleKeyDown}>
        {/* Title Input */}
        <div className="mb-3">
          <input
            ref={nameInputRef}
            type="text"
            placeholder="List name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 bg-zinc-700/50 border border-zinc-600 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-emerald-500 transition-colors"
            maxLength={50}
            disabled={isSubmitting}
          />
        </div>

        {/* Description Input */}
        <div className="mb-4">
          <textarea
            placeholder="Description (optional)..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 bg-zinc-700/50 border border-zinc-600 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-emerald-500 transition-colors resize-none"
            rows={2}
            maxLength={200}
            disabled={isSubmitting}
          />
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={!name.trim() || isSubmitting}
            className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white rounded-lg transition-colors text-sm font-medium flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                Creating...
              </>
            ) : (
              'Create List'
            )}
          </button>
          
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="px-3 py-2 text-zinc-400 hover:text-zinc-300 transition-colors text-sm"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
