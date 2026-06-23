import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoCheckmarkCircle, IoClose, IoTrash, IoText } from 'react-icons/io5';
import { MdSelectAll } from 'react-icons/md';
import { useModerationOperations } from '../../_hooks/useModerationOperations';
import { useModerationStore } from '../../_stores/moderationStore';

interface BulkModerationActionsProps {
  selectedPosts: string[];
  onSelectAll: () => void;
  onClearSelection: () => void;
  totalPosts: number;
}

export function BulkModerationActions({ 
  selectedPosts, 
  onSelectAll, 
  onClearSelection,
  totalPosts 
}: BulkModerationActionsProps) {
  const { bulkApprove, bulkReject, isLoading } = useModerationOperations();
  const { isBulkModerationMode, setIsBulkModerationMode } = useModerationStore();
  const [showNotesInput, setShowNotesInput] = useState(false);
  const [moderationNotes, setModerationNotes] = useState('');
  const [pendingAction, setPendingAction] = useState<'approve' | 'reject' | null>(null);

  const handleBulkAction = async (action: 'approve' | 'reject') => {
    if (selectedPosts.length === 0) return;

    const result = await (action === 'approve' 
      ? bulkApprove(selectedPosts, moderationNotes)
      : bulkReject(selectedPosts, moderationNotes)
    );

    if (result.successful.length > 0) {
      onClearSelection();
      setModerationNotes('');
      setShowNotesInput(false);
      setPendingAction(null);
    }
  };

  const handleActionWithNotes = (action: 'approve' | 'reject') => {
    setPendingAction(action);
    setShowNotesInput(true);
  };

  const confirmAction = () => {
    if (pendingAction) {
      handleBulkAction(pendingAction);
    }
  };

  const cancelAction = () => {
    setPendingAction(null);
    setShowNotesInput(false);
    setModerationNotes('');
  };

  if (!isBulkModerationMode) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-zinc-800/50 border-b border-white/10 px-6 py-3"
      >
        <button
          onClick={() => setIsBulkModerationMode(true)}
          className="flex items-center gap-2 px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 text-zinc-200 rounded-lg text-sm transition-colors"
        >
          <MdSelectAll size={16} />
          Enable Bulk Actions
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-zinc-800/50 border-b border-white/10 px-6 py-3"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="text-sm text-zinc-300">
            {selectedPosts.length} of {totalPosts} selected
          </span>
          
          <div className="flex items-center gap-2">
            <button
              onClick={onSelectAll}
              className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              Select All
            </button>
            <span className="text-zinc-600">•</span>
            <button
              onClick={onClearSelection}
              className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              Clear Selection
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {selectedPosts.length > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-2"
            >
              <button
                onClick={() => handleActionWithNotes('approve')}
                disabled={isLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 disabled:bg-green-600/50 text-white rounded-lg text-sm transition-colors"
              >
                <IoCheckmarkCircle size={14} />
                Approve ({selectedPosts.length})
              </button>
              
              <button
                onClick={() => handleActionWithNotes('reject')}
                disabled={isLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 disabled:bg-red-600/50 text-white rounded-lg text-sm transition-colors"
              >
                <IoTrash size={14} />
                Reject ({selectedPosts.length})
              </button>
            </motion.div>
          )}

          <button
            onClick={() => setIsBulkModerationMode(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 text-zinc-200 rounded-lg text-sm transition-colors"
          >
            <IoClose size={14} />
            Exit Bulk Mode
          </button>
        </div>
      </div>

      {/* Notes Input Modal */}
      <AnimatePresence>
        {showNotesInput && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-zinc-900 rounded-lg border border-zinc-700 p-6 w-full max-w-md"
            >
              <div className="flex items-center gap-2 mb-4">
                <IoText className="text-zinc-400" size={20} />
                <h3 className="text-lg font-semibold text-zinc-100">
                  {pendingAction === 'approve' ? 'Approve Posts' : 'Reject Posts'}
                </h3>
              </div>

              <p className="text-sm text-zinc-400 mb-4">
                {pendingAction === 'approve' 
                  ? `Approve ${selectedPosts.length} selected posts?`
                  : `Reject ${selectedPosts.length} selected posts?`
                }
              </p>

              <div className="mb-4">
                <label className="block text-sm text-zinc-300 mb-2">
                  Moderation Notes (Optional)
                </label>
                <textarea
                  value={moderationNotes}
                  onChange={(e) => setModerationNotes(e.target.value)}
                  placeholder="Add notes about this moderation action..."
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 text-sm resize-none h-20 focus:border-zinc-600 outline-none"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={cancelAction}
                  disabled={isLoading}
                  className="px-4 py-2 text-zinc-400 hover:text-zinc-200 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmAction}
                  disabled={isLoading}
                  className={`px-4 py-2 rounded-lg text-white text-sm transition-colors disabled:opacity-50 ${
                    pendingAction === 'approve'
                      ? 'bg-green-600 hover:bg-green-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {isLoading ? 'Processing...' : 
                   pendingAction === 'approve' ? 'Approve Posts' : 'Reject Posts'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
