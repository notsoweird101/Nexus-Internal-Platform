// app/analytics/_charts/ComparisonChart.tsx

"use client";

import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { motion } from "framer-motion";

interface ComparisonData {
  itemId: string;
  evalType: string;
  category?: string;
  evalName?: string;
  cycles: {
    cycleId: string;
    success: number;
    failure: number;
    promptCount: number;
  }[];
  metadata: {
    name: string;
    totalCycles: number;
    avgSuccess: number;
    trend: 'up' | 'down' | 'stable';
  };
}

interface ComparisonItem {
  id: string;
  label: string;
  displayPath: string;
}

interface ComparisonChartProps {
  data: ComparisonData[];
  items: ComparisonItem[];
}

export default function ComparisonChart({ data, items }: ComparisonChartProps) {
  // Transform data for chart
  const chartData = data.map((item, index) => {
    const colors = [
      '#3B82F6', '#EF4444', '#10B981', '#F59E0B', 
      '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'
    ];
    
    return {
      name: item.metadata.name,
      avgSuccess: Math.round(item.metadata.avgSuccess * 100) / 100,
      totalCycles: item.metadata.totalCycles,
      trend: item.metadata.trend,
      color: colors[index % colors.length],
      fullPath: items.find(i => i.id === item.itemId)?.displayPath || ''
    };
  });

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-zinc-800 border border-zinc-600 rounded-lg p-3 shadow-xl">
          <p className="text-white font-medium mb-1">{label}</p>
          <p className="text-zinc-300 text-sm mb-2">{data.fullPath}</p>
          <div className="space-y-1">
            <p className="text-green-400">
              Success Rate: <span className="font-medium">{data.avgSuccess}%</span>
            </p>
            <p className="text-blue-400">
              Total Cycles: <span className="font-medium">{data.totalCycles}</span>
            </p>
            <p className={`${
              data.trend === 'up' ? 'text-green-400' : 
              data.trend === 'down' ? 'text-red-400' : 'text-gray-400'
            }`}>
              Trend: <span className="font-medium capitalize">{data.trend}</span>
            </p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="w-full"
    >
      <div className="mb-6">
        <h4 className="text-lg font-semibold text-white mb-2">Success Rate Comparison</h4>
        <p className="text-zinc-400 text-sm">Average success rates across all selected cycles</p>
      </div>
      
      <div className="bg-zinc-900/50 rounded-lg p-4">
        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis 
              dataKey="name" 
              stroke="#9CA3AF"
              angle={-45}
              textAnchor="end"
              height={80}
              interval={0}
              tick={{ fontSize: 12 }}
            />
            <YAxis stroke="#9CA3AF" tick={{ fontSize: 12 }} />
            <Tooltip content={<CustomTooltip />} />
            <Bar 
              dataKey="avgSuccess" 
              fill="#3B82F6"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Summary Stats */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 rounded-lg p-4">
          <h5 className="text-green-400 font-medium mb-1">Highest Success Rate</h5>
          <p className="text-white text-lg font-bold">
            {Math.max(...chartData.map(d => d.avgSuccess)).toFixed(1)}%
          </p>
          <p className="text-green-300 text-sm">
            {chartData.find(d => d.avgSuccess === Math.max(...chartData.map(d => d.avgSuccess)))?.name}
          </p>
        </div>
        
        <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 rounded-lg p-4">
          <h5 className="text-blue-400 font-medium mb-1">Average Success Rate</h5>
          <p className="text-white text-lg font-bold">
            {(chartData.reduce((sum, d) => sum + d.avgSuccess, 0) / chartData.length).toFixed(1)}%
          </p>
          <p className="text-blue-300 text-sm">Across all comparisons</p>
        </div>
        
        <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 rounded-lg p-4">
          <h5 className="text-purple-400 font-medium mb-1">Total Evaluations</h5>
          <p className="text-white text-lg font-bold">{chartData.length}</p>
          <p className="text-purple-300 text-sm">Items compared</p>
        </div>
      </div>
    </motion.div>
  );
}