// /boards/_utils/migrateLinkPreviews.ts
/**
 * PURPOSE: Migration utility to add link previews to existing tasks
 * USAGE: Run this once to update existing tasks with link previews
 */

import { useState, useCallback } from 'react';
import { ref as dbRef, get, set } from 'firebase/database';
import { database } from '../../utils/init-firebase';
import { extractMultipleLinkPreviews } from '../_services/linkPreviewService';
import { BoardTask } from '../_types/board.types';

interface MigrationProgress {
  totalTasks: number;
  processedTasks: number;
  successfulTasks: number;
  failedTasks: number;
  errors: string[];
}

/**
 * Migrate a single board's tasks to include link previews
 */
export async function migrateBoardLinkPreviews(
  boardId: string,
  onProgress?: (progress: MigrationProgress) => void
): Promise<MigrationProgress> {
  const progress: MigrationProgress = {
    totalTasks: 0,
    processedTasks: 0,
    successfulTasks: 0,
    failedTasks: 0,
    errors: []
  };

  try {
    console.log(`🔄 Starting migration for board: ${boardId}`);

    // Get all tasks for the board
    const tasksRef = dbRef(database, `boards/${boardId}/tasks`);
    const tasksSnapshot = await get(tasksRef);

    if (!tasksSnapshot.exists()) {
      console.log('No tasks found for board');
      return progress;
    }

    const tasksData = tasksSnapshot.val();
    const taskEntries = Object.entries(tasksData as Record<string, BoardTask>);
    
    progress.totalTasks = taskEntries.length;
    console.log(`📊 Found ${progress.totalTasks} tasks to migrate`);

    // Process tasks one by one to avoid rate limiting
    for (const [taskId, task] of taskEntries) {
      try {
        // Check if task already has link previews
        if (task.linkPreviews && task.linkPreviews.length > 0) {
          console.log(`⏭️ Task ${taskId} already has link previews, skipping`);
          progress.processedTasks++;
          progress.successfulTasks++;
          onProgress?.(progress);
          continue;
        }

        // Check if task has links to process
        if (!task.links || task.links.length === 0) {
          console.log(`⏭️ Task ${taskId} has no links, skipping`);
          progress.processedTasks++;
          progress.successfulTasks++;
          onProgress?.(progress);
          continue;
        }

        console.log(`🔄 Processing task ${taskId} with ${task.links.length} links`);

        // Extract link previews for this task
        const linkPreviews = await extractMultipleLinkPreviews(task.links, taskId, 3);

        // Update the task with link previews
        const taskRef = dbRef(database, `boards/${boardId}/tasks/${taskId}`);
        await set(taskRef, {
          ...task,
          linkPreviews,
          updatedAt: new Date().toISOString()
        });

        console.log(`✅ Task ${taskId} updated with ${linkPreviews.length} link previews`);
        progress.successfulTasks++;

        // Add delay between requests to be respectful to the API
        await new Promise(resolve => setTimeout(resolve, 1500));

      } catch (error) {
        const errorMessage = `Failed to process task ${taskId}: ${error instanceof Error ? error.message : 'Unknown error'}`;
        console.error('❌', errorMessage);
        progress.errors.push(errorMessage);
        progress.failedTasks++;
      }

      progress.processedTasks++;
      onProgress?.(progress);
    }

    console.log(`🎉 Migration completed for board ${boardId}:`, {
      total: progress.totalTasks,
      successful: progress.successfulTasks,
      failed: progress.failedTasks
    });

    return progress;

  } catch (error) {
    const errorMessage = `Migration failed for board ${boardId}: ${error instanceof Error ? error.message : 'Unknown error'}`;
    console.error('❌', errorMessage);
    progress.errors.push(errorMessage);
    return progress;
  }
}

/**
 * Migrate all boards' tasks to include link previews
 */
export async function migrateAllBoardsLinkPreviews(
  onProgress?: (boardId: string, progress: MigrationProgress) => void
): Promise<Record<string, MigrationProgress>> {
  const results: Record<string, MigrationProgress> = {};

  try {
    console.log('🚀 Starting migration for all boards');

    // Get all boards
    const boardsRef = dbRef(database, 'boards');
    const boardsSnapshot = await get(boardsRef);

    if (!boardsSnapshot.exists()) {
      console.log('No boards found');
      return results;
    }

    const boardsData = boardsSnapshot.val();
    const boardIds = Object.keys(boardsData);

    console.log(`📊 Found ${boardIds.length} boards to migrate`);

    // Process each board
    for (const boardId of boardIds) {
      console.log(`\n🔄 Migrating board: ${boardId}`);
      
      const progress = await migrateBoardLinkPreviews(boardId, (progress) => {
        onProgress?.(boardId, progress);
      });

      results[boardId] = progress;

      // Add delay between boards
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    console.log('\n🎉 All boards migration completed');
    return results;

  } catch (error) {
    console.error('❌ Global migration failed:', error);
    throw error;
  }
}

/**
 * Get migration status for a board (check how many tasks need migration)
 */
export async function getMigrationStatus(boardId: string): Promise<{
  totalTasks: number;
  tasksWithLinks: number;
  tasksWithPreviews: number;
  tasksNeedingMigration: number;
}> {
  try {
    const tasksRef = dbRef(database, `boards/${boardId}/tasks`);
    const tasksSnapshot = await get(tasksRef);

    if (!tasksSnapshot.exists()) {
      return {
        totalTasks: 0,
        tasksWithLinks: 0,
        tasksWithPreviews: 0,
        tasksNeedingMigration: 0
      };
    }

    const tasksData = tasksSnapshot.val();
    const tasks = Object.values(tasksData as Record<string, BoardTask>);

    const totalTasks = tasks.length;
    const tasksWithLinks = tasks.filter(task => task.links && task.links.length > 0).length;
    const tasksWithPreviews = tasks.filter(task => task.linkPreviews && task.linkPreviews.length > 0).length;
    const tasksNeedingMigration = tasks.filter(task => 
      task.links && task.links.length > 0 && 
      (!task.linkPreviews || task.linkPreviews.length === 0)
    ).length;

    return {
      totalTasks,
      tasksWithLinks,
      tasksWithPreviews,
      tasksNeedingMigration
    };
  } catch (error) {
    console.error('Error getting migration status:', error);
    throw error;
  }
}

/**
 * React hook for running migration with progress tracking
 */
export function useLinkPreviewMigration() {
  const [migrating, setMigrating] = useState(false);
  const [progress, setProgress] = useState<Record<string, MigrationProgress>>({});
  const [currentBoard, setCurrentBoard] = useState<string | null>(null);

  const runMigration = useCallback(async (boardId?: string) => {
    setMigrating(true);
    setProgress({});
    setCurrentBoard(null);

    try {
      if (boardId) {
        // Migrate single board
        setCurrentBoard(boardId);
        const result = await migrateBoardLinkPreviews(boardId, (progress) => {
          setProgress(prev => ({ ...prev, [boardId]: progress }));
        });
        setProgress({ [boardId]: result });
      } else {
        // Migrate all boards
        const results = await migrateAllBoardsLinkPreviews((boardId, progress) => {
          setCurrentBoard(boardId);
          setProgress(prev => ({ ...prev, [boardId]: progress }));
        });
        setProgress(results);
      }
    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    } finally {
      setMigrating(false);
      setCurrentBoard(null);
    }
  }, []);

  const getMigrationStatusForBoard = useCallback(async (boardId: string) => {
    return await getMigrationStatus(boardId);
  }, []);

  return {
    migrating,
    progress,
    currentBoard,
    runMigration,
    getMigrationStatusForBoard
  };
}

/**
 * Cleanup old cached link previews (utility function)
 */
export async function cleanupOldLinkPreviews(): Promise<void> {
  try {
    const previewsRef = dbRef(database, 'linkPreviews');
    const snapshot = await get(previewsRef);
    
    if (!snapshot.exists()) return;
    
    const previews = snapshot.val();
    const cutoffDate = Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 days ago
    
    const deletePromises: Promise<void>[] = [];
    
    Object.entries(previews).forEach(([key, preview]: [string, any]) => {
      const extractedAt = new Date(preview.extractedAt).getTime();
      if (extractedAt < cutoffDate) {
        deletePromises.push(
          set(dbRef(database, `linkPreviews/${key}`), null)
        );
      }
    });
    
    await Promise.all(deletePromises);
    console.log(`Cleaned up ${deletePromises.length} old link previews`);
  } catch (error) {
    console.error('Error cleaning up old previews:', error);
  }
}

/**
 * Validate task integrity after migration
 */
export async function validateTaskIntegrity(boardId: string): Promise<{
  tasksWithPreviews: number;
  tasksWithBrokenLinks: number;
  totalStorage: number;
}> {
  try {
    const tasksRef = dbRef(database, `boards/${boardId}/tasks`);
    const tasksSnapshot = await get(tasksRef);

    if (!tasksSnapshot.exists()) {
      return {
        tasksWithPreviews: 0,
        tasksWithBrokenLinks: 0,
        totalStorage: 0
      };
    }

    const tasksData = tasksSnapshot.val();
    const tasks = Object.values(tasksData as Record<string, BoardTask>);

    let tasksWithPreviews = 0;
    let tasksWithBrokenLinks = 0;
    let totalStorage = 0;

    for (const task of tasks) {
      if (task.linkPreviews && task.linkPreviews.length > 0) {
        tasksWithPreviews++;
        
        // Estimate storage usage (rough calculation)
        task.linkPreviews.forEach(preview => {
          if (preview.screenshot) totalStorage += 500; // ~500KB per screenshot
          if (preview.logo) totalStorage += 50; // ~50KB per logo
          if (preview.image) totalStorage += 300; // ~300KB per image
        });
      }

      if (task.links && task.links.length > 0) {
        // Check for potentially broken links
        const hasInvalidLinks = task.links.some(link => {
          try {
            new URL(link);
            return false;
          } catch {
            return true;
          }
        });
        
        if (hasInvalidLinks) {
          tasksWithBrokenLinks++;
        }
      }
    }

    return {
      tasksWithPreviews,
      tasksWithBrokenLinks,
      totalStorage // in KB
    };

  } catch (error) {
    console.error('Error validating task integrity:', error);
    throw error;
  }
}