// /boards/[id]/_components/ListPerformanceCard.tsx
/**
 * PURPOSE: Display list performance metrics and rankings
 * FEATURES: Completion rates, task counts, and performance indicators
 */

'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { List, TrendingUp, TrendingDown, Target } from 'lucide-react';

interface ListPerformance {
  id: string;
  name: string;
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  averageTasksPerDay: number;
}

interface ListPerformanceCardProps {
  lists: ListPerformance[];
  title: string;
}

export function ListPerformanceCard({ lists, title }: ListPerformanceCardProps) {
  const sortedLists = lists.sort((a, b) => b.completionRate - a.completionRate);
  
  const getPerformanceColor = (rate: number) => {
    if (rate >= 80) return 'text-green-400';
    if (rate >= 60) return 'text-yellow-400';
    if (rate >= 40) return 'text-orange-400';
    return 'text-red-400';
  };

  const getPerformanceIcon = (rate: number) => {
    if (rate >= 60) return TrendingUp;
    return TrendingDown;
  };

  return (
    <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6">
      <div className="flex items-center gap-2 mb-6">
        <List className="w-5 h-5 text-blue-400" />
        <h3 className="text-lg font-semibold text-zinc-100">{title}</h3>
      </div>
      
      {sortedLists.length === 0 ? (
        <div className="text-center py-8 text-zinc-500">
          <Target className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>No list data available</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedLists.slice(0, 5).map((list, index) => {
            const PerformanceIcon = getPerformanceIcon(list.completionRate);
            
            return (
              <motion.div
                key={list.id}
                className="flex items-center justify-between p-3 bg-zinc-700/30 rounded-lg hover:bg-zinc-700/50 transition-colors"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1, duration: 0.3 }}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="flex items-center justify-center w-8 h-8 bg-zinc-600/50 rounded-full text-sm font-medium text-zinc-300">
                    {index + 1}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-zinc-100 truncate">{list.name}</h4>
                    <div className="flex items-center gap-4 text-xs text-zinc-400 mt-1">
                      <span>{list.totalTasks} tasks</span>
                      <span>{list.completedTasks} completed</span>
                      {list.averageTasksPerDay > 0 && (
                        <span>{list.averageTasksPerDay} per day</span>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <PerformanceIcon className={`w-4 h-4 ${getPerformanceColor(list.completionRate)}`} />
                  <span className={`font-medium ${getPerformanceColor(list.completionRate)}`}>
                    {list.completionRate.toFixed(1)}%
                  </span>
                </div>
              </motion.div>
            );
          })}
          
          {sortedLists.length > 5 && (
            <div className="text-center pt-2">
              <span className="text-zinc-500 text-sm">
                +{sortedLists.length - 5} more lists
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
