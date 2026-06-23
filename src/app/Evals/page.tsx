'use client';

import { useEvalContext } from './_context/EvalContext';
import LoadingState from './_components/LoadingState';
import { useRouter } from 'next/navigation';
import { useState, useMemo } from 'react';
import PageHeader from './_components/PageHeader';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Calendar,
  Target,
  Users,
  Zap,
  ArrowRight,
  FileBarChart,
  Folder,
  ChevronRight,
  X,
  ArrowLeft
} from 'lucide-react';

export default function AnalyticsHomePage() {
  const { loading, allEvals, overallStats } = useEvalContext();
  const router = useRouter();
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);
  const [showCategories, setShowCategories] = useState(false);

  // Calculate overview statistics
  const overviewStats = useMemo(() => {
    if (!allEvals) return null;

    let totalCategories = 0;
    let totalEvaluations = 0;
    let totalSuccessSum = 0;
    let totalPromptSum = 0;
    let validEvaluations = 0;

    Object.entries(allEvals).forEach(([evalType, categories]) => {
      if (categories && typeof categories === 'object') {
        const categoryCount = Object.keys(categories).length;
        totalCategories += categoryCount;

        Object.values(categories).forEach((category: any) => {
          if (category && typeof category === 'object') {
            const evaluations = Object.values(category);
            totalEvaluations += evaluations.length;

            evaluations.forEach((evaluation: any) => {
              if (evaluation && evaluation.recentEvalCycles && evaluation.recentEvalCycles.length > 0) {
                const latest = evaluation.recentEvalCycles[0];
                totalSuccessSum += latest.success || 0;
                totalPromptSum += latest.promptCount || 0;
                validEvaluations++;
              }
            });
          }
        });
      }
    });

    return {
      totalEvalTypes: Object.keys(allEvals).length,
      totalCategories,
      totalEvaluations,
      avgSuccessRate: validEvaluations > 0 ? Math.round(totalSuccessSum / validEvaluations) : 0,
      totalPrompts: totalPromptSum,
    };
  }, [allEvals]);

  const handleNavigation = (path: string) => {
    router.push(path);
  };

  const handleCategoriesClick = () => {
    setShowCategories(!showCategories);
    // Scroll to categories section after a brief delay to allow for state update
    setTimeout(() => {
      const categoriesElement = document.getElementById('categories-section');
      if (categoriesElement) {
        categoriesElement.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  if (loading) {
    return (
      <>
        <PageHeader
          title="Evaluation Analytics Overview"
        />
        <div className="p-6 space-y-8">
          {/* Statistics Cards Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((index) => (
              <div
                key={index}
                className="bg-gradient-to-br from-zinc-700/20 to-zinc-800/20 border border-white/10 rounded-xl p-6 animate-pulse"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="p-2 bg-zinc-600/20 rounded-lg w-10 h-10"></div>
                  <div className="w-12 h-8 bg-zinc-600/20 rounded"></div>
                </div>
                <div className="w-24 h-5 bg-zinc-600/20 rounded mb-1"></div>
                <div className="w-32 h-4 bg-zinc-600/20 rounded"></div>
              </div>
            ))}
          </div>

          {/* Evaluation Types Section Skeleton */}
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
                    <div className="p-2 bg-zinc-600/20 rounded-lg w-10 h-10"></div>
                    <div className="w-5 h-5 bg-zinc-600/20 rounded"></div>
                  </div>
                  <div className="w-32 h-6 bg-zinc-600/20 rounded mb-2"></div>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <div className="w-16 h-4 bg-zinc-600/20 rounded"></div>
                      <div className="w-8 h-4 bg-zinc-600/20 rounded"></div>
                    </div>
                    <div className="flex justify-between">
                      <div className="w-20 h-4 bg-zinc-600/20 rounded"></div>
                      <div className="w-6 h-4 bg-zinc-600/20 rounded"></div>
                    </div>
                    <div className="flex justify-between">
                      <div className="w-18 h-4 bg-zinc-600/20 rounded"></div>
                      <div className="w-10 h-4 bg-zinc-600/20 rounded"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!allEvals || !overviewStats) {
    return (
      <div className="p-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Analytics Overview</h1>
          <p className="text-white/60">No evaluation data available</p>
        </div>
      </div>
    );
  }

  // Render full overview page
  return (
    <>
      <PageHeader
        title="Evaluation Analytics Overview"
        
      />
      <div className="p-6 space-y-8 relative top-[8vh]">
        {/* Statistics Cards */}
        <motion.div 
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, staggerChildren: 0.1 }}
        >
          <motion.div 
            className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 rounded-xl p-6 hover:border-blue-400/30 transition-all duration-300"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.1 }}
            whileHover={{ scale: 1.02 }}
          >
            <div className="flex items-center justify-between mb-4">
              <motion.div 
                className="p-2 bg-blue-500/20 rounded-lg"
                whileHover={{ rotate: 360 }}
                transition={{ duration: 0.5 }}
              >
                <Folder className="w-6 h-6 text-blue-400" />
              </motion.div>
              <motion.span 
                className="text-2xl font-bold text-white"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.3, type: "spring", stiffness: 200 }}
              >
                {overviewStats.totalEvalTypes}
              </motion.span>
            </div>
            <h1 className="font-semibold text-white mb-1">Evaluation Types</h1>
            <p className="text-sm text-white/60">Active Evaluation Types</p>
          </motion.div>

          <motion.div 
            className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 rounded-xl p-6 hover:border-purple-400/30 transition-all duration-300 cursor-pointer group"
            onClick={handleCategoriesClick}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.1}}
            whileHover={{ scale: 1.02}}
            whileTap={{ scale: 0.98 }}
          >
            <div className="flex items-center justify-between mb-4">
              <motion.div 
                className="p-2 bg-purple-500/20 rounded-lg group-hover:bg-purple-500/30 transition-colors"
                whileHover={{ rotate: 360 }}
                transition={{ duration: 0.5 }}
              >
                <FileBarChart className="w-6 h-6 text-purple-400" />
              </motion.div>
              <div className="flex items-center space-x-2">
                <motion.span 
                  className="text-2xl font-bold text-white"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.4, type: "spring", stiffness: 200 }}
                >
                  {overviewStats.totalCategories}
                </motion.span>
                <motion.div
                  animate={{ x: showCategories ? 5 : 0, rotate: showCategories ? 90 : 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <ChevronRight className="w-5 h-5 text-white/40 group-hover:text-white/70 transition-all" />
                </motion.div>
              </div>
            </div>
            <h3 className="font-semibold text-white mb-1 group-hover:text-gray-100 transition-colors">Evaluation Categories</h3>
            <p className="text-sm text-white/60 group-hover:text-white/70 transition-colors">Active Evaluation Categories</p>
          </motion.div>

          <motion.div 
            className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 border border-orange-500/20 rounded-xl p-6 hover:border-orange-400/30 transition-all duration-300"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.1 }}
            whileHover={{ scale: 1.02 }}
          >
            <div className="flex items-center justify-between mb-4">
              <motion.div 
                className="p-2 bg-orange-500/20 rounded-lg"
                whileHover={{ rotate: 360 }}
                transition={{ duration: 0.5 }}
              >
                <Zap className="w-6 h-6 text-orange-400" />
              </motion.div>
              <motion.span 
                className="text-2xl font-bold text-white"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.5, type: "spring", stiffness: 200 }}
              >
                {overviewStats.totalPrompts.toLocaleString()}
              </motion.span>
            </div>
            <h3 className="font-semibold text-white mb-1">Total Prompts</h3>
            <p className="text-sm text-white/60">Production Prompt Count</p>
          </motion.div>
        </motion.div>

        {/* Evaluation Types Section - Always Visible */}
        <motion.div 
          className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <motion.h1 
            className="text-lg font-semibold text-white flex items-center mb-2"
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.5 }}
          >
            <motion.div
              initial={{ rotate: -90 }}
              animate={{ rotate: 0 }}
              transition={{ delay: 0.7, duration: 0.5 }}
            >
              <Folder className="w-6 h-6 mr-2" />
            </motion.div>
            Evaluation Types
          </motion.h1>
          
          <motion.p 
            className='text-white/70 mb-4 text-md'
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8, duration: 0.5 }}
          >
            Deep Dive into Multiple Evaluation Types Available
          </motion.p>
          
          <motion.div 
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.1 }}
          >
            {Object.entries(allEvals).map(([evalType, categories], index) => {
              const categoryCount = Object.keys(categories).length;
              let totalEvals = 0;
              let avgSuccess = 0;
              let validCount = 0;

              // Calculate stats for this eval type
              Object.values(categories).forEach((category: any) => {
                if (category && typeof category === 'object') {
                  const evals = Object.values(category);
                  totalEvals += evals.length;
                  
                  evals.forEach((evaluation: any) => {
                    if (evaluation && evaluation.recentEvalCycles && evaluation.recentEvalCycles.length > 0) {
                      avgSuccess += evaluation.recentEvalCycles[0].success || 0;
                      validCount++;
                    }
                  });
                }
              });

              const finalAvgSuccess = validCount > 0 ? Math.round(avgSuccess / validCount) : 0;
              const successColorClass = finalAvgSuccess >= 50 ? 'text-[#439e47]' : 'text-[#ca3f3f]';

              return (
                <motion.div
                  key={evalType}
                  className={`group p-6 bg-gradient-to-br from-zinc-700/20 to-zinc-800/20 border border-white/10 hover:border-zinc-500/50 rounded-xl cursor-pointer transition-all duration-300 ${
                    hoveredCard === evalType ? 'shadow-xl' : ''
                  }`}
                  onClick={() => handleNavigation(`/Evals/${evalType}`)}
                  onMouseEnter={() => setHoveredCard(evalType)}
                  onMouseLeave={() => setHoveredCard(null)}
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
                    <motion.div 
                      className="p-2 bg-blue-500/20 rounded-lg group-hover:bg-blue-500/30 transition-colors"
                      whileHover={{ rotate: 360 }}
                      transition={{ duration: 0.5 }}
                    >
                      <Folder className="w-6 h-6 text-blue-400" />
                    </motion.div>
                    <motion.div
                      animate={{ x: hoveredCard === evalType ? 5 : 0 }}
                      transition={{ duration: 0.1 }}
                    >
                      <ChevronRight className="w-5 h-5 text-white/40 group-hover:text-white/70 transition-all" />
                    </motion.div>
                  </div>
                  
                  <motion.h3 
                    className="text-lg font-semibold text-white mb-2 group-hover:text-gray-100 transition-colors"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.1 }}
                  >
                    {evalType.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </motion.h3>
                  
                  <motion.div 
                    className="space-y-2 text-sm"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.1 }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-white/60">Categories:</span>
                      <motion.span 
                        className="text-white font-medium"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.1 }}
                      >
                        {categoryCount}
                      </motion.span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-white/60">Providers:</span>
                      <motion.span 
                        className="text-white font-medium"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{duration: 0.1 }}
                      >
                        {totalEvals}
                      </motion.span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-white/60">Avg Success:</span>
                      <div className="flex items-center space-x-1">
                        <motion.span 
                          className={`font-medium ${successColorClass}`}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{duration: 0.1 }}
                        >
                          {finalAvgSuccess}%
                        </motion.span>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              );
            })}
          </motion.div>
        </motion.div>

        {/* Categories Section - Shows when clicked */}
        <AnimatePresence>
          {showCategories && (
            <motion.div 
              id="categories-section"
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
                transition={{ delay: 0.2, duration: 0.4 }}
              >
                <div className="flex items-center justify-between mb-6">
                  <motion.h1 
                    className="text-2xl font-semibold text-white flex items-center"
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: 0.3, duration: 0.5 }}
                  >
                    <motion.div
                      initial={{ rotate: -90 }}
                      animate={{ rotate: 0 }}
                      transition={{ delay: 0.4, duration: 0.5 }}
                    >
                      <FileBarChart className="w-6 h-6 mr-2" />
                    </motion.div>
                    Categories Overview
                  </motion.h1>
                  <motion.button
                    onClick={() => setShowCategories(false)}
                    className="flex items-center space-x-2 text-white/70 hover:text-white transition-colors group"
                    initial={{ x: 20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: 0.3, duration: 0.5 }}
                    whileHover={{ scale: 1.05 }}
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
                  transition={{ delay: 0.4, duration: 0.5 }}
                >
                  Detailed breakdown of all evaluation categories across different Evaluation types
                </motion.p>
                
                <motion.div 
                  className="space-y-6"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5, duration: 0.5 }}
                >
                  {Object.entries(allEvals).map(([evalType, categories], evalIndex) => (
                    <motion.div
                      key={evalType}
                      className="bg-gradient-to-br from-zinc-700/20 to-zinc-800/20 border border-white/10 rounded-xl p-6"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 + (evalIndex * 0.05), duration: 0.4 }}
                    >
                      <motion.h2 
                        className="text-xl font-semibold text-white mb-4 flex items-center"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.2 + (evalIndex * 0.05) }}
                      >
                        <Folder className="w-5 h-5 mr-2 text-blue-400" />
                        {evalType.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      </motion.h2>
                      
                      <motion.div 
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.3 + (evalIndex * 0.05) }}
                      >
                        {Object.entries(categories).map(([categoryName, categoryData], categoryIndex) => {
                          let totalPrompts = 0;
                          let totalSuccess = 0;
                          let validEvaluations = 0;
                          
                          // Calculate category statistics
                          if (categoryData && typeof categoryData === 'object') {
                            Object.values(categoryData).forEach((evaluation: any) => {
                              if (evaluation && evaluation.recentEvalCycles && evaluation.recentEvalCycles.length > 0) {
                                const latest = evaluation.recentEvalCycles[0];
                                totalPrompts += latest.promptCount || 0;
                                totalSuccess += latest.success || 0;
                                validEvaluations++;
                                // Count total cycle IDs across all evaluations in this category
                              }
                            });
                          }
                          
                          const avgSuccess = validEvaluations > 0 ? Math.round(totalSuccess / validEvaluations) : 0;
                          const successColorClass = avgSuccess >= 50 ? 'text-[#439e47]' : 'text-[#ca3f3f]';
                          
                          return (
                            <motion.div
                              key={categoryName}
                              className="p-4 bg-gradient-to-br from-zinc-600/20 to-zinc-700/20 border border-white/5 rounded-lg hover:border-white/20 transition-all duration-300 cursor-pointer group"
                              onClick={() => handleNavigation(`/Evals/${evalType}/${categoryName}`)}
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ 
                                duration: 0.1
                              }}
                              whileHover={{ scale: 1.02, transition: { duration: 0.1 } }}
                              whileTap={{ scale: 0.98 }}
                            >
                              <div className="flex items-start justify-between mb-3">
                                <motion.h3 
                                  className="font-medium text-white group-hover:text-gray-100 transition-colors"
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  transition={{ delay: 0.5 + (evalIndex * 0.05) + (categoryIndex * 0.02) }}
                                >
                                  {categoryName.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                </motion.h3>
                                <motion.div
                                  animate={{ x: 0 }}
                                  whileHover={{ x: 3 }}
                                  transition={{ duration: 0.1 }}
                                >
                                  <ChevronRight className="w-4 h-4 text-white/40 group-hover:text-white/70 transition-all" />
                                </motion.div>
                              </div>
                              
                              <motion.div 
                                className="space-y-2 text-sm"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.6 + (evalIndex * 0.05) + (categoryIndex * 0.02) }}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-white/60">Providers:</span>
                                  <span className="text-white font-medium">{validEvaluations}</span>
                                </div>
                                {totalPrompts > 0 && (
  <div className="flex items-center justify-between">
    <span className="text-white/60">Total Prompts:</span>
    <span className="text-white font-medium">{totalPrompts.toLocaleString()}</span>
  </div>
)}

                                <div className="flex items-center justify-between">
                                  <span className="text-white/60">Avg Success:</span>
                                  <span className={`font-medium ${successColorClass}`}>{avgSuccess}%</span>
                                </div>
                              </motion.div>
                            </motion.div>
                          );
                        })}
                      </motion.div>
                    </motion.div>
                  ))}
                </motion.div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </>
  );
}