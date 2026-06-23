// hooks/useTaskFiltering.ts
import { useMemo } from 'react';
import { useTaskPermissions, useCurrentUserId } from '@/app/hooks/usePermissions';
import { BoardTask } from '../_types/board.types';

export const useTaskFiltering = () => {
  const { canViewAll, canViewOwn } = useTaskPermissions();
  const currentUserId = useCurrentUserId();

  const filterTasks = useMemo(() => {
    return (tasks: BoardTask[]): BoardTask[] => {
      // ✅ Admin/Team Lead: Show all tasks
      if (canViewAll) {
        return tasks;
      }
      
      // ✅ Regular user: Show only assigned tasks
      if (canViewOwn && currentUserId) {
        return tasks.filter(task => 
          task.assignedTo && task.assignedTo.includes(currentUserId)
        );
      }
      
      // ✅ No permissions: Show no tasks
      return [];
    };
  }, [canViewAll, canViewOwn, currentUserId]);

  return {
    filterTasks,
    canViewAll,
    canViewOwn,
    currentUserId,
    // Helper to check if a specific task should be visible
    isTaskVisible: (task: BoardTask): boolean => {
      if (canViewAll) return true;
      if (canViewOwn && currentUserId) {
        return task.assignedTo && task.assignedTo.includes(currentUserId);
      }
      return false;
    }
  };
};
