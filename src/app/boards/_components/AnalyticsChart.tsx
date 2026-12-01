// /boards/[id]/_components/AnalyticsChart.tsx
/**
 * PURPOSE: Reusable chart component for analytics visualization
 * FEATURES: Line, bar, and area charts with responsive design
 */

'use client';

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, BarChart3 } from 'lucide-react';

interface ChartDataPoint {
  date: string;
  tasksCreated: number;
  tasksCompleted: number;
  completionRate: number;
}

interface AnalyticsChartProps {
  title: string;
  type: 'line' | 'bar' | 'area';
  data: ChartDataPoint[];
  height?: number;
  showLegend?: boolean;
}

export function AnalyticsChart({ 
  title, 
  type, 
  data, 
  height = 300, 
  showLegend = false 
}: AnalyticsChartProps) {
  // Calculate chart dimensions and scales
  const chartData = useMemo(() => {
    if (!data || data.length === 0) return null;

    const maxTasks = Math.max(...data.map(d => Math.max(d.tasksCreated, d.tasksCompleted)));
    const maxRate = Math.max(...data.map(d => d.completionRate));
    
    return {
      points: data,
      maxTasks: maxTasks || 10,
      maxRate: maxRate || 100,
      width: 100, // percentage
      height: height - 80, // account for padding and labels
    };
  }, [data, height]);

  if (!chartData || chartData.points.length === 0) {
    return (
      <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-5 h-5 text-zinc-400" />
          <h3 className="text-lg font-semibold text-zinc-100">{title}</h3>
        </div>
        <div className="flex items-center justify-center h-64 text-zinc-500">
          <div className="text-center">
            <div className="text-4xl mb-2">📊</div>
            <p>No data available</p>
          </div>
        </div>
      </div>
    );
  }

  const renderLineChart = () => {
    const points = chartData.points;
    const stepX = chartData.width / (points.length - 1 || 1);
    
    // Generate path for tasks created
    const createdPath = points.map((point, index) => {
      const x = index * stepX;
      const y = chartData.height - (point.tasksCreated / chartData.maxTasks) * chartData.height;
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');

    // Generate path for tasks completed
    const completedPath = points.map((point, index) => {
      const x = index * stepX;
      const y = chartData.height - (point.tasksCompleted / chartData.maxTasks) * chartData.height;
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');

    return (
      <svg width="100%" height={chartData.height + 40} className="overflow-visible">
        {/* Grid lines */}
        {[0, 25, 50, 75, 100].map(percent => (
          <line
            key={percent}
            x1="0"
            y1={chartData.height - (percent / 100) * chartData.height}
            x2={chartData.width}
            y2={chartData.height - (percent / 100) * chartData.height}
            stroke="#3f3f46"
            strokeWidth="1"
            opacity="0.3"
          />
        ))}
        
        {/* Tasks Created Line */}
        <motion.path
          d={createdPath}
          fill="none"
          stroke="#3b82f6"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray="1 1"
          initial={{ strokeDashoffset: 1 }}
          animate={{ strokeDashoffset: 0 }}
          transition={{ duration: 1.5, ease: "easeInOut" }}
        />
        
        {/* Tasks Completed Line */}
        <motion.path
          d={completedPath}
          fill="none"
          stroke="#10b981"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray="1 1"
          initial={{ strokeDashoffset: 1 }}
          animate={{ strokeDashoffset: 0 }}
          transition={{ duration: 1.5, delay: 0.3, ease: "easeInOut" }}
        />
        
        {/* Data points */}
        {points.map((point, index) => {
          const x = index * stepX;
          const createdY = chartData.height - (point.tasksCreated / chartData.maxTasks) * chartData.height;
          const completedY = chartData.height - (point.tasksCompleted / chartData.maxTasks) * chartData.height;
          
          return (
            <g key={index}>
              <motion.circle
                cx={x}
                cy={createdY}
                r="4"
                fill="#3b82f6"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.5 + index * 0.1, duration: 0.3 }}
              />
              <motion.circle
                cx={x}
                cy={completedY}
                r="4"
                fill="#10b981"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.8 + index * 0.1, duration: 0.3 }}
              />
            </g>
          );
        })}
        
        {/* Y-axis labels */}
        {[0, 25, 50, 75, 100].map(percent => (
          <text
            key={percent}
            x="-10"
            y={chartData.height - (percent / 100) * chartData.height + 4}
            fill="#71717a"
            fontSize="12"
            textAnchor="end"
          >
            {Math.round((percent / 100) * chartData.maxTasks)}
          </text>
        ))}
      </svg>
    );
  };

  const renderBarChart = () => {
    const points = chartData.points;
    const barWidth = chartData.width / points.length * 0.8;
    const barSpacing = chartData.width / points.length * 0.2;
    
    return (
      <svg width="100%" height={chartData.height + 40} className="overflow-visible">
        {/* Grid lines */}
        {[0, 25, 50, 75, 100].map(percent => (
          <line
            key={percent}
            x1="0"
            y1={chartData.height - (percent / 100) * chartData.height}
            x2={chartData.width}
            y2={chartData.height - (percent / 100) * chartData.height}
            stroke="#3f3f46"
            strokeWidth="1"
            opacity="0.3"
          />
        ))}
        
        {/* Bars */}
        {points.map((point, index) => {
          const x = index * (chartData.width / points.length) + barSpacing / 2;
          const createdHeight = (point.tasksCreated / chartData.maxTasks) * chartData.height;
          const completedHeight = (point.tasksCompleted / chartData.maxTasks) * chartData.height;
          
          return (
            <g key={index}>
              {/* Tasks Created Bar */}
              <motion.rect
                x={x}
                y={chartData.height - createdHeight}
                width={barWidth / 2}
                height={createdHeight}
                fill="#3b82f6"
                rx="2"
                initial={{ height: 0, y: chartData.height }}
                animate={{ height: createdHeight, y: chartData.height - createdHeight }}
                transition={{ delay: index * 0.1, duration: 0.6, ease: "easeInOut" }}
              />
              
              {/* Tasks Completed Bar */}
              <motion.rect
                x={x + barWidth / 2}
                y={chartData.height - completedHeight}
                width={barWidth / 2}
                height={completedHeight}
                fill="#10b981"
                rx="2"
                initial={{ height: 0, y: chartData.height }}
                animate={{ height: completedHeight, y: chartData.height - completedHeight }}
                transition={{ delay: 0.3 + index * 0.1, duration: 0.6, ease: "easeInOut" }}
              />
            </g>
          );
        })}
        
        {/* Y-axis labels */}
        {[0, 25, 50, 75, 100].map(percent => (
          <text
            key={percent}
            x="-10"
            y={chartData.height - (percent / 100) * chartData.height + 4}
            fill="#71717a"
            fontSize="12"
            textAnchor="end"
          >
            {Math.round((percent / 100) * chartData.maxTasks)}
          </text>
        ))}
      </svg>
    );
  };

  return (
    <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-blue-400" />
          <h3 className="text-lg font-semibold text-zinc-100">{title}</h3>
        </div>
        
        {showLegend && (
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span className="text-zinc-400">Created</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span className="text-zinc-400">Completed</span>
            </div>
          </div>
        )}
      </div>
      
      <div className="relative">
        {type === 'line' && renderLineChart()}
        {type === 'bar' && renderBarChart()}
        
        {/* X-axis labels */}
        <div className="flex justify-between mt-4 text-xs text-zinc-500">
          {chartData.points.map((point, index) => (
            <span key={index} className="text-center">
              {new Date(point.date).toLocaleDateString('en-US', { 
                month: 'short', 
                day: 'numeric' 
              })}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
