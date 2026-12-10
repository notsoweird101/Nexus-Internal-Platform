'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useEvalContext } from '../_context/EvalContext';
import EvalCurve from '../_charts/EvalCurve';
import FeatureProgressChart from '../_charts/FeatureProgressChart';
import EvalDataTable from '../_tables/EvalDataTable';
import ProductionTable from '../_tables/ProductionTable';
import LoadingState from '../_components/LoadingState';
import ErrorBoundary from '../_components/ErrorBoundary';
import { TrendingUp, TrendingDown, Activity, BarChart3 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoIosArrowForward } from "react-icons/io";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

interface EvalRendererProps {
  evalType: string;
  category: string;
  toolId: string;
  evalKey: string;
}

// Type guard to ensure we're working with evaluation data
function isValidEvalData(obj: any): obj is any {
  if (!obj || typeof obj !== 'object') {
    return false;
  }
  const hasEvalCycles = 'recentEvalCycles' in obj;
  const hasFeatures = 'features' in obj;
  const hasName = 'name' in obj;
  return hasEvalCycles || hasFeatures || hasName;
}

// Combined Metrics Card Component
const CombinedMetricsCard = ({ activeCycle, previousCycle, getCycleId }: any) => {
  if (!activeCycle) return null;

  const successRate = Math.round(activeCycle.success ?? 0);
  const failureRate = Math.round(activeCycle.failure ?? 0);
  const promptCount = activeCycle.promptCount ?? 0;

  // Pie chart data
  const pieData = [
    { name: 'Success', value: successRate, color: '#439e47' },
    { name: 'Failure', value: failureRate, color: '#ca3f3f' }
  ];

  const getTrend = (current?: number, previous?: number) => {
    if (!current || !previous) return 'stable';
    if (current > previous) return 'up';
    if (current < previous) return 'down';
    return 'stable';
  };

  const successTrend = getTrend(activeCycle?.success, previousCycle?.success);
  const promptTrend = getTrend(activeCycle?.promptCount, previousCycle?.promptCount);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      return (
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-zinc-800/90 backdrop-blur-xl p-3 border border-white/10 rounded-lg shadow-lg"
        >
          <p className="text-white font-semibold">{data.name}</p>
          <p style={{ color: data.payload.color }} className="font-bold">
            {data.value}%
          </p>
        </motion.div>
      );
    }
    return null;
  };

  return (
    <motion.div 
      className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6 shadow-lg"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left side - Metrics */}
        <div className="space-y-6">
          <motion.div 
            className="flex items-center mb-6"
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
          >
            <BarChart3 className="w-6 h-6 text-blue-400 mr-3" />
            <h3 className="text-xl font-semibold text-white">Performance Overview</h3>
          </motion.div>

          {/* Success Rate */}
          <motion.div 
            className="flex items-center justify-between p-4 bg-gradient-to-r from-green-500/10 to-green-600/5 border border-green-500/20 rounded-lg"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
          >
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-green-500/20 rounded-lg">
                <TrendingUp className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <p className="text-sm text-white/60">Success Rate</p>
                <p className="text-2xl font-bold text-green-400">{successRate}%</p>
              </div>
            </div>
            <div className="text-right">
              {successTrend === 'up' && (
                <motion.div 
                  className="flex items-center text-green-400"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.5, type: "spring" }}
                >
                  <TrendingUp className="w-4 h-4 mr-1" />
                  <span className="text-xs">Improved</span>
                </motion.div>
              )}
              {successTrend === 'down' && (
                <motion.div 
                  className="flex items-center text-red-400"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.5, type: "spring" }}
                >
                  <TrendingDown className="w-4 h-4 mr-1" />
                  <span className="text-xs">Declined</span>
                </motion.div>
              )}
              {successTrend === 'stable' && (
                <motion.div 
                  className="flex items-center text-gray-400"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.5, type: "spring" }}
                >
                  <Activity className="w-4 h-4 mr-1" />
                  <span className="text-xs">Stable</span>
                </motion.div>
              )}
            </div>
          </motion.div>

          {/* Failure Rate */}
          <motion.div 
            className="flex items-center justify-between p-4 bg-gradient-to-r from-red-500/10 to-red-600/5 border border-red-500/20 rounded-lg"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
          >
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-red-500/20 rounded-lg">
                <TrendingDown className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <p className="text-sm text-white/60">Failure Rate</p>
                <p className="text-2xl font-bold text-red-400">{failureRate}%</p>
              </div>
            </div>
          </motion.div>

          {/* Prompt Count */}
          <motion.div 
            className="flex items-center justify-between p-4 bg-gradient-to-r from-orange-500/10 to-orange-600/5 border border-orange-500/20 rounded-lg"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
          >
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-orange-500/20 rounded-lg">
                <Activity className="w-5 h-5 text-orange-400" />
              </div>
              <div>
                <p className="text-sm text-white/60">Total Prompts</p>
                <p className="text-2xl font-bold text-orange-400">{promptCount.toLocaleString()}</p>
              </div>
            </div>
            <div className="text-right">
              {promptTrend === 'up' && (
                <motion.div 
                  className="flex items-center text-green-400"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.7, type: "spring" }}
                >
                  <TrendingUp className="w-4 h-4 mr-1" />
                  <span className="text-xs">Increased</span>
                </motion.div>
              )}
              {promptTrend === 'down' && (
                <motion.div 
                  className="flex items-center text-red-400"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.7, type: "spring" }}
                >
                  <TrendingDown className="w-4 h-4 mr-1" />
                  <span className="text-xs">Decreased</span>
                </motion.div>
              )}
            </div>
          </motion.div>

          {/* Cycle Info */}
          <motion.div 
            className="text-center p-3 bg-zinc-700/30 rounded-lg border border-zinc-600/30"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.5 }}
          >
            <p className="text-sm text-white/60">Current Model Cycle</p>
            <p className="text-lg font-bold text-white">{getCycleId(activeCycle)}</p>
          </motion.div>
        </div>

        {/* Right side - Pie Chart */}
        <motion.div 
          className="flex flex-col items-center justify-center"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4, duration: 0.6 }}
        >
          <h4 className="text-lg font-semibold text-white mb-4">Success vs Failure Distribution</h4>
          
          <div className="relative">
            <ResponsiveContainer width={280} height={280}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={120}
                  paddingAngle={2}
                  dataKey="value"
                  startAngle={90}
                  endAngle={450}
                  animationBegin={0}
                  animationDuration={1500}
                >
                  {pieData.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={entry.color}
                      stroke={entry.color}
                      strokeWidth={2}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            
            {/* Center text */}
            <motion.div 
              className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1, duration: 0.5 }}
            >
              <p className="text-3xl font-bold text-white">{successRate}%</p>
              <p className="text-sm text-white/60">Success</p>
            </motion.div>
          </div>

          {/* Legend */}
          <motion.div 
            className="flex items-center space-x-6 mt-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.5 }}
          >
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 rounded-full bg-[#439e47]"></div>
              <span className="text-sm text-white/80">Success ({successRate}%)</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 rounded-full bg-[#ca3f3f]"></div>
              <span className="text-sm text-white/80">Failure ({failureRate}%)</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  );
};

// Skeleton Loading Component - matching AnalyticsHomePage skeleton style
const EvalRendererSkeleton = () => {
  return (
    <div className="space-y-8">
      {/* Header Skeleton */}
      <div className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-3 px-4 shadow-lg">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="w-64 h-9 bg-zinc-600/30 rounded mb-4 animate-pulse"></div>
            <div className="flex items-center space-x-3 mb-6">
              {[1, 2, 3].map((index) => (
                <div 
                  key={index}
                  className="w-20 h-6 bg-zinc-600/20 rounded-full animate-pulse"
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Combined Metrics Card Skeleton */}
      <div className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            {[1, 2, 3].map((index) => (
              <div
                key={index}
                className="p-4 bg-zinc-600/20 rounded-lg animate-pulse"
              >
                <div className="w-32 h-6 bg-zinc-600/30 rounded mb-2"></div>
                <div className="w-20 h-8 bg-zinc-600/30 rounded"></div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center">
            <div className="w-64 h-64 bg-zinc-600/20 rounded-full animate-pulse"></div>
          </div>
        </div>
      </div>

      {/* Feature Grid Skeleton */}
      <div className="bg-zinc-800/30 border border-white/10 rounded-xl p-6">
        <div className="flex items-center mb-6">
          <div className="w-6 h-6 bg-zinc-600/20 rounded mr-2"></div>
          <div className="w-48 h-7 bg-zinc-600/20 rounded"></div>
        </div>
        <div className="w-80 h-5 bg-zinc-600/20 rounded mb-6"></div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((index) => (
            <div
              key={index}
              className="p-6 bg-gradient-to-br from-zinc-700/20 to-zinc-800/20 border border-white/10 rounded-xl animate-pulse"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-32 h-6 bg-zinc-600/20 rounded"></div>
                <div className="text-right ml-4 shrink-0">
                  <div className="w-12 h-5 bg-zinc-600/20 rounded mb-1"></div>
                  <div className="w-16 h-3 bg-zinc-600/20 rounded"></div>
                </div>
              </div>
              <div className="w-full bg-zinc-700/50 rounded-full h-2 mb-4"></div>
              <div className="flex items-center justify-between">
                <div className="w-8 h-5 bg-zinc-600/20 rounded"></div>
                <div className="w-4 h-4 bg-zinc-600/20 rounded"></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Skeleton */}
      <div className="flex flex-col gap-6">
        <div className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6">
          <div className="w-48 h-6 bg-zinc-600/30 rounded mb-4 animate-pulse"></div>
          <div className="w-full h-64 bg-zinc-600/20 rounded animate-pulse"></div>
        </div>
        
        <div className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6">
          <div className="w-40 h-6 bg-zinc-600/30 rounded mb-4 animate-pulse"></div>
          <div className="w-full h-48 bg-zinc-600/20 rounded animate-pulse"></div>
        </div>
      </div>

      {/* Tables Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2].map((index) => (
          <div
            key={index}
            className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6"
          >
            <div className="w-44 h-6 bg-zinc-600/30 rounded mb-4 animate-pulse"></div>
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((rowIndex) => (
                <div 
                  key={rowIndex}
                  className="w-full h-8 bg-zinc-600/20 rounded animate-pulse"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Completely isolated renderer that reads cycle from context
const EvalRenderer = React.memo(function EvalRenderer({ evalType, category, toolId, evalKey }: EvalRendererProps) {
  // Read cycle from context only
  const { allEvals, selectedCycle: contextSelectedCycle } = useEvalContext();
  const [toolData, setToolData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Get cycle ID - handle both .id and .cycleId properties, ensure string return
  const getCycleId = (c: any): string => {
    const id = c.cycleId ?? c.id;
    return typeof id === 'string' ? id : String(id);
  };

  // Memoized data resolution
  const resolvedData = useMemo(() => {
    console.log('🔍 EvalRenderer resolving data:', { 
    evalType, 
    category, 
    toolId, 
    evalKey,
    route: `${evalType}/${category}/${toolId}/${evalKey}`,
    expectedFeatureRoute: evalKey !== toolId,
    propsReceived: { evalType, category, toolId, evalKey }
  });
    
    if (!allEvals) {
      return { error: null, data: null, loading: true };
    }

    const tools = allEvals[evalType]?.[category];
    if (!tools) {
      return { error: `Category not found: ${category} in ${evalType}`, data: null, loading: false };
    }

    let resolvedToolId;
    
    // Try toolId first
    if (toolId && toolId !== 'undefined') {
      if (tools[toolId]) {
        resolvedToolId = toolId;
      } else {
        resolvedToolId = Object.keys(tools).find(key => key.endsWith(toolId));
      }
    }
    
    // Try evalKey as toolId if toolId not found
    if (!resolvedToolId && evalKey && evalKey !== 'undefined') {
      if (tools[evalKey]) {
        resolvedToolId = evalKey;
      } else {
        resolvedToolId = Object.keys(tools).find(key => key.endsWith(evalKey));
      }
    }
    
    // Single tool fallback
    if (!resolvedToolId && Object.keys(tools).length === 1) {
      resolvedToolId = Object.keys(tools)[0];
    }

    if (!resolvedToolId) {
      return { 
        error: `Tool not found: ${toolId || evalKey || 'undefined'}. Available: ${Object.keys(tools).join(', ')}`, 
        data: null, 
        loading: false 
      };
    }

    const raw = tools[resolvedToolId];
    
    if (!isValidEvalData(raw)) {
      return { 
        error: `Invalid eval data. Keys: ${Object.keys(raw).join(', ')}`, 
        data: null, 
        loading: false 
      };
    }

    console.log('✅ Tool data resolved:', { 
      resolvedToolId, 
      hasFeatures: !!raw.features,
      featuresAvailable: raw.features ? Object.keys(raw.features) : [],
      lookingForFeature: evalKey,
      isFeatureRoute: evalKey !== toolId
    });
    return { error: null, data: raw, loading: false };
  }, [allEvals, evalType, category, toolId, evalKey]);

  // Update local state based on resolved data only
  useEffect(() => {
    setIsLoading(resolvedData.loading);
    setToolData(resolvedData.data);
    setError(resolvedData.error);
  }, [resolvedData]);

  // Show skeleton loading
  if (isLoading) {
    return <EvalRendererSkeleton />;
  }

  // Show error
  if (resolvedData.error || !toolData) {
    return (
      <motion.div 
        className="p-6 bg-red-50 border border-red-200 rounded"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <h3 className="text-red-800 font-semibold">Error</h3>
        <p className="text-red-600">{resolvedData.error || 'Evaluation not found'}</p>
        <div className="mt-4 text-sm text-red-500">
          <p>Debug info:</p>
          <p>evalType: {evalType}</p>
          <p>category: {category}</p>
          <p>toolId: {toolId}</p>
          <p>evalKey: {evalKey}</p>
          <p>allEvals keys: {allEvals ? Object.keys(allEvals).join(', ') : 'none'}</p>
          <p>category data keys: {allEvals?.[evalType] ? Object.keys(allEvals[evalType]).join(', ') : 'none'}</p>
          <p>tools in category: {allEvals?.[evalType]?.[category] ? Object.keys(allEvals[evalType][category]).join(', ') : 'none'}</p>
        </div>
      </motion.div>
    );
  }

  const isFeatureView = evalKey !== toolId && toolData.features && evalKey && toolData.features[evalKey];
  const featureMeta = isFeatureView ? toolData.features[evalKey] : undefined;
  const toolCycles = toolData.recentEvalCycles ?? [];
  const featureCycles = featureMeta?.evalData ?? [];
  const cycles = isFeatureView ? featureCycles : toolCycles;
  
  // Display name logic
  const displayName = isFeatureView ? (featureMeta?.name || evalKey) : (toolData.name || toolData.id || 'Unknown');
  
  // Use cycle from context directly (already a string)
  const selectedCycle = contextSelectedCycle || '';
  
  // Find active and previous cycles using string comparison
  const activeCycle = cycles && cycles.length > 0 ? cycles.find((c: any) => getCycleId(c) === selectedCycle) : null;
  
  // If no active cycle found, use the most recent one
  const sortedCycles = cycles && cycles.length > 0 ? [...cycles].sort((a, b) => {
    const aId = parseInt(getCycleId(a)) || 0;
    const bId = parseInt(getCycleId(b)) || 0;
    return bId - aId;
  }) : [];
  
  const finalActiveCycle = activeCycle || (sortedCycles.length > 0 ? sortedCycles[0] : null);
  const currentIndex = sortedCycles.findIndex((c: any) => getCycleId(c) === (activeCycle ? selectedCycle : getCycleId(finalActiveCycle || {})));
  const previousCycle = currentIndex < sortedCycles.length - 1 ? sortedCycles[currentIndex + 1] : null;

  return (
    <ErrorBoundary>
      <div className="space-y-8">
        {/* Header */}
        <motion.div 
          className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-3 px-4 shadow-lg"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.1 }}
        >
          <div className="flex items-start justify-between">
            <div>
              <motion.h1 
                className="text-2xl font-bold text-white mb-4"
                initial={{ x: -20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{duration: 0.2 }}
              >
                {displayName}
              </motion.h1>
              <motion.div 
                className="flex items-center space-x-3 mb-6"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
              >
               <motion.span 
  className="px-3 py-1.5 rounded-full text-xs font-medium bg-gradient-to-r from-blue-500/20 to-blue-600/10 border border-blue-500/30 text-blue-300"
  initial={{ scale: 0 }}
  animate={{ scale: 1 }}
  transition={{ delay: 0.3, type: "spring", stiffness: 80, damping: 14 }}
>
  {evalType.replace('-', ' ').replace(/([A-Z])/g, ' $1').trim()}
</motion.span>

<motion.span 
  className="px-3 py-1.5 rounded-full text-xs font-medium bg-gradient-to-r from-purple-500/20 to-purple-600/10 border border-purple-500/30 text-purple-300"
  initial={{ scale: 0 }}
  animate={{ scale: 1 }}
  transition={{ delay: 0.4, type: "spring", stiffness: 100, damping: 16 }}
>
  {category.replace(/-/g, ' ')}
</motion.span>

                <AnimatePresence>
                  {isFeatureView && (
                    <motion.span 
                      className="px-3 py-1.5 rounded-full text-xs font-medium bg-gradient-to-r from-green-500/20 to-green-600/10 border border-green-500/30 text-green-300"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      transition={{ delay: 0.5, type: "spring", stiffness: 200 }}
                    >
                      Feature View
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>
          </div>
        </motion.div>

        {/* Combined Metrics Card */}
        <AnimatePresence>
          {finalActiveCycle && (
            <CombinedMetricsCard 
              activeCycle={finalActiveCycle}
              previousCycle={previousCycle}
              getCycleId={getCycleId}
            />
          )}
        </AnimatePresence>

        {/* Feature Grid */}
        <AnimatePresence>
          {!isFeatureView && toolData.features && Object.keys(toolData.features).length > 0 && (
            <motion.div 
              className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
            >
              <motion.h1 
                className="text-2xl font-semibold text-white flex items-center mb-6"
                initial={{ x: -20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.6, duration: 0.5 }}
              >
                Feature Performance Analysis
              </motion.h1>
              
              <motion.p 
                className='text-white/70 mb-6'
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8, duration: 0.5 }}
              >
                Click on any feature to view detailed analysis
              </motion.p>
              
              <motion.div 
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.1 }}
              >
                {Object.entries(toolData.features).map(([featureId, feature], index) => {
                  if (!feature || typeof feature !== 'object' || !('name' in feature)) {
                    return null;
                  }

                  const featureObj = feature as any;
                  let cycle = featureObj.evalData?.find((c: any) => getCycleId(c) === selectedCycle);
                  if (!cycle && featureObj.evalData && featureObj.evalData.length > 0) {
                    const sortedFeatureCycles = [...featureObj.evalData].sort((a, b) => {
                      const aId = parseInt(getCycleId(a)) || 0;
                      const bId = parseInt(getCycleId(b)) || 0;
                      return bId - aId;
                    });
                    cycle = sortedFeatureCycles[0];
                  }

                  if (!cycle) return null;

                  const successRate = cycle.success || 0;
                  const isGreen = successRate >= 50;
                  const textColor = isGreen ? 'text-[#439e47]' : 'text-[#ca3f3f]';
                  const barColor = isGreen ? '#439e47' : '#ca3f3f';

                  return (
                    <motion.div
                      key={featureId}
                      className="group p-6 bg-gradient-to-br from-zinc-700/20 to-zinc-800/20 border border-white/10 hover:border-zinc-500/50 rounded-xl cursor-pointer transition-all duration-300"
                      onClick={() => {
                        const path = `/Evals/${[evalType, category, toolId, featureId].map(encodeURIComponent).join('/')}`;
                        console.log('🔗 Navigating to feature:', path);
                        
                        // Use React navigation instead of full page reload
                        window.history.pushState(null, '', path);
                        
                        // Dispatch event to trigger re-render without full page reload
                        window.dispatchEvent(new CustomEvent('searchNavigation', {
                          detail: { 
                            result: { evalType, category, toolId, evalKey: featureId }, 
                            url: path 
                          }
                        }));
                      }}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ 
                        duration: 0.1,
                        ease: "easeOut"
                      }}
                      whileHover={{ 
                        scale: 1.02, 
                        transition: { duration: 0.1 }
                      }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <div className="flex items-start justify-between mb-4">
                        <motion.h3 
                          className="text-lg font-semibold text-white mb-2 group-hover:text-gray-100 transition-colors"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.1 }}
                        >
                          {featureObj.name}
                        </motion.h3>
                        <motion.div
                          animate={{ x: 0 }}
                          whileHover={{ x: 3 }}
                          transition={{ duration: 0.1 }}
                        >
                          <IoIosArrowForward className="w-5 h-5 text-white/40 group-hover:text-white/70 transition-all" />
                        </motion.div>
                      </div>
                      
                      <motion.div 
                        className="space-y-2 text-sm"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.1 }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Success Rate:</span>
                          <motion.span 
                            className={`font-medium ${textColor}`}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.1 }}
                          >
                            {Math.round(successRate)}%
                          </motion.span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Prompts:</span>
                          <motion.span 
                            className="text-white font-medium"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.1 }}
                          >
                            {cycle.promptCount || 0}
                          </motion.span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Cycle:</span>
                          <span className="text-white font-medium">{getCycleId(cycle)}</span>
                        </div>
                      </motion.div>
                    </motion.div>
                  );
                })}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Charts */}
        <motion.div 
          className="flex flex-col gap-6"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <motion.div 
            className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.1 }}
          >
            <motion.div 
              className="flex items-center mb-4"
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.5 }}
            >
              <h3 className="text-lg font-semibold text-white">
                {isFeatureView ? 'Feature Performance Trend' : 'Performance Trend'}
              </h3>
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.5 }}
            >
              <EvalCurve data={cycles || []} title="" />
            </motion.div>
          </motion.div>
          
          {/* Only show Feature Progress Chart in tool view, not feature view */}
          <AnimatePresence>
            {!isFeatureView && toolData.features && Object.keys(toolData.features).length > 0 && (
              <motion.div 
                className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6"
                initial={{ opacity: 0, height: 0, y: -20 }}
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={{ opacity: 0, height: 0, y: -20 }}
                transition={{ 
                  duration: 0.5, 
                  ease: "easeInOut",
                  height: { duration: 0.6 }
                }}
              >
                <motion.div 
                  className="flex items-center mb-4"
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.3, duration: 0.5 }}
                >
                  <h3 className="text-lg font-semibold text-white">Feature Progress</h3>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.4, duration: 0.5 }}
                >
                  <FeatureProgressChart evalData={toolData} title="" />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Tables */}
        <motion.div 
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <motion.div 
            className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.4 }}
          >
            <motion.div 
              className="flex items-center mb-4"
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.5 }}
            >
              <h3 className="text-lg font-semibold text-white">
                {isFeatureView ? 'Feature Evaluation Data' : 'Evaluation Data'}
              </h3>
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.5 }}
            >
              <EvalDataTable data={cycles || []} />
            </motion.div>
          </motion.div>
          
          <motion.div 
            className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.4 }}
          >
            <motion.div 
              className="flex items-center mb-4"
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.5 }}
            >
              <h3 className="text-lg font-semibold text-white">
                {isFeatureView ? 'Feature Production Metrics' : 'Production Metrics'}
              </h3>
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.5 }}
            >
              <ProductionTable data={cycles || []} />
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </ErrorBoundary>
  );
});

const MetricCard = React.memo(function MetricCard({
  title,
  value,
  trend,
  subtitle,
  isPercentage = true,
  className = '',
}: {
  title: string;
  value: number | string;
  trend?: 'up' | 'down' | 'stable';
  subtitle?: string;
  isPercentage?: boolean;
  className?: string;
}) {
  const Icon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Activity;
  const trendColor =
    trend === 'up' ? 'text-green-600' : trend === 'down' ? 'text-red-600' : 'text-gray-600';

  return (
    <motion.div 
      className={`p-6 rounded-lg shadow-sm border border-white/10 ${className} scrollbar-hide`}
      whileHover={{ scale: 1.02 }}
      transition={{ duration: 0.2 }}
    >
      <div className="flex items-center justify-between">
        <div>
          <motion.p 
            className="text-sm font-medium text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            {title}
          </motion.p>
          <motion.p 
            className="text-2xl font-bold text-white"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 200 }}
          >
            {isPercentage && typeof value === 'number' ? `${Math.round(value)}%` : value}
          </motion.p>
          {subtitle && (
            <motion.p 
              className="text-xs text-gray-400 mt-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.5 }}
            >
              {subtitle}
            </motion.p>
          )}
        </div>
        <motion.div
          whileHover={{ rotate: 360 }}
          transition={{ duration: 0.5 }}
        >
          <Icon className={`h-8 w-8 ${trendColor}`} />
        </motion.div>
      </div>
    </motion.div>
  );
});

export default EvalRenderer;