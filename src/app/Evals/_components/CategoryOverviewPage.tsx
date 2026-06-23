// src/_pages/CategoryOverviewPage.tsx
'use client';

import React, { useMemo } from 'react';
import { useEvalContext } from '../_context/EvalContext';
import { getEvalTypeFromRoute, formatEvalTypeName } from '../_utils/routeUtils';
import BarRaceChart from '../_charts/BarRaceChart';
import LoadingState from './LoadingState';
import { TrendingUp, TrendingDown, Activity, BarChart3, Users, X, Target } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';

interface CategoryOverviewPageProps {
  evalType: string;
  category: string;
}

// Type definition for BarRaceData to match the chart component
interface BarRaceData {
  evaluationId: string;
  evaluationName: string;
  cycles: {
    cycleId: string;
    success: number;
    promptCount: number;
    timestamp: string;
  }[];
  color: string;
}

// Generate distinct colors for evaluations
const generateColors = (count: number): string[] => {
  const colors = [
    '#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6',
    '#06B6D4', '#F97316', '#84CC16', '#EC4899', '#6366F1',
    '#14B8A6', '#F43F5E', '#8B5A2B', '#0EA5E9', '#A855F7',
    '#22C55E', '#EAB308', '#DC2626', '#7C3AED', '#059669'
  ];
  
  const result = [];
  for (let i = 0; i < count; i++) {
    result.push(colors[i % colors.length]);
  }
  return result;
};

export default function CategoryOverviewPage({ evalType, category }: CategoryOverviewPageProps) {
  const { allEvals } = useEvalContext();
  const router = useRouter();
  const [showEvaluationsSection, setShowEvaluationsSection] = React.useState(false);
  
  const categoryData = useMemo(() => {
    if (!allEvals) return null;

    const evalTypeKey = getEvalTypeFromRoute(evalType);
    const evalData = allEvals[evalTypeKey];

    if (!evalData || !evalData[category]) {
      return null;
    }

    return evalData[category];
  }, [allEvals, evalType, category]);

  // Prepare data for bar race chart with all evaluations in the category
  const barRaceData = useMemo((): BarRaceData[] => {
    if (!categoryData) return [];

    const evaluations = Object.entries(categoryData);
    const colors = generateColors(evaluations.length);

    const validEvaluations = evaluations
      .map(([evalId, evalData]: [string, any], index): BarRaceData | null => {
        if (!evalData || typeof evalData !== 'object') {
          return null;
        }

        if (!evalData.recentEvalCycles || !Array.isArray(evalData.recentEvalCycles)) {
          return null;
        }

        const cycles = evalData.recentEvalCycles
          .map((cycle: any) => ({
            cycleId: String(cycle.id),
            success: Number(cycle.success) || 0,
            promptCount: Number(cycle.promptCount) || 0,
            timestamp: ''
          }))
          .filter((cycle: any) => cycle.success > 0 || cycle.promptCount > 0);

        if (cycles.length === 0) {
          return null;
        }

        return {
          evaluationId: evalId,
          evaluationName: evalData.name || evalId.replace(/-/g, ' '),
          cycles,
          color: colors[index]
        };
      })
      .filter((item): item is BarRaceData => item !== null);

    return validEvaluations;
  }, [categoryData]);

  const handleTotalEvaluationsClick = () => {
    setShowEvaluationsSection(true);
    setTimeout(() => {
      const evaluationsSection = document.getElementById('evaluations-section');
      if (evaluationsSection) {
        evaluationsSection.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'start' 
        });
      }
    }, 100);
  };

  // Calculate category statistics
  const categoryStats = useMemo(() => {
    if (!categoryData) return null;

    const evaluations = Object.values(categoryData).filter(Boolean);
    const totalEvaluations = evaluations.length;
    
    let totalPrompts = 0;
    let totalSuccessRate = 0;
    let validEvaluations = 0;

    evaluations.forEach((evalData: any) => {
      if (evalData && evalData.recentEvalCycles && evalData.recentEvalCycles.length > 0) {
        const latestCycle = evalData.recentEvalCycles[0];
        totalPrompts += latestCycle.promptCount || 0;
        totalSuccessRate += latestCycle.success || 0;
        validEvaluations++;
      }
    });

    const avgSuccessRate = validEvaluations > 0 ? totalSuccessRate / validEvaluations : 0;

    return {
      totalEvaluations,
      totalPrompts,
      avgSuccessRate: Math.round(avgSuccessRate),
      validEvaluations
    };
  }, [categoryData]);

  if (!allEvals) {
    return <LoadingState message="Loading category data..." />;
  }

  if (!categoryData) {
    return (
      <motion.div 
        className="min-h-screen"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="p-6">
          <motion.div 
            className="bg-yellow-50 border border-yellow-200 rounded-md p-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h3 className="text-yellow-800 font-medium">Category Not Found</h3>
            <p className="text-yellow-600 mt-1">
              Category "{category}" not found in {formatEvalTypeName(evalType)}
            </p>
          </motion.div>
        </div>
      </motion.div>
    );
  }

  const getTrendIcon = (rate: number) => {
    if (rate >= 70) return TrendingUp;
    if (rate < 50) return TrendingDown;
    return Activity;
  };

  const getTrendColor = (rate: number) => {
    if (rate >= 70) return 'text-green-500';
    if (rate < 50) return 'text-red-500';
    return 'text-yellow-500';
  };

  return (
    <div className="p-6 space-y-8 relative top-[11vh]">
      {/* Category Header with Comprehensive Stats */}
      <motion.div 
        className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6 shadow-lg"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-start justify-between mb-6">
          <motion.div
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <motion.h1 
              className="text-3xl font-bold text-white capitalize mb-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.1 }}
            >
              {category.replace(/-/g, ' ')} Overview
            </motion.h1>
            <motion.div 
              className="flex items-center space-x-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.1 }}
            >
              <motion.span 
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-gradient-to-r from-blue-500/20 to-blue-600/10 border border-blue-500/30 text-blue-300"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.4, type: "spring", stiffness: 100, damping: 16 }}
              >
                {formatEvalTypeName(evalType)}
              </motion.span>
              <motion.span 
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-gradient-to-r from-purple-500/20 to-purple-600/10 border border-purple-500/30 text-purple-300"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.4, type: "spring", stiffness: 100, damping: 16 }}
              >
                Category Analysis
              </motion.span>
            </motion.div>
          </motion.div>
        </div>

        {/* Comprehensive Statistics Grid */}
        {categoryStats && (
          <motion.div 
            className="grid grid-cols-2 md:grid-cols-4 gap-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, staggerChildren: 0.1 }}
          >
            {/* Average Success Rate - Main Metric */}
            <motion.div 
              className="md:col-span-2 bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 rounded-xl p-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.1 }}
              whileHover={{ scale: 1.02 }}
            >
              <div className="flex items-center justify-between mb-4">
                <motion.div 
                  className="p-3 bg-green-500/20 rounded-lg"
                  whileHover={{ rotate: 360 }}
                  transition={{ duration: 0.5 }}
                >
                  <Target className="w-8 h-8 text-green-400" />
                </motion.div>
                <div className="text-right">
                  <motion.p 
                    className="text-5xl font-bold text-green-400 mb-1"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 200 }}
                  >
                    {categoryStats.avgSuccessRate}%
                  </motion.p>
                  <motion.p 
                    className="text-sm text-green-300/80 font-medium"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.1 }}
                  >
                    Average Success Rate
                  </motion.p>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-white/70">Latest Model Performance</span>
                <span className="text-green-300 font-medium">
                  {categoryStats.validEvaluations} Active Providers
                </span>
              </div>
            </motion.div>

            {/* Total Providers */}
            <motion.div 
              className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 rounded-xl p-6 cursor-pointer group hover:border-blue-400/30 transition-all duration-300"
              onClick={handleTotalEvaluationsClick}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.1 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="flex items-center justify-between mb-4">
                <motion.div 
                  className="p-2 bg-blue-500/20 rounded-lg group-hover:bg-blue-500/30 transition-colors"
                  whileHover={{ rotate: 360 }}
                  transition={{ duration: 0.5 }}
                >
                  <Users className="w-6 h-6 text-blue-400" />
                </motion.div>
                <motion.span 
                  className="text-2xl font-bold text-white"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200 }}
                >
                  {categoryStats.totalEvaluations}
                </motion.span>
              </div>
              <h3 className="font-semibold text-white mb-1 group-hover:text-gray-100 transition-colors">Total Providers</h3>
              <p className="text-xs text-blue-300/80 font-medium">Click to explore</p>
            </motion.div>

            {/* Total Prompts */}
            <motion.div 
              className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 rounded-xl p-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.1 }}
              whileHover={{ scale: 1.02 }}
            >
              <div className="flex items-center justify-between mb-4">
                <motion.div 
                  className="p-2 bg-purple-500/20 rounded-lg"
                  whileHover={{ rotate: 360 }}
                  transition={{ duration: 0.5 }}
                >
                  <BarChart3 className="w-6 h-6 text-purple-400" />
                </motion.div>
                <motion.span 
                  className="text-2xl font-bold text-white"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200 }}
                >
                  {categoryStats.totalPrompts.toLocaleString()}
                </motion.span>
              </div>
              <h3 className="font-semibold text-white mb-1">Total Prompts</h3>
              <p className="text-xs text-white/60">Production Volume</p>
            </motion.div>
          </motion.div>
        )}
      </motion.div>

      {/* Bar Race Chart */}
      {barRaceData.length > 0 && (
        <motion.div 
          className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <motion.div 
            className="flex items-center mb-4"
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <h3 className="text-lg font-semibold text-white">
              {category.replace(/-/g, ' ')} Performance Rankings
            </h3>
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.1 }}
          >
            <BarRaceChart
              data={barRaceData}
              title=""
              height={500}
              evalType={evalType}
              category={category}
            />
          </motion.div>
        </motion.div>
      )}

      {/* Evaluation Grid - Only show when showEvaluationsSection is true */}
      <AnimatePresence>
        {showEvaluationsSection && (
          <motion.div 
            id="evaluations-section"
            className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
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
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.4 }}
            >
              <div className="flex items-center justify-between mb-6">
                <motion.h2 
                  className="text-2xl font-semibold text-white flex items-center"
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.5 }}
                >
                  <motion.div
                    initial={{ rotate: -90 }}
                    animate={{ rotate: 0 }}
                    transition={{ duration: 0.5 }}
                  >
                    <Users className="w-6 h-6 mr-2" />
                  </motion.div>
                  Providers in this Category
                </motion.h2>
                <motion.button
                  onClick={() => setShowEvaluationsSection(false)}
                  className="flex items-center space-x-2 text-white/70 hover:text-white transition-colors group"
                  initial={{ x: 20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.5 }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <motion.div
                    whileHover={{ rotate: 90 }}
                    transition={{ duration: 0.3 }}
                  >
                    <X className="w-4 h-4" />
                  </motion.div>
                  <span>Close</span>
                </motion.button>
              </div>
              
              <motion.p 
                className='text-white/70 mb-6'
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.1 }}
              >
                Click on any evaluation to view detailed analysis
              </motion.p>
              
              <motion.div 
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.1 }}
              >
                {Object.entries(categoryData).map(([evalKey, evalData]: [string, any], index) => {
                  if (!evalData || typeof evalData !== 'object' || !('name' in evalData)) return null;

                  const latestCycle = evalData.recentEvalCycles?.[0];
                  const TrendIcon = getTrendIcon(latestCycle?.success || 0);

                  return (
                    <motion.div
                      key={evalKey}
                      className="group p-6 bg-gradient-to-br from-zinc-700/20 to-zinc-800/20 border border-white/10 hover:border-zinc-500/50 rounded-xl cursor-pointer transition-all duration-300"
                      onClick={() => router.push(`/Evals/${evalType}/${category}/${evalKey}`)}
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
                      <div className="flex items-start justify-between mb-2">
                        <motion.h3 
                          className="font-medium text-white group-hover:text-gray-100 transition-colors"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.1 }}
                        >
                          {evalData.name}
                        </motion.h3>
                        {latestCycle && (
                          <motion.div
                            initial={{ opacity: 0, rotate: -90 }}
                            animate={{ opacity: 1, rotate: 0 }}
                            transition={{ duration: 0.3 }}
                            whileHover={{ rotate: 360, transition: { duration: 0.5 } }}
                          >
                            <TrendIcon className={`w-4 h-4 ${getTrendColor(latestCycle.success)}`} />
                          </motion.div>
                        )}
                      </div>
                      
                      <motion.p 
                        className="text-sm text-white/70 mb-3 group-hover:text-white/80 transition-colors"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.1 }}
                      >
                        {evalData.description || 'No description available'}
                      </motion.p>
                      
                      {latestCycle && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.1 }}
                        >
                          <div className="flex justify-between items-center mb-2">
                            <motion.span 
                              className="text-2xl font-bold text-white"
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              transition={{ type: "spring", stiffness: 200 }}
                            >
                              {latestCycle.success}%
                            </motion.span>
                            <motion.span 
                              className="text-sm text-zinc-400 group-hover:text-zinc-300 transition-colors"
                              initial={{ opacity: 0, x: 10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ duration: 0.1 }}
                            >
                              {latestCycle.promptCount?.toLocaleString()} prompts
                            </motion.span>
                          </div>
                          <motion.div 
                            className="w-full bg-zinc-700 rounded-full h-2 overflow-hidden"
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{ duration: 0.5 }}
                            style={{ transformOrigin: 'left' }}
                          >
                            <motion.div
                              className="h-2 rounded-full transition-all duration-300"
                              initial={{ width: 0 }}
                              animate={{ width: `${latestCycle.success}%` }}
                              transition={{ duration: 0.8, ease: "easeOut" }}
                              style={{
                                backgroundColor: latestCycle.success >= 70 ? '#10B981' : 
                                               latestCycle.success >= 50 ? '#F59E0B' : '#EF4444'
                              }}
                            />
                          </motion.div>
                        </motion.div>
                      )}
                    </motion.div>
                  );
                })}
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}