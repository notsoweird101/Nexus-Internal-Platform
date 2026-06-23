// /boards/[id]/_components/BoardAnalyticsDashboard.tsx
/**
 * PURPOSE: Main board analytics dashboard component
 * FEATURES: Comprehensive board analytics visualization with charts and metrics
 */

'use client';

import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  CheckCircle, 
  Clock, 
  Target,
  Calendar,
  Filter,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';
import { useBoardAnalytics } from '../_hooks/useBoardAnalytics';
import { AnalyticsChart } from './AnalyticsChart';
import { MetricCard } from './MetricCard';
import { ListPerformanceCard } from './ListPerformanceCard';
import { MemberActivityCard } from './MemberActivityCard';

const timeframeOptions = [
  { value: 'week', label: 'Last 7 days', days: 7 },
  { value: 'month', label: 'Last 30 days', days: 30 },
  { value: 'quarter', label: 'Last 3 months', days: 90 },
  { value: 'year', label: 'Last year', days: 365 },
];

export function BoardAnalyticsDashboard({ boardId }: { boardId: string }) {
  const [selectedTimeframe, setSelectedTimeframe] = useState('month');
  const [showFilters, setShowFilters] = useState(false);

  const {
    board,
    analyticsData,
    realtimeMetrics,
    trendsData,
    isLoading,
    error,
    refetch,
    updateTimeframe,
  } = useBoardAnalytics(boardId);

  const handleTimeframeChange = (value: string) => {
    setSelectedTimeframe(value);
    updateTimeframe(value as 'week' | 'month' | 'quarter' | 'year');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-zinc-600 border-t-blue-500 rounded-full mx-auto mb-4 animate-spin" />
          <p className="text-zinc-300 text-lg">Loading analytics...</p>
          <p className="text-zinc-500 text-sm mt-2">Analyzing board performance...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="text-red-400 text-6xl mb-4">📊</div>
          <h2 className="text-xl font-semibold text-zinc-100 mb-2">Analytics Unavailable</h2>
          <p className="text-zinc-400 mb-6">{error.message}</p>
          <button
            onClick={() => refetch()}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-y-auto scrollbar-thin scrollbar-track-zinc-900 scrollbar-thumb-zinc-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16">
        
        {/* Header */}
        <motion.div 
          className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8 gap-4"
          initial={{ opacity: 1, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          <div>
            <div className="flex items-center gap-3 mb-2">
              <BarChart3 className="w-8 h-8 text-blue-400" />
              <h1 className="text-3xl font-bold text-zinc-100">Board Analytics</h1>
            </div>
            <p className="text-zinc-400 text-lg">
              {board?.name && (
                <span className="text-zinc-300 font-medium">{board.name}</span>
              )} - Track productivity and performance metrics
            </p>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Timeframe Selector */}
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <select
                value={selectedTimeframe}
                onChange={(e) => handleTimeframeChange(e.target.value)}
                className="bg-zinc-800 border border-zinc-700 rounded-lg pl-10 pr-4 py-3 text-zinc-100 focus:outline-none focus:border-blue-500 transition-colors appearance-none cursor-pointer"
              >
                {timeframeOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            
            {/* Refresh Button */}
            <button
              onClick={() => refetch()}
              className="flex items-center gap-2 px-4 py-3 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg text-zinc-300 transition-colors"
            >
              <TrendingUp className="w-4 h-4" />
              Refresh
            </button>
          </div>
        </motion.div>

        {/* Summary Metrics */}
        <motion.div 
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8"
          initial={{ opacity: 1, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          <MetricCard
            title="Total Lists"
            value={analyticsData?.board?.listCount || 0}
            icon={BarChart3}
            color="blue"
            description="Active lists in board"
          />
          <MetricCard
            title="Total Tasks"
            value={analyticsData?.summary?.totalTasks || 0}
            icon={CheckCircle}
            color="green"
            description="All tasks created"
            trend={{
              value: analyticsData?.summary?.periodTasks || 0,
              label: `${analyticsData?.summary?.periodTasks || 0} this period`
            }}
          />
          <MetricCard
            title="Completion Rate"
            value={`${analyticsData?.summary?.overallCompletionRate?.toFixed(1) || 0}%`}
            icon={Target}
            color="purple"
            description="Overall completion rate"
            trend={{
              value: analyticsData?.summary?.periodCompletionRate || 0,
              label: `${analyticsData?.summary?.periodCompletionRate?.toFixed(1) || 0}% this period`
            }}
          />
          <MetricCard
            title="Team Members"
            value={analyticsData?.board?.memberCount || 0}
            icon={Users}
            color="orange"
            description="Active collaborators"
          />
        </motion.div>

        {/* Real-time Metrics */}
        {realtimeMetrics && (
          <motion.div 
            className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8"
            initial={{ opacity: 1, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-zinc-100">Task Status</h3>
                <CheckCircle className="w-5 h-5 text-green-400" />
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Completed</span>
                  <span className="text-green-400 font-medium">{realtimeMetrics.taskMetrics.completed}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Pending</span>
                  <span className="text-yellow-400 font-medium">{realtimeMetrics.taskMetrics.pending}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Overdue</span>
                  <span className="text-red-400 font-medium">{realtimeMetrics.taskMetrics.overdue}</span>
                </div>
              </div>
            </div>

            <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-zinc-100">Priority Distribution</h3>
                <Target className="w-5 h-5 text-purple-400" />
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">High Priority</span>
                  <span className="text-red-400 font-medium">{realtimeMetrics.taskMetrics.byPriority.high}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Medium Priority</span>
                  <span className="text-yellow-400 font-medium">{realtimeMetrics.taskMetrics.byPriority.medium}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Low Priority</span>
                  <span className="text-green-400 font-medium">{realtimeMetrics.taskMetrics.byPriority.low}</span>
                </div>
              </div>
            </div>

            <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-zinc-100">Performance</h3>
                <TrendingUp className="w-5 h-5 text-blue-400" />
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Avg. Completion</span>
                  <span className="text-blue-400 font-medium">{realtimeMetrics.taskMetrics.averageCompletionTime.toFixed(1)} days</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Success Rate</span>
                  <span className="text-green-400 font-medium">{realtimeMetrics.taskMetrics.completionRate.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-400">Tasks/List</span>
                  <span className="text-purple-400 font-medium">{realtimeMetrics.listMetrics.averageTasksPerList.toFixed(1)}</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Productivity Trends */}
          <motion.div
            initial={{ opacity: 1, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <AnalyticsChart
              title="Productivity Trends"
              type="line"
              data={trendsData}
              height={350}
              showLegend={true}
            />
          </motion.div>

          {/* Task Completion */}
          <motion.div
            initial={{ opacity: 1, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <AnalyticsChart
              title="Daily Task Activity"
              type="bar"
              data={trendsData}
              height={350}
              showLegend={true}
            />
          </motion.div>
        </div>

        {/* Detailed Analytics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* List Performance */}
          <motion.div
            initial={{ opacity: 1, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <ListPerformanceCard 
              lists={analyticsData?.listPerformance || []} 
              title="List Performance"
            />
          </motion.div>

          {/* Member Activity */}
          <motion.div
            initial={{ opacity: 1, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <MemberActivityCard 
              members={analyticsData?.memberActivity || []} 
              title="Team Activity"
            />
          </motion.div>
        </div>

        {/* Productivity Insights */}
        {analyticsData?.productivity && (
          <motion.div
            className="mt-8"
            initial={{ opacity: 1, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.7, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6">
              <h3 className="text-xl font-semibold text-zinc-100 mb-6 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-400" />
                Productivity Insights
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-400 mb-2">
                    {analyticsData.productivity.averageTasksPerDay}
                  </div>
                  <div className="text-zinc-400 text-sm">Tasks per day</div>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-400 mb-2">
                    {analyticsData.productivity.taskVelocity}
                  </div>
                  <div className="text-zinc-400 text-sm">Avg. completion time (days)</div>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-400 mb-2">
                    {analyticsData.productivity.totalDaysTracked}
                  </div>
                  <div className="text-zinc-400 text-sm">Days tracked</div>
                </div>
              </div>
              
              {analyticsData.productivity.mostProductiveDay !== 'N/A' && (
                <div className="mt-6 p-4 bg-zinc-700/30 rounded-lg">
                  <p className="text-zinc-300 text-center">
                    <span className="text-zinc-400">Most productive day:</span>{' '}
                    <span className="text-blue-400 font-medium">
                      {new Date(analyticsData.productivity.mostProductiveDay).toLocaleDateString()}
                    </span>
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
