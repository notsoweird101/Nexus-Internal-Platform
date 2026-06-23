// /boards/[id]/_components/EditBoardModal.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useSingleBoard } from '../../_hooks/useSingleBoard';

interface EditBoardModalProps {
  isOpen: boolean;
  onClose: () => void;
  board: any;
  boardId: string;
}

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

function EditBoardContent({ isOpen, onClose, board, boardId }: EditBoardModalProps) {
  const { updateBoardDetails } = useSingleBoard(boardId);

  const [formData, setFormData] = useState({ name: '', description: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && board) {
      setFormData({ name: board.name || '', description: board.description || '' });
      setError(null);
    }
  }, [isOpen, board]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!formData.name.trim()) {
      setError('Board name is required');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await updateBoardDetails(formData.name, formData.description);
      onClose();
    } catch (err) {
      console.error('Failed to update board:', err);
      setError(err instanceof Error ? err.message : 'Failed to update board. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) onClose();
  };

  return (
    <motion.div
      className="fixed inset-0 bg-black/40 flex items-center justify-center p-3"
      style={{ zIndex: 2147483647 }}
      variants={overlayVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onClick={(e) => { if (e.target === e.currentTarget && !isSubmitting) handleClose(); }}
    >
      <motion.div
        className="bg-zinc-900/70 backdrop-blur-xl border border-zinc-700/50 rounded-xl w-full shadow-2xl flex flex-col"
        style={{ maxWidth: '36rem' }}
        variants={modalVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-zinc-800/50 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">Edit Board</h2>
            {board && (
              <p className="text-xs text-zinc-400 mt-1">
                Editing: <span className="text-zinc-300 font-medium">{board.name}</span>
              </p>
            )}
          </div>
          <button
            onClick={handleClose}
            disabled={isSubmitting}
            className="text-zinc-400 hover:text-zinc-300 transition-colors disabled:opacity-50 p-1 hover:bg-zinc-800/50 rounded-lg"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Error */}
        <AnimatePresence>
          {error && (
            <motion.div
              className="mx-4 mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <p className="text-red-400 text-sm">{error}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-2">Board Name *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Sprint 1, Marketing Tasks, Q1 Planning"
              className="w-full p-3 bg-zinc-700/80 border border-zinc-600/40 rounded-lg text-zinc-100 placeholder-zinc-500 focus:border-zinc-400/60 focus:ring-1 focus:ring-zinc-400/20 transition-colors duration-200"
              required
              disabled={isSubmitting}
              maxLength={50}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-2">Description (optional)</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Brief description of what this board is for..."
              className="w-full p-3 bg-zinc-700/80 border border-zinc-600/40 rounded-lg text-zinc-100 placeholder-zinc-500 focus:border-zinc-400/60 focus:ring-1 focus:ring-zinc-400/20 transition-colors duration-200"
              rows={3}
              disabled={isSubmitting}
              maxLength={200}
            />
          </div>

          <div className="flex justify-end pt-2">
            <motion.button
              type="submit"
              disabled={isSubmitting || !formData.name.trim()}
              className="px-6 py-2.5 bg-zinc-600/90 hover:bg-zinc-500/90 disabled:bg-zinc-600/50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors duration-200"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                  Saving...
                </span>
              ) : 'Save Changes'}
            </motion.button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

export function EditBoardModal({ isOpen, onClose, board, boardId }: EditBoardModalProps) {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence mode="wait">
      {isOpen && (
        <EditBoardContent
          key="edit-board-modal"
          isOpen={isOpen}
          onClose={onClose}
          board={board}
          boardId={boardId}
        />
      )}
    </AnimatePresence>,
    document.body
  );
}
