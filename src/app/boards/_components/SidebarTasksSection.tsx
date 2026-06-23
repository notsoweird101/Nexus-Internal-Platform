// /boards/_components/SidebarTasksSection.tsx
'use client';

import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle, Calendar, ArrowRight, Clock } from 'lucide-react';
import { useUserTasks } from '../_hooks/useUserTasks';
import { useRouter } from 'next/navigation';
import {useLenisContainer} from "@/app/hooks/useLenis"

const priorityConfig = {
  high: { 
    color: 'text-red-400', 
    bg: 'bg-red-500/10', 
    border: 'border-red-500/20', 
    dot: 'bg-red-500',
    icon: AlertTriangle 
  },
  medium: { 
    color: 'text-yellow-400', 
    bg: 'bg-yellow-500/10', 
    border: 'border-yellow-500/20', 
    dot: 'bg-yellow-500',
    icon: Clock 
  },
  low: { 
    color: 'text-green-400', 
    bg: 'bg-green-500/10', 
    border: 'border-green-500/20', 
    dot: 'bg-green-500',
    icon: CheckCircle 
  }
};

export function SidebarTasksSection() {
  const { highestPriorityTasks, isLoading, tasksCount, error } = useUserTasks();
  const router = useRouter();
  const taskScrollRef = useRef<HTMLDivElement>(null);
  useLenisContainer(taskScrollRef.current);

  const formatTaskDate = (date: any) => {
    if (!date) return null;
    
    let jsDate: Date;
    
    if (date instanceof Date) {
      jsDate = date;
    } else if (date && typeof date === 'object' && 'toDate' in date) {
      jsDate = date.toDate();
    } else if (typeof date === 'object' && date.seconds) {
      jsDate = new Date(date.seconds * 1000);
    } else {
      jsDate = new Date(date);
    }
    
    if (isNaN(jsDate.getTime())) return null;
    
    const now = new Date();
    const diffInDays = Math.floor((jsDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffInDays === 0) return 'Today';
    if (diffInDays === 1) return 'Tomorrow';
    if (diffInDays === -1) return 'Yesterday';
    if (diffInDays < 0) return `${Math.abs(diffInDays)}d overdue`;
    if (diffInDays < 7) return `${diffInDays}d left`;
    
    return jsDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getTaskDateColor = (date: any) => {
    if (!date) return 'text-zinc-400';
    
    let jsDate: Date;
    
    if (date instanceof Date) {
      jsDate = date;
    } else if (date && typeof date === 'object' && 'toDate' in date) {
      jsDate = date.toDate();
    } else if (typeof date === 'object' && date.seconds) {
      jsDate = new Date(date.seconds * 1000);
    } else {
      jsDate = new Date(date);
    }
    
    if (isNaN(jsDate.getTime())) return 'text-zinc-400';
    
    const now = new Date();
    if (jsDate.getTime() < now.getTime()) return 'text-red-400';
    
    const diffInDays = Math.floor((jsDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffInDays <= 1) return 'text-yellow-400';
    
    return 'text-zinc-400';
  };

  const handleTaskClick = (boardId: string, taskId: string) => {
    router.push(`/boards?board_id=${boardId}&task_id=${taskId}`);
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-16 bg-zinc-800/20 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-6">
        <div className="text-red-400 text-lg mb-2">⚠️</div>
        <p className="text-zinc-500 text-xs">Error loading tasks</p>
      </div>
    );
  }

  if (highestPriorityTasks.length === 0) {
    return (
      <div className="text-center py-6">
        <div className="text-zinc-600 text-2xl mb-2">✅</div>
        <p className="text-zinc-500 text-xs">No pending tasks</p>
        <p className="text-zinc-600 text-xs mt-1">Great job!</p>
      </div>
    );
  }

  return (
    <div className="space-y-2" ref={taskScrollRef}>
      {highestPriorityTasks.map((task) => {
        const config = priorityConfig[task.priority as keyof typeof priorityConfig] || priorityConfig.medium;
        const formattedDate = formatTaskDate(task.dueDate);
        const dateColor = getTaskDateColor(task.dueDate);
        
        return (
          <motion.div
            key={task.id}
            onClick={() => handleTaskClick(task.boardId, task.id)}
            className="p-2.5 bg-zinc-800/20 hover:bg-zinc-800/40 border border-zinc-700/20 rounded-lg transition-all duration-200 cursor-pointer group"
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
          >
            <div className="flex items-start gap-2">
              <div className={`w-2 h-2 rounded-full mt-1.5 ${config.dot}`} />
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-medium text-zinc-100 mb-1 line-clamp-1 group-hover:text-white transition-colors">
                  {task.title}
                </h4>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 truncate mr-2">
                    {task.boardName}
                  </span>
                  {formattedDate && (
                    <span className={dateColor}>
                      {formattedDate}
                    </span>
                  )}
                </div>
              </div>
              <ArrowRight className="w-3 h-3 text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
