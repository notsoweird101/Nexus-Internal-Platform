// /boards/_hooks/useBoardAnalytics.ts
/**
 * PURPOSE: Board-specific analytics data management
 * FEATURES: Real-time board analytics, task metrics, and performance tracking
 */

'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSingleBoard } from './useSingleBoard';
import { boardAnalyticsService } from '../_services/boardAnalyticsService';
import { toDate } from '../_utils/timestampUtils'; // Import the utility function

interface AnalyticsTimeframe {
  start: Date;
  end: Date;
  period: 'week' | 'month' | 'quarter' | 'year';
}

interface TaskMetrics {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  completionRate: number;
  averageCompletionTime: number;
  byPriority: {
    high: number;
    medium: number;
    low: number;
  };
  byStatus: {
    todo: number;
    inProgress: number;
    review: number;
    done: number;
  };
}

interface ListMetrics {
  total: number;
  averageTasksPerList: number;
  mostProductiveList: {
    id: string;
    name: string;
    completionRate: number;
  };
  leastProductiveList: {
    id: string;
    name: string;
    completionRate: number;
  };
}

interface MemberMetrics {
  total: number;
  active: number;
  topPerformer: {
    userId: string;
    name: string;
    tasksCompleted: number;
    completionRate: number;
  };
  memberActivity: Array<{
    userId: string;
    name: string;
    tasksAssigned: number;
    tasksCompleted: number;
    completionRate: number;
    lastActive: Date;
  }>;
}

export function useBoardAnalytics(boardId: string) {
  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
    end: new Date(),
    period: 'month'
  });

  const { board, lists, tasks, loading: boardLoading } = useSingleBoard(boardId);

  // Fetch board analytics data
  const {
    data: analyticsData,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['board-analytics', boardId, timeframe],
    queryFn: () => boardAnalyticsService.getBoardAnalytics(boardId, timeframe),
    enabled: !!boardId && !boardLoading,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 10 * 60 * 1000, // 10 minutes
  });

  // Calculate real-time metrics from current board data
  const realtimeMetrics = useMemo(() => {
    if (!board || !lists || !tasks) return null;

    // Task metrics
    const completedTasks = tasks.filter(task => task.status === 'done' || task.isFullyCompleted);
    const pendingTasks = tasks.filter(task => task.status !== 'done' && !task.isFullyCompleted);
    const overdueTasks = tasks.filter(task => {
      if (!task.dueDate || task.status === 'done') return false;
      const dueDate = toDate(task.dueDate); // Use toDate utility function
      return dueDate < new Date();
    });

    const taskMetrics: TaskMetrics = {
      total: tasks.length,
      completed: completedTasks.length,
      pending: pendingTasks.length,
      overdue: overdueTasks.length,
      completionRate: tasks.length > 0 ? (completedTasks.length / tasks.length) * 100 : 0,
      averageCompletionTime: calculateAverageCompletionTime(completedTasks),
      byPriority: {
        high: tasks.filter(task => task.priority === 'high').length,
        medium: tasks.filter(task => task.priority === 'medium').length,
        low: tasks.filter(task => task.priority === 'low').length,
      },
      byStatus: {
        todo: tasks.filter(task => task.status === 'todo').length,
        inProgress: tasks.filter(task => task.status === 'in-progress').length,
        review: tasks.filter(task => task.status === 'review').length,
        done: tasks.filter(task => task.status === 'done').length,
      }
    };

    // List metrics
    const listMetrics: ListMetrics = calculateListMetrics(lists, tasks);

    // Member metrics
    const memberMetrics: MemberMetrics = calculateMemberMetrics(board, tasks);

    return {
      taskMetrics,
      listMetrics,
      memberMetrics,
    };
  }, [board, lists, tasks]);

  // Productivity trends data
  const trendsData = useMemo(() => {
    if (!analyticsData?.trends) return [];

    return analyticsData.trends.map(trend => ({
      date: trend.date,
      tasksCreated: trend.tasksCreated,
      tasksCompleted: trend.tasksCompleted,
      completionRate: trend.completionRate,
    }));
  }, [analyticsData]);

  // Update timeframe
  const updateTimeframe = (period: 'week' | 'month' | 'quarter' | 'year') => {
    const end = new Date();
    const start = new Date();
    
    switch (period) {
      case 'week':
        start.setDate(start.getDate() - 7);
        break;
      case 'month':
        start.setDate(start.getDate() - 30);
        break;
      case 'quarter':
        start.setDate(start.getDate() - 90);
        break;
      case 'year':
        start.setDate(start.getDate() - 365);
        break;
    }

    setTimeframe({ start, end, period });
  };

  return {
    // Data
    board,
    analyticsData,
    realtimeMetrics,
    trendsData,
    
    // Loading states
    isLoading: isLoading || boardLoading,
    error,
    
    // Actions
    refetch,
    updateTimeframe,
    
    // Current timeframe
    timeframe,
  };
}

// Helper functions
function calculateAverageCompletionTime(completedTasks: any[]): number {
  if (completedTasks.length === 0) return 0;
  
  const totalDays = completedTasks.reduce((sum, task) => {
    const createdAt = toDate(task.createdAt); // Use toDate utility function
    const completedAt = toDate(task.completedAt); // Use toDate utility function
    const days = Math.ceil((completedAt.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
    return sum + Math.max(days, 0);
  }, 0);
  
  return Math.round((totalDays / completedTasks.length) * 100) / 100;
}

function calculateListMetrics(lists: any[], tasks: any[]): ListMetrics {
  const listStats = lists.map(list => {
    const listTasks = tasks.filter(task => task.listId === list.id);
    const completedTasks = listTasks.filter(task => task.status === 'done' || task.isFullyCompleted);
    const completionRate = listTasks.length > 0 ? (completedTasks.length / listTasks.length) * 100 : 0;
    
    return {
      id: list.id,
      name: list.name,
      taskCount: listTasks.length,
      completionRate,
    };
  });

  const sortedByCompletion = [...listStats].sort((a, b) => b.completionRate - a.completionRate);
  const averageTasksPerList = lists.length > 0 ? tasks.length / lists.length : 0;

  return {
    total: lists.length,
    averageTasksPerList: Math.round(averageTasksPerList * 100) / 100,
    mostProductiveList: sortedByCompletion[0] || { id: '', name: 'N/A', completionRate: 0 },
    leastProductiveList: sortedByCompletion[sortedByCompletion.length - 1] || { id: '', name: 'N/A', completionRate: 0 },
  };
}

function calculateMemberMetrics(board: any, tasks: any[]): MemberMetrics {
  const members = board.members || [];
  const memberStats = new Map();

  // Initialize member stats
  members.forEach((memberId: string) => {
    memberStats.set(memberId, {
      userId: memberId,
      name: memberId, // You might want to fetch actual names
      tasksAssigned: 0,
      tasksCompleted: 0,
      completionRate: 0,
      lastActive: new Date(),
    });
  });

  // Calculate stats from tasks
  tasks.forEach(task => {
    if (task.assignedTo && Array.isArray(task.assignedTo)) {
      task.assignedTo.forEach((userId: string) => {
        if (memberStats.has(userId)) {
          const stats = memberStats.get(userId);
          stats.tasksAssigned++;
          
          if (task.status === 'done' || task.isFullyCompleted) {
            stats.tasksCompleted++;
          }
          
          // Update last active based on task updates
          const taskUpdated = toDate(task.updatedAt); // Use toDate utility function
          if (taskUpdated > stats.lastActive) {
            stats.lastActive = taskUpdated;
          }
        }
      });
    }
  });

  // Calculate completion rates
  const memberActivity = Array.from(memberStats.values()).map(stats => ({
    ...stats,
    completionRate: stats.tasksAssigned > 0 ? (stats.tasksCompleted / stats.tasksAssigned) * 100 : 0,
  }));

  const topPerformer = memberActivity.reduce((top, member) => 
    member.completionRate > top.completionRate ? member : top,
    memberActivity[0] || { userId: '', name: 'N/A', tasksCompleted: 0, completionRate: 0 }
  );

  const activeMembersCount = memberActivity.filter(member => 
    member.lastActive > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Active in last 7 days
  ).length;

  return {
    total: members.length,
    active: activeMembersCount,
    topPerformer,
    memberActivity: memberActivity.sort((a, b) => b.completionRate - a.completionRate),
  };
}