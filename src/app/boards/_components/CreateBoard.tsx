'use client';

import React, { useState } from 'react';
import { useBoards } from '../_hooks/useBoards';
import { useCurrentUserId } from '@/app/hooks/usePermissions';

interface CreateBoardProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateBoard({ isOpen, onClose }: CreateBoardProps) {
  const userId = useCurrentUserId();
  const { createBoard } = useBoards();

  const [formData, setFormData] = useState({
    name: '',
    description: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !userId) return;

    setLoading(true);
    setError(null);

    try {
      await createBoard({
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        createdBy: userId,
        members: [userId],
        isDefault: false,
      });

      handleClose();
    } catch (err) {
      console.error('Error creating board:', err);
      setError('Failed to create board. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      setFormData({ name: '', description: '' });
      setError(null);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-zinc-800/95 backdrop-blur-md border border-zinc-700/50 rounded-xl shadow-2xl max-w-lg w-full">

        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-zinc-700/40">
          <h2 className="text-xl font-semibold text-zinc-100">Create New Board</h2>
          <button
            onClick={handleClose}
            disabled={loading}
            className="text-zinc-400 hover:text-zinc-200 transition-colors duration-200 p-1"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-500/20 border border-red-500/30 rounded-lg">
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Board Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Sprint 1, Marketing Tasks, Q1 Planning"
              className="w-full p-3 bg-zinc-700/80 border border-zinc-600/40 rounded-lg text-zinc-100 placeholder-zinc-500 focus:border-zinc-400/60 focus:ring-1 focus:ring-zinc-400/20 transition-colors duration-200"
              required
              disabled={loading}
              maxLength={50}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Description (optional)
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Brief description of what this board is for..."
              className="w-full p-3 bg-zinc-700/80 border border-zinc-600/40 rounded-lg text-zinc-100 placeholder-zinc-500 focus:border-zinc-400/60 focus:ring-1 focus:ring-zinc-400/20 transition-colors duration-200"
              rows={3}
              disabled={loading}
              maxLength={200}
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={!formData.name.trim() || loading}
              className="flex-1 px-4 py-3 bg-emerald-600/90 hover:bg-emerald-500/90 disabled:bg-zinc-600/50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors duration-200"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Creating...
                </span>
              ) : (
                'Create Board'
              )}
            </button>
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="px-4 py-3 bg-zinc-600/80 hover:bg-zinc-500/80 disabled:opacity-50 text-zinc-200 font-medium rounded-lg transition-colors duration-200"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
