// /boards/_components/LinkPreviewMigration.tsx
/**
 * PURPOSE: Admin component to migrate existing tasks to include link previews
 * UPDATED: Now uses RBAC system for permission checking
 */

'use client';

import React, { useState, useEffect } from 'react';
import { useLinkPreviewMigration } from '../../_utils/migrateLinkPreviews';
import { useIsAdmin } from '@/app/hooks/usePermissions'; // ✅ UPDATED: Use RBAC hook

interface MigrationComponentProps {
  boardId?: string; // If provided, only migrate this board
  onComplete?: () => void;
}

export function LinkPreviewMigration({ boardId, onComplete }: MigrationComponentProps) {
  // ✅ UPDATED: Use RBAC hook instead of useUserRole
  const isGlobalAdmin = useIsAdmin();
  const { migrating, progress, currentBoard, runMigration, getMigrationStatusForBoard } = useLinkPreviewMigration();
  
  const [migrationStatus, setMigrationStatus] = useState<{
    totalTasks: number;
    tasksWithLinks: number;
    tasksWithPreviews: number;
    tasksNeedingMigration: number;
  } | null>(null);
  
  const [showConfirmation, setShowConfirmation] = useState(false);

  // Check migration status on component mount
  useEffect(() => {
    if (boardId && isGlobalAdmin) {
      getMigrationStatusForBoard(boardId).then(setMigrationStatus);
    }
  }, [boardId, isGlobalAdmin, getMigrationStatusForBoard]);

  const handleStartMigration = async () => {
    try {
      await runMigration(boardId);
      setShowConfirmation(false);
      onComplete?.();
      
      // Refresh status after migration
      if (boardId) {
        const status = await getMigrationStatusForBoard(boardId);
        setMigrationStatus(status);
      }
    } catch (error) {
      console.error('Migration failed:', error);
    }
  };

  // ✅ UPDATED: Only show to global admins using RBAC
  if (!isGlobalAdmin) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
        <div className="flex items-center gap-2 text-red-400">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <span className="font-medium">Access Denied</span>
        </div>
        <p className="text-sm text-red-300 mt-1">
          This migration tool is only available to administrators.
        </p>
      </div>
    );
  }

  // Don't show if no migration needed
  if (migrationStatus && migrationStatus.tasksNeedingMigration === 0) {
    return (
      <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
        <div className="flex items-center gap-2 text-green-400">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span className="font-medium">All tasks are up to date</span>
        </div>
        <p className="text-sm text-green-300 mt-1">
          All tasks with links already have rich link previews.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-zinc-100 mb-2">
            Link Preview Migration
          </h3>
          <p className="text-sm text-zinc-400">
            Upgrade existing tasks to include rich link previews with screenshots and metadata.
          </p>
          {/* ✅ ADDED: Admin indicator */}
          <p className="text-xs text-emerald-400 mt-1">
            🔑 Administrator Tool
          </p>
        </div>
        
        {migrationStatus && (
          <div className="text-right">
            <div className="text-sm text-zinc-400">Migration Status</div>
            <div className="text-lg font-medium text-zinc-100">
              {migrationStatus.tasksNeedingMigration} tasks need upgrade
            </div>
          </div>
        )}
      </div>

      {/* Migration Status Details */}
      {migrationStatus && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-zinc-700/50 rounded-lg p-3">
            <div className="text-2xl font-bold text-zinc-100">{migrationStatus.totalTasks}</div>
            <div className="text-xs text-zinc-400">Total Tasks</div>
          </div>
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
            <div className="text-2xl font-bold text-blue-400">{migrationStatus.tasksWithLinks}</div>
            <div className="text-xs text-blue-300">With Links</div>
          </div>
          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
            <div className="text-2xl font-bold text-green-400">{migrationStatus.tasksWithPreviews}</div>
            <div className="text-xs text-green-300">With Previews</div>
          </div>
          <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
            <div className="text-2xl font-bold text-yellow-400">{migrationStatus.tasksNeedingMigration}</div>
            <div className="text-xs text-yellow-300">Need Migration</div>
          </div>
        </div>
      )}

      {/* Migration Progress */}
      {migrating && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-zinc-300">
              {currentBoard ? `Migrating board: ${currentBoard}` : 'Preparing migration...'}
            </span>
            <span className="text-sm text-zinc-400">
              {Object.values(progress).reduce((acc, p) => acc + p.processedTasks, 0)} / {Object.values(progress).reduce((acc, p) => acc + p.totalTasks, 0)} tasks
            </span>
          </div>
          
          {Object.entries(progress).map(([boardId, boardProgress]) => (
            <div key={boardId} className="mb-3">
              <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                <span>Board: {boardId}</span>
                <span>{boardProgress.processedTasks}/{boardProgress.totalTasks}</span>
              </div>
              <div className="w-full bg-zinc-700 rounded-full h-2">
                <div 
                  className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
                  style={{ 
                    width: `${boardProgress.totalTasks > 0 ? (boardProgress.processedTasks / boardProgress.totalTasks) * 100 : 0}%` 
                  }}
                />
              </div>
              {boardProgress.errors.length > 0 && (
                <div className="text-xs text-red-400 mt-1">
                  {boardProgress.errors.length} error(s) occurred
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-3">
        {!migrating && !showConfirmation && (
          <button
            onClick={() => setShowConfirmation(true)}
            disabled={migrationStatus?.tasksNeedingMigration === 0}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white rounded-lg transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Start Migration
          </button>
        )}

        {showConfirmation && !migrating && (
          <div className="flex gap-2">
            <button
              onClick={handleStartMigration}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-2"
            >
              <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Confirm Migration
            </button>
            <button
              onClick={() => setShowConfirmation(false)}
              className="px-4 py-2 text-zinc-400 hover:text-zinc-300 transition-colors"
            >
              Cancel
            </button>
          </div>
        )}

        {migrating && (
          <button
            disabled
            className="px-4 py-2 bg-zinc-700 text-zinc-500 rounded-lg flex items-center gap-2"
          >
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-emerald-500"></div>
            Migrating...
          </button>
        )}
      </div>

      {/* Information */}
      <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg">
        <div className="flex items-start gap-2">
          <svg className="w-5 h-5 text-blue-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="text-sm text-blue-300">
            <p className="font-medium mb-1">What this migration does:</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Extracts rich metadata (titles, descriptions) from existing task links</li>
              <li>Downloads and stores website screenshots in Firebase Storage</li>
              <li>Caches results to improve performance</li>
              <li>Makes API calls to Microlink.io (rate limited to be respectful)</li>
              <li>Processes one task at a time to avoid overwhelming the API</li>
            </ul>
            <p className="mt-2 text-xs text-blue-400">
              <strong>Note:</strong> This process may take several minutes for boards with many links.
            </p>
          </div>
        </div>
      </div>

      {/* ✅ ADDED: Security notice */}
      <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg">
        <div className="flex items-start gap-2">
          <svg className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <div className="text-xs text-amber-300">
            <strong>Administrator Access Required:</strong> This migration tool modifies task data and requires administrator privileges. Use with caution in production environments.
          </div>
        </div>
      </div>
    </div>
  );
}
