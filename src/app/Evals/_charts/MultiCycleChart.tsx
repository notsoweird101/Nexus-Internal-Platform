// app/analytics/_charts/MultiCycleChart.tsx

"use client";

import React from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { motion } from "framer-motion";

interface ComparisonData {
  itemId: string;
  metadata: {
    name: string;
  };
  cycles: {
    cycleId: string;
    success: number;
    failure: number;
    promptCount: number;
    date?: Date | null;
  }[];
}

interface ComparisonItem {
  id: string;
  label: string;
}

interface MultiCycleChartProps {
  data: ComparisonData[];
  items: ComparisonItem[];
}

export default function MultiCycleChart({ data, items }: MultiCycleChartProps) {
  // Get cycles that actually have data (intersection of all items' cycles)
  const getAllCyclesWithData = () => {
    const cycleMap = new Map<string, { cycleId: string; date?: Date | null; hasData: Set<string> }>();
    
    // Collect all cycles and track which items have data for each cycle
    data.forEach((item) => {
      item.cycles.forEach((cycle) => {
        if (!cycleMap.has(cycle.cycleId)) {
          cycleMap.set(cycle.cycleId, {
            cycleId: cycle.cycleId,
            date: cycle.date,
            hasData: new Set()
          });
        }
        cycleMap.get(cycle.cycleId)!.hasData.add(item.itemId);
      });
    });

    // Convert to array and sort
    return Array.from(cycleMap.values()).sort((a, b) => {
      // Sort by date if both have dates
      if (a.date && b.date) {
        return a.date.getTime() - b.date.getTime();
      }
      // If only one has a date, put the one with date first
      if (a.date && !b.date) return -1;
      if (!a.date && b.date) return 1;
      
      // If neither has a date, sort by cycle ID numerically
      const aNum = parseInt(a.cycleId) || 0;
      const bNum = parseInt(b.cycleId) || 0;
      return aNum - bNum;
    });
  };

  const allCycles = getAllCyclesWithData();

  // Transform data for line chart - only include cycles with actual data
  const chartData = allCycles.map(({ cycleId }) => {
    const dataPoint: any = { cycleId };
    
    data.forEach((item) => {
      const cycle = item.cycles.find(c => c.cycleId === cycleId);
      // Only add the data point if this item actually has data for this cycle
      if (cycle) {
        dataPoint[item.metadata.name] = cycle.success;
      }
      // Don't add null values - let the chart handle missing data naturally
    });
    
    return dataPoint;
  });

  console.log('🔍 Chart Debug Info:');
  console.log('📊 Input data items:', data.length);
  console.log('🔄 Total unique cycles found:', allCycles.length);
  console.log('📈 Chart data points:', chartData.length);
  console.log('📋 Chart data preview:', chartData.slice(0, 3));

  const colors = [
    '#3B82F6', '#EF4444', '#10B981', '#F59E0B', 
    '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'
  ];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const cycleInfo = allCycles.find(c => c.cycleId === label);
      return (
        <div className="bg-zinc-800 border border-zinc-600 rounded-lg p-3 shadow-xl">
          <p className="text-white font-medium mb-1">Cycle {label}</p>
          {cycleInfo?.date && (
            <p className="text-zinc-400 text-xs mb-2">
              Date: {cycleInfo.date.toLocaleDateString()}
            </p>
          )}
          <div className="space-y-1">
            {payload.map((entry: any, index: number) => (
              entry.value !== null && entry.value !== undefined && (
                <p key={index} style={{ color: entry.color }}>
                  {entry.dataKey}: <span className="font-medium">{entry.value.toFixed(1)}%</span>
                </p>
              )
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomDot = (props: any) => {
    const { cx, cy, stroke, payload, dataKey } = props;
    
    // Only render dot if there's actual data (not null/undefined)
    if (payload[dataKey] === null || payload[dataKey] === undefined) {
      return null;
    }
    
    return (
      <circle
        cx={cx}
        cy={cy}
        r={4}
        fill={stroke}
        stroke={stroke}
        strokeWidth={2}
        className="drop-shadow-sm"
      />
    );
  };

  // Show message if no data
  if (chartData.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full bg-zinc-900/50 rounded-lg p-8 text-center"
      >
        <h4 className="text-lg font-semibold text-white mb-2">No Data Available</h4>
        <p className="text-zinc-400">No cycles with data found for the selected comparisons.</p>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="w-full"
    >
      <div className="mb-6">
        <h4 className="text-lg font-semibold text-white mb-2">Performance Trends Over Time</h4>
        <p className="text-zinc-400 text-sm">
          Success rate progression across {chartData.length} evaluation cycle{chartData.length !== 1 ? 's' : ''}
          {allCycles.some(c => c.date) && (
            <span className="text-blue-400 ml-1">(sorted by date)</span>
          )}
        </p>
      </div>
      
      <div className="bg-zinc-900/50 rounded-lg p-4">
        <ResponsiveContainer width="100%" height={500}>
          <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis 
              dataKey="cycleId" 
              stroke="#9CA3AF"
              tick={{ fontSize: 12 }}
              angle={-45}
              textAnchor="end"
              height={80}
              interval={0}
            />
            <YAxis 
              stroke="#9CA3AF" 
              tick={{ fontSize: 12 }}
              domain={[0, 100]}
              label={{ value: 'Success Rate (%)', angle: -90, position: 'insideLeft' }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            {data.map((item, index) => (
              <Line
                key={item.itemId}
                type="monotone"
                dataKey={item.metadata.name}
                stroke={colors[index % colors.length]}
                strokeWidth={3}
                strokeDasharray="5 5" // This creates the dotted line effect
                dot={<CustomDot />}
                activeDot={{ 
                  r: 6, 
                  strokeWidth: 2,
                  className: "drop-shadow-lg"
                }}
                connectNulls={false} // Don't connect lines across missing data
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Enhanced Trend Analysis */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.map((item, index) => {
          const cycles = item.cycles.sort((a, b) => {
            // Sort by date if available, otherwise by cycle ID
            if (a.date && b.date) {
              return a.date.getTime() - b.date.getTime();
            }
            const aNum = parseInt(a.cycleId) || 0;
            const bNum = parseInt(b.cycleId) || 0;
            return aNum - bNum;
          });
          
          const firstCycle = cycles[0];
          const lastCycle = cycles[cycles.length - 1];
          const improvement = lastCycle && firstCycle ? lastCycle.success - firstCycle.success : 0;
          
          // Calculate trend over all cycles (linear regression slope)
          const trendSlope = cycles.length > 1 ? calculateTrendSlope(cycles) : 0;
          
          return (
            <div 
              key={item.itemId}
              className="bg-gradient-to-br from-zinc-700/20 to-zinc-800/20 border border-white/10 rounded-lg p-4"
            >
              <h5 className="text-white font-medium mb-3 flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: colors[index % colors.length] }}
                />
                {item.metadata.name}
              </h5>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-400">First:</span>
                  <span className="text-white">{firstCycle?.success.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Latest:</span>
                  <span className="text-white">{lastCycle?.success.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Total Change:</span>
                  <span className={`font-medium ${
                    improvement > 0 ? 'text-green-400' : improvement < 0 ? 'text-red-400' : 'text-gray-400'
                  }`}>
                    {improvement > 0 ? '+' : ''}{improvement.toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Trend:</span>
                  <span className={`font-medium text-xs ${
                    trendSlope > 0.5 ? 'text-green-400' : 
                    trendSlope < -0.5 ? 'text-red-400' : 'text-yellow-400'
                  }`}>
                    {trendSlope > 0.5 ? 'Strong ↗' : 
                     trendSlope > 0 ? 'Weak ↗' :
                     trendSlope < -0.5 ? 'Strong ↘' :
                     trendSlope < 0 ? 'Weak ↘' : 'Stable →'}
                  </span>
                </div>
                <div className="pt-2 border-t border-zinc-600">
                  <div className="flex justify-between text-xs">
                    <span className="text-zinc-500">Data Points:</span>
                    <span className="text-zinc-400">{cycles.length}</span>
                  </div>
                  {firstCycle?.date && lastCycle?.date && (
                    <div className="flex justify-between text-xs mt-1">
                      <span className="text-zinc-500">Time Span:</span>
                      <span className="text-zinc-400">
                        {Math.round((lastCycle.date.getTime() - firstCycle.date.getTime()) / (1000 * 60 * 60 * 24))} days
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Debug Info - Remove in production */}
      <div className="mt-4 p-3 bg-zinc-800/50 rounded text-xs text-zinc-400">
        <details>
          <summary className="cursor-pointer hover:text-white">Debug Info (click to expand)</summary>
          <div className="mt-2 space-y-1">
            <div>Items: {data.length}</div>
            <div>Unique Cycles: {allCycles.length}</div>
            <div>Chart Data Points: {chartData.length}</div>
            <div>Cycles: {allCycles.map(c => c.cycleId).join(', ')}</div>
          </div>
        </details>
      </div>
    </motion.div>
  );
}

// Helper function to calculate trend slope using linear regression
function calculateTrendSlope(cycles: any[]): number {
  if (cycles.length < 2) return 0;
  
  const n = cycles.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  
  cycles.forEach((cycle, index) => {
    const x = index; // Use index as x-coordinate
    const y = cycle.success;
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  });
  
  // Calculate slope: (n*Σ(xy) - Σ(x)*Σ(y)) / (n*Σ(x²) - (Σ(x))²)
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  return isNaN(slope) ? 0 : slope;
}