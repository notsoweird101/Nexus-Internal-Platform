'use client';

import React, { useMemo, useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useLenisContainer } from '@/app/hooks/useLenis'; // Add this import

interface BarRaceData {
  evaluationId: string;
  evaluationName: string;
  cycles: {
    cycleId: string;
    success: number;
    promptCount: number;
  }[];
  color: string;
}

interface BarRaceChartProps {
  data: BarRaceData[];
  title?: string;
  height?: number;
  evalType?: string;
  category?: string;
}

export default function BarRaceChart({ 
  data, 
  title = "Latest Evaluation Performance", 
  height = 500,
  evalType,
  category
}: BarRaceChartProps) {
  const router = useRouter();
  const [focusedBarId, setFocusedBarId] = useState<string | null>(null);
  const barRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  
  // Add ref for the chart scroll container
  const chartScrollRef = useRef<HTMLDivElement>(null);
  
  // Apply Lenis to the chart scroll container
  useLenisContainer(chartScrollRef.current);

  // Process data to show all evaluations with their latest performance
  const processedData = useMemo(() => {
    return data.map(item => {
      // Just use the first cycle - it's already the latest, no sorting needed
      const latestCycle = item.cycles[0];
      
      return {
        evaluationId: item.evaluationId,
        evaluationName: item.evaluationName,
        color: item.color,
        success: latestCycle?.success || 0,
        promptCount: latestCycle?.promptCount || 0,
        cycleId: latestCycle?.cycleId || 'N/A',
      };
    })
    .filter(item => item.success > 0 || item.promptCount > 0)
    .sort((a, b) => b.success - a.success); // Only sort by success rate for ranking
  }, [data]);

  // Calculate bar width scale
  const maxSuccess = Math.max(...processedData.map(d => d.success), 100);
  const getBarWidth = (success: number) => Math.max((success / maxSuccess) * 100, 5);

  // Handle navigation to individual evaluation
  const handleNavigateToEvaluation = (evaluationId: string) => {
    console.log('🔥 Navigation clicked:', { evaluationId, evalType, category });
    if (evalType && category) {
      const url = `/Evals/${evalType}/${category}/${evaluationId}`;
      console.log('🔥 Navigating to:', url);
      router.push(url);
    } else {
      console.log('❌ Missing evalType or category:', { evalType, category });
    }
  };

  // Handle legend click - scroll to bar and highlight
  const handleLegendClick = (evaluationId: string) => {
    console.log('🎯 Legend clicked:', evaluationId);
    const barElement = barRefs.current[evaluationId];
    if (barElement && chartScrollRef.current) {
      // Use the chart container for scrolling instead of window
      const containerTop = chartScrollRef.current.offsetTop;
      const elementTop = barElement.offsetTop;
      const scrollPosition = elementTop - containerTop - 50; // 50px offset for better visibility
      
      chartScrollRef.current.scrollTo({
        top: scrollPosition,
        behavior: 'smooth'
      });
      
      setFocusedBarId(evaluationId);
      console.log('✅ Focused bar:', evaluationId);
      
      setTimeout(() => {
        setFocusedBarId(null);
        console.log('🔄 Removed focus from:', evaluationId);
      }, 5000);
    } else {
      console.log('❌ Bar element not found for:', evaluationId);
    }
  };

  if (!data.length || !processedData.length) {
    return (
      <div className="bg-zinc-800/30 rounded-lg border border-white/10 p-4 md:p-6">
        <h3 className="text-lg font-semibold text-white mb-4">{title}</h3>
        <div className="text-center py-8 md:py-12 text-zinc-400">
          <div className="text-3xl md:text-4xl mb-4">📊</div>
          <p className="text-sm md:text-base">No evaluation data available for this category</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 md:mb-6 gap-4">
        <div>
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <p className="text-zinc-400 text-sm">
            Latest performance • {processedData.length} evaluations
          </p>
        </div>
        
        {/* Best Performer Badge */}
        {processedData.length > 0 && (
          <motion.div 
            className="text-left md:text-right"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="text-sm text-zinc-400">Top Performer</div>
            <div className="text-lg font-bold text-white">
              {processedData[0].evaluationName}
            </div>
            <div className="text-sm text-zinc-400">
              {processedData[0].success}% success rate
            </div>
          </motion.div>
        )}
      </div>

      {/* Bar Chart with Lenis Smooth Scrolling */}
      <div 
        ref={chartScrollRef}
        className="overflow-y-auto overflow-x-hidden" 
        style={{ height: Math.min(height - 200, processedData.length * 60 + 50) }}
        onWheel={(e) => {
          // Stop propagation to prevent main page scroll when scrolling in chart
          e.stopPropagation();
        }}
        onTouchMove={(e) => {
          // Stop propagation for touch events too
          e.stopPropagation();
        }}
      >
        <div className="space-y-2 md:space-y-3">
          {processedData.map((item, index) => (
            <motion.div
              key={item.evaluationId}
              ref={(el) => { barRefs.current[item.evaluationId] = el; }}
              className={`flex items-center space-x-2 md:space-x-4 transition-all duration-300 ease-out rounded-lg p-2 md:p-3 cursor-pointer ${
                focusedBarId === item.evaluationId 
                  ? 'bg-zinc-700/30 border border-white/10 shadow-md shadow-zinc-500/20' 
                  : 'hover:bg-zinc-700/30 border-2 border-transparent rounded-lg'
              }`}
              onClick={() => handleNavigateToEvaluation(item.evaluationId)}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1, duration: 0.4 }}
              whileTap={{ scale: 0.99 }}
            >
              {/* Rank */}
              <div className="w-8 md:w-10 text-center flex-shrink-0">
                <motion.div 
                  className={`w-6 h-6 md:w-8 md:h-8 rounded-full flex items-center justify-center text-xs md:text-sm font-bold ${
                    index === 0 ? 'bg-yellow-500 text-black' :
                    index === 1 ? 'bg-gray-400 text-black' :
                    index === 2 ? 'bg-amber-600 text-white' :
                    'bg-zinc-600 text-white'
                  }`}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: index * 0.1 + 0.2, type: "spring", stiffness: 200 }}
                >
                  {index + 1}
                </motion.div>
              </div>

              {/* Evaluation Info */}
              <div className="w-32 sm:w-40 md:w-48 flex-shrink-0">
                <motion.div 
                  className="text-white font-medium text-xs md:text-sm truncate"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.1 + 0.3 }}
                >
                  {item.evaluationName}
                </motion.div>
                <motion.div 
                  className="text-zinc-400 text-xs hidden sm:block"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.1 + 0.4 }}
                >
                  {item.promptCount.toLocaleString()} prompts
                </motion.div>
                <motion.div 
                  className="text-zinc-400 text-xs sm:hidden"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.1 + 0.4 }}
                >
                  {item.promptCount > 1000 ? `${Math.round(item.promptCount / 1000)}k` : item.promptCount} prompts
                </motion.div>
                <motion.div 
                  className="text-zinc-500 text-xs"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.1 + 0.4 }}
                >
                  Model: {item.cycleId}
                </motion.div>
              </div>

              {/* Progress Bar */}
              <div className="flex-1 relative">
                <div className="h-6 md:h-8 bg-zinc-700/50 rounded-lg overflow-hidden">
                  <motion.div 
                    className="h-full rounded-lg flex items-center justify-end pr-2 md:pr-3 relative"
                    style={{
                      backgroundColor: item.color,
                    }}
                    initial={{ width: 0 }}
                    animate={{ width: `${getBarWidth(item.success)}%` }}
                    transition={{ delay: index * 0.1 + 0.5, duration: 0.8, ease: "easeOut" }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent to-black/20"></div>
                    <motion.span 
                      className="text-white font-bold text-xs md:text-sm relative z-10"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: index * 0.1 + 1 }}
                    >
                      {item.success}%
                    </motion.span>
                  </motion.div>
                </div>
              </div>

              {/* Success Rate & Status */}
              <div className="w-16 md:w-24 text-right flex-shrink-0">
                <motion.div 
                  className="text-white font-bold text-sm md:text-lg"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: index * 0.1 + 0.6, type: "spring", stiffness: 200 }}
                >
                  {item.success}%
                </motion.div>
                <motion.div 
                  className={`text-xs font-medium hidden md:block ${
                    item.success >= 80 ? 'text-green-400' :
                    item.success >= 60 ? 'text-yellow-400' :
                    item.success >= 40 ? 'text-orange-400' :
                    'text-red-400'
                  }`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.1 + 0.7 }}
                >
                  {item.success >= 80 ? 'Excellent' :
                   item.success >= 60 ? 'Good' :
                   item.success >= 40 ? 'Fair' :
                   'Needs Work'}
                </motion.div>
                <motion.div 
                  className={`w-2 h-2 rounded-full mx-auto mt-1 md:hidden ${
                    item.success >= 80 ? 'bg-green-400' :
                    item.success >= 60 ? 'bg-yellow-400' :
                    item.success >= 40 ? 'bg-orange-400' :
                    'bg-red-400'
                  }`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.1 + 0.7 }}
                />
              </div>

              {/* Click indicator */}
              <div className="w-4 text-zinc-500 text-xs hidden md:flex items-center justify-center">
                →
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Summary Stats */}
      <motion.div 
        className="mt-4 md:mt-6 pt-4 border-t border-zinc-600/50"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8, duration: 0.5 }}
      >
        <div className="grid grid-cols-3 gap-2 md:gap-4 text-center">
          <div>
            <motion.div 
              className="text-lg md:text-2xl font-bold text-white"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 1, type: "spring", stiffness: 200 }}
            >
              {processedData.length > 0 ? Math.round(processedData.reduce((acc, item) => acc + item.success, 0) / processedData.length) : 0}%
            </motion.div>
            <div className="text-xs text-zinc-400">Average Success</div>
          </div>
          <div>
            <motion.div 
              className="text-lg md:text-2xl font-bold text-white"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 1.1, type: "spring", stiffness: 200 }}
            >
              {processedData.reduce((acc, item) => acc + item.promptCount, 0).toLocaleString()}
            </motion.div>
            <div className="text-xs text-zinc-400">Total Prompts</div>
          </div>
          <div>
            <motion.div 
              className="text-lg md:text-2xl font-bold text-white"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 1.2, type: "spring", stiffness: 200 }}
            >
              {processedData.filter(item => item.success >= 50).length}
            </motion.div>
            <div className="text-xs text-zinc-400">High Performers</div>
          </div>
        </div>
      </motion.div>

      {/* Legend */}
      <motion.div 
        className="mt-4 pt-4 border-t border-zinc-600/50"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.3, duration: 0.5 }}
      >
        <div className="flex flex-wrap gap-2 md:gap-3">
          {processedData.slice(0, 8).map((item) => (
            <motion.div 
              key={item.evaluationId} 
              className={`flex items-center space-x-1 md:space-x-2 cursor-pointer hover:bg-zinc-700/30 rounded-md p-1 transition-all duration-200 ${
                focusedBarId === item.evaluationId ? 'bg-zinc-700/30' : ''
              }`}
              onClick={() => handleLegendClick(item.evaluationId)}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <div
                className="w-2 h-2 md:w-3 md:h-3 rounded"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-zinc-400 text-xs truncate max-w-20 md:max-w-none hover:text-white transition-colors">
                {item.evaluationName}
              </span>
            </motion.div>
          ))}
          {processedData.length > 8 && (
            <span className="text-zinc-500 text-xs">
              +{processedData.length - 8} more
            </span>
          )}
        </div>
      </motion.div>
    </div>
  );
}
