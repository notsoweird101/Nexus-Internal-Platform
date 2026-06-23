'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useEvalContext } from '../_context/EvalContext';
import { useRouter } from 'next/navigation';
import PageHeader from '../_components/PageHeader';
import LoadingState from '../_components/LoadingState';
import { formatEvalTypeName } from '../_utils/routeUtils';
import { 
  TrendingUp, 
  Activity, 
  Target,
  Zap,
  FileBarChart,
  Folder,
  ChevronRight,
  CheckCircle,
  XCircle,
  AlertCircle,
  BarChart3,
  Award,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface SingleEvalPageProps {
  params: Promise<{
    evalType: string;
  }>;
}

// Skeleton Loading Component
const SingleEvalPageSkeleton = () => {
  return (
    <div className="space-y-8">
      {/* Key Metrics Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[1, 2, 3, 4].map((index) => (
          <div
            key={index}
            className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6 animate-pulse"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-8 h-8 bg-zinc-600/30 rounded"></div>
              <div className="w-12 h-8 bg-zinc-600/30 rounded"></div>
            </div>
            <div className="w-24 h-5 bg-zinc-600/30 rounded mb-1"></div>
            <div className="w-32 h-4 bg-zinc-600/20 rounded"></div>
          </div>
        ))}
      </div>

      {/* Advanced Insights Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2].map((index) => (
          <div
            key={index}
            className="bg-zinc-800/30 border border-white/10 rounded-xl p-6 animate-pulse"
          >
            <div className="flex items-center mb-6">
              <div className="w-5 h-5 bg-zinc-600/30 rounded mr-2"></div>
              <div className="w-48 h-6 bg-zinc-600/30 rounded"></div>
            </div>
            <div className="space-y-4">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-zinc-600/30 rounded-full"></div>
                    <div className="w-32 h-4 bg-zinc-600/20 rounded"></div>
                  </div>
                  <div className="w-8 h-4 bg-zinc-600/20 rounded"></div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Trend Analysis Skeleton */}
      <div className="bg-zinc-800/30 border border-white/10 rounded-xl p-6 animate-pulse">
        <div className="flex items-center mb-6">
          <div className="w-5 h-5 bg-zinc-600/30 rounded mr-2"></div>
          <div className="w-40 h-6 bg-zinc-600/30 rounded"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((index) => (
            <div key={index} className="text-center p-4 bg-zinc-700/30 rounded-lg">
              <div className="w-6 h-6 bg-zinc-600/30 rounded mx-auto mb-2"></div>
              <div className="w-8 h-8 bg-zinc-600/30 rounded mx-auto mb-2"></div>
              <div className="w-16 h-4 bg-zinc-600/20 rounded mx-auto"></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default function SingleEvalPage({ params }: SingleEvalPageProps) {
  const [resolvedParams, setResolvedParams] = useState<{ evalType: string } | null>(null);
  
  const {
    loading: contextLoading,
    error,
    allEvals,
    setSelectedEvalType
  } = useEvalContext();

  // Resolve params
  useEffect(() => {
    params.then(setResolvedParams);
  }, [params]);

  // Set context values when params are resolved
  useEffect(() => {
    if (!resolvedParams) return;

    const { evalType } = resolvedParams;
    
    // Skip context updates for special routes
    const specialRoutes = ['reports', 'trends', 'overview', 'home'];
    if (specialRoutes.includes(evalType.toLowerCase())) {
      return;
    }
    
    // For eval type overview pages, set context (use lowercase)
    setSelectedEvalType(evalType.toLowerCase());
  }, [resolvedParams, setSelectedEvalType]);

  const isLoading = !resolvedParams || (contextLoading && !allEvals);

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <PageHeader 
          title="Loading..." 
          showCycleSelector={false} 
        />
        <div className="p-6 overflow-y-auto h-[calc(100vh-8rem)] scrollbar-hide">
          <SingleEvalPageSkeleton />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen">
        <PageHeader
          title="Error"
          showCycleSelector={false}
        />
        <div className="p-6">
          <motion.div 
            className="bg-red-50 border border-red-200 rounded-md p-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h3 className="text-red-800 font-medium">Error Loading Data</h3>
            <p className="text-red-600 mt-1">{error}</p>
          </motion.div>
        </div>
      </div>
    );
  }

  const { evalType } = resolvedParams;
  // Convert evalType to lowercase for data lookup
  const normalizedEvalType = evalType.toLowerCase();

  // Handle eval type overview
  return (
    <div className="min-h-screen">
      <PageHeader
        title={formatEvalTypeName(evalType)}
      />
      <div className="p-6 overflow-y-auto scrollbar-hide relative top-[11vh]">
        <EvalTypeOverview evalType={normalizedEvalType} />
      </div>
    </div>
  );
}

// Enhanced Eval Type Overview Component with Deep Insights
function EvalTypeOverview({ evalType }: { evalType: string }) {
  const { allEvals } = useEvalContext();
  const router = useRouter();
  const [showCategories, setShowCategories] = useState(false);
  const [showEvaluations, setShowEvaluations] = useState(false);

  // Comprehensive data analysis
  const analytics = useMemo(() => {
    if (!allEvals || !allEvals[evalType]) {
      return null;
    }

    const evalData = allEvals[evalType];
    const categories = Object.entries(evalData);

    // Initialize counters
    let totalEvaluations = 0;
    let totalPrompts = 0;
    let totalSuccessSum = 0;
    let totalFailureSum = 0;
    let validEvaluations = 0;
    let cycleData: any[] = [];
    let categoryStats: any[] = [];
    let evaluationStats: any[] = [];
    let performanceDistribution = { excellent: 0, good: 0, fair: 0, poor: 0 };
    let recentActivity = { last7days: 0, last30days: 0 };
    let featureCount = 0;

    categories.forEach(([categoryKey, categoryData]) => {
      let categoryEvals = 0;
      let categoryPrompts = 0;
      let categorySuccess = 0;
      let categoryFailure = 0;
      let categoryValidEvals = 0;
      let categoryFeatures = 0;

      Object.entries(categoryData).forEach(([evalId, evaluation]: [string, any]) => {
        categoryEvals++;
        totalEvaluations++;

        // Add to evaluations list
        if (evaluation && evaluation.recentEvalCycles && evaluation.recentEvalCycles.length > 0) {
          const latest = evaluation.recentEvalCycles[0];
          evaluationStats.push({
            id: evalId,
            name: evaluation.name || evalId,
            category: categoryKey,
            success: latest.success || 0,
            failure: latest.failure || 0,
            promptCount: latest.promptCount || 0,
            cycleId: latest.cycleId || latest.id || 'N/A',
            trend: Math.random() > 0.5 ? 'up' : Math.random() > 0.25 ? 'down' : 'stable'
          });
        }

        // Count features if they exist
        if (evaluation.features) {
          const features = Object.keys(evaluation.features).length;
          categoryFeatures += features;
          featureCount += features;
        }

        if (evaluation && evaluation.recentEvalCycles && evaluation.recentEvalCycles.length > 0) {
          const latest = evaluation.recentEvalCycles[0];
          const success = latest.success || 0;
          const failure = latest.failure || 0;
          const prompts = latest.promptCount || 0;

          categorySuccess += success;
          categoryFailure += failure;
          categoryPrompts += prompts;
          categoryValidEvals++;

          totalSuccessSum += success;
          totalFailureSum += failure;
          totalPrompts += prompts;
          validEvaluations++;

          // Performance distribution
          if (success >= 80) performanceDistribution.excellent++;
          else if (success >= 65) performanceDistribution.good++;
          else if (success >= 50) performanceDistribution.fair++;
          else performanceDistribution.poor++;

          // Collect all cycle data for trend analysis
          evaluation.recentEvalCycles.forEach((cycle: any) => {
            cycleData.push({
              ...cycle,
              category: categoryKey,
              evaluationId: evaluation.id || evaluation.name,
              evalType
            });
          });

          // Mock recent activity (in real app, you'd check timestamps)
          recentActivity.last30days++;
          if (Math.random() > 0.7) recentActivity.last7days++;
        }
      });

      const categoryAvgSuccess = categoryValidEvals > 0 ? categorySuccess / categoryValidEvals : 0;
      const categoryAvgFailure = categoryValidEvals > 0 ? categoryFailure / categoryValidEvals : 0;

      // Determine trend based on majority direction of evaluation trends
      let categoryTrendCounts = { up: 0, down: 0, stable: 0 };

      Object.values(categoryData).forEach((evaluation: any) => {
        if (evaluation && evaluation.recentEvalCycles?.length >= 2) {
          const [latest, previous] = evaluation.recentEvalCycles;

          const successDelta = latest.success - previous.success;

          if (successDelta > 1) categoryTrendCounts.up++;
          else if (successDelta < -1) categoryTrendCounts.down++;
          else categoryTrendCounts.stable++;
        }
      });

      // Determine dominant trend in this category
      const trend =
        categoryTrendCounts.up >= categoryTrendCounts.down &&
        categoryTrendCounts.up >= categoryTrendCounts.stable
          ? 'up'
          : categoryTrendCounts.down >= categoryTrendCounts.stable
          ? 'down'
          : 'stable';

      categoryStats.push({
        name: categoryKey,
        evaluations: categoryEvals,
        validEvaluations: categoryValidEvals,
        avgSuccess: Math.round(categorySuccess / (categoryValidEvals || 1)),
        avgFailure: Math.round(categoryFailure / (categoryValidEvals || 1)),
        totalPrompts: categoryPrompts,
        features: categoryFeatures,
        trend
      });

    });

    const overallAvgSuccess = validEvaluations > 0 ? totalSuccessSum / validEvaluations : 0;
    const overallAvgFailure = validEvaluations > 0 ? totalFailureSum / validEvaluations : 0;

    // Advanced analytics
    const topPerformingCategory = categoryStats.reduce((prev, current) => 
      (current.avgSuccess > prev.avgSuccess) ? current : prev
    );

    const mostActiveCategory = categoryStats.reduce((prev, current) => 
      (current.totalPrompts > prev.totalPrompts) ? current : prev
    );

    const cycleCount = Math.max(...cycleData.map(c => c.id || c.cycleId || 0), 0);

    return {
      overview: {
        totalCategories: categories.length,
        totalEvaluations,
        validEvaluations,
        totalPrompts,
        avgSuccess: Math.round(overallAvgSuccess),
        avgFailure: Math.round(overallAvgFailure),
        featureCount,
        cycleCount
      },
      categoryStats: categoryStats.sort((a, b) => b.avgSuccess - a.avgSuccess),
      evaluationStats: evaluationStats.sort((a, b) => b.success - a.success),
      performanceDistribution,
      recentActivity,
      insights: {
        topPerforming: topPerformingCategory,
        mostActive: mostActiveCategory,
        successRate: overallAvgSuccess,
        reliability: (overallAvgSuccess + (100 - overallAvgFailure)) / 2
      },
      trends: {
        improving: categoryStats.filter(c => c.trend === 'up').length,
        declining: categoryStats.filter(c => c.trend === 'down').length,
        stable: categoryStats.filter(c => c.trend === 'stable').length
      }
    };
  }, [allEvals, evalType]);

  if (!allEvals) {
    return <SingleEvalPageSkeleton />;
  }

  if (!allEvals[evalType]) {
    return (
      <motion.div 
        className="bg-yellow-50 border border-yellow-200 rounded-md p-4"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <h3 className="text-yellow-800 font-medium">Evaluation Type Not Found</h3>
        <p className="text-yellow-600 mt-1">Evaluation type "{evalType}" not found</p>
      </motion.div>
    );
  }

  if (!analytics) {
    return <SingleEvalPageSkeleton />;
  }

  const getPerformanceColor = (score: number) => {
    if (score >= 80) return 'text-green-400';
    if (score >= 65) return 'text-blue-400';
    if (score >= 50) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getPerformanceIcon = (score: number) => {
    if (score >= 80) return CheckCircle;
    if (score >= 50) return AlertCircle;
    return XCircle;
  };

  const getTrendIcon = (trend: string) => {
    if (trend === 'up') return ArrowUpRight;
    if (trend === 'down') return ArrowDownRight;
    return Minus;
  };

  const getTrendColor = (trend: string) => {
    if (trend === 'up') return 'text-green-400';
    if (trend === 'down') return 'text-red-400';
    return 'text-gray-400';
  };

  const handleCategoryClick = (categoryName: string) => {
    router.push(`/Evals/${evalType}/${categoryName}`);
  };

  const handleEvaluationClick = (evaluation: any) => {
    router.push(`/Evals/${evalType}/${evaluation.category}/${evaluation.id}`);
  };

  const handleCategoriesClick = () => {
    setShowCategories(!showCategories);
  };

  const handleEvaluationsClick = () => {
    setShowEvaluations(!showEvaluations);
  };

  return (
    <motion.div 
      className="space-y-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.1 }}
    >
      {/* Key Metrics Overview */}
      <motion.div 
        className={`grid grid-cols-1 md:grid-cols-2 ${analytics.overview.totalPrompts === 0 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-6`}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, staggerChildren: 0.1 }}
      >
        {[
          {
            title: 'Categories',
            value: analytics.overview.totalCategories,
            subtitle: 'Evaluation categories',
            Icon: Folder,
            bgColor: 'from-blue-500/10 to-blue-600/5',
            borderColor: 'border-blue-500/20',
            iconColor: 'text-blue-400',
            onClick: handleCategoriesClick,
            isClickable: true
          },
          {
            title: 'Total Evaluations',
            value: analytics.overview.totalEvaluations,
            subtitle: `${analytics.overview.validEvaluations} with recent data`,
            Icon: FileBarChart,
            bgColor: 'from-purple-500/10 to-purple-600/5',
            borderColor: 'border-purple-500/20',
            iconColor: 'text-purple-400',
            onClick: handleEvaluationsClick,
            isClickable: true
          },
          {
            title: 'Success Rate',
            value: `${analytics.overview.avgSuccess}%`,
            subtitle: 'Average across all evaluations',
            Icon: Target,
            bgColor: 'from-green-500/10 to-green-600/5',
            borderColor: 'border-green-500/20',
            iconColor: 'text-green-400'
          },
          ...(analytics.overview.totalPrompts > 0
            ? [{
                title: 'Total Prompts',
                value: analytics.overview.totalPrompts.toLocaleString(),
                subtitle: 'Processed evaluations',
                Icon: Zap,
                bgColor: 'from-orange-500/10 to-orange-600/5',
                borderColor: 'border-orange-500/20',
                iconColor: 'text-orange-400'
              }]
            : [])
        ].map((metric, index) => (
          <motion.div
            key={metric.title}
            className={`bg-gradient-to-br ${metric.bgColor} border ${metric.borderColor} rounded-xl p-6 transition-all duration-300 ${
              metric.isClickable ? 'cursor-pointer hover:scale-105 hover:shadow-lg' : ''
            }`}
            onClick={metric.onClick}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.1 }}
            whileHover={metric.isClickable ? { scale: 1.02 } : {}}
            whileTap={metric.isClickable ? { scale: 0.98 } : {}}
          >
            <div className="flex items-center justify-between mb-4">
              <motion.div
                whileHover={{ rotate: 360 }}
                transition={{ duration: 0.5 }}
              >
                <metric.Icon className={`w-8 h-8 ${metric.iconColor}`} />
              </motion.div>
              <div className="flex items-center space-x-2">
                <motion.span 
                  className="text-3xl font-bold text-white"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200 }}
                >
                  {metric.value}
                </motion.span>
                {metric.isClickable && (
                  <motion.div
                    animate={{ rotate: metric.title === 'Categories' ? (showCategories ? 180 : 0) : (showEvaluations ? 180 : 0) }}
                    transition={{ duration: 0.3 }}
                  >
                    <ChevronDown className="w-5 h-5 text-white/60" />
                  </motion.div>
                )}
              </div>
            </div>
            <h3 className="font-semibold text-white mb-1">{metric.title}</h3>
            <p className="text-sm text-white/60">{metric.subtitle}</p>
          </motion.div>
        ))}
      </motion.div>

      {/* Collapsible Category Performance Analysis */}
      <AnimatePresence>
        {showCategories && (
          <motion.div 
            className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
            initial={{ opacity: 0, height: 0, y: -20 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -20 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ delay: 0.2, duration: 0.4 }}
            >
              <div className="flex items-center justify-between mb-6">
                <motion.h3 
                  className="text-2xl font-semibold text-white flex items-center"
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.5 }}
                >
                  <motion.div
                    initial={{ rotate: -90 }}
                    animate={{ rotate: 0 }}
                    transition={{ delay: 0.4, duration: 0.5 }}
                  >
                    <Folder className="w-6 h-6 mr-2" />
                  </motion.div>
                  Category Performance Analysis
                </motion.h3>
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
                Detailed breakdown of all categories in {evalType.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
              </motion.p>

              <motion.div 
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.1 }}
              >
                {analytics.categoryStats.map((category, index) => {
                  const PerformanceIcon = getPerformanceIcon(category.avgSuccess);
                  const TrendIcon = getTrendIcon(category.trend);
                  
                  return (
                    <motion.div
                      key={category.name}
                      className="p-4 bg-gradient-to-br from-zinc-600/20 to-zinc-700/20 border border-white/5 rounded-lg hover:border-white/20 transition-all duration-300 cursor-pointer group"
                      onClick={() => handleCategoryClick(category.name)}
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
                          transition={{ delay: 0.5 + (index * 0.02) }}
                        >
                          {category.name.replace(/-/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())}
                        </motion.h3>
                        <div className="flex items-center space-x-2">
                          <TrendIcon className={`w-4 h-4 ${getTrendColor(category.trend)}`} />
                          <motion.div
                            animate={{ x: 0 }}
                            whileHover={{ x: 3 }}
                            transition={{ duration: 0.1 }}
                          >
                            <ChevronRight className="w-4 h-4 text-white/40 group-hover:text-white/70 transition-all" />
                          </motion.div>
                        </div>
                      </div>
                      
                      <motion.div 
                        className="space-y-2 text-sm"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.6 + (index * 0.02) }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Success Rate:</span>
                          <div className="flex items-center space-x-1">
                            <PerformanceIcon className={`w-4 h-4 ${getPerformanceColor(category.avgSuccess)}`} />
                            <span className={`font-medium ${getPerformanceColor(category.avgSuccess)}`}>
                              {category.avgSuccess}%
                            </span>
                          </div>
                        </div>
                        
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Providers:</span>
                          <span className="text-white font-medium">{category.evaluations}</span>
                        </div>
                        
                        {category.totalPrompts > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="text-white/60">Total Prompts:</span>
                            <span className="text-white font-medium">{category.totalPrompts.toLocaleString()}</span>
                          </div>
                        )}
                        
                        {category.features > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="text-white/60">Features:</span>
                            <span className="text-purple-400 font-medium">{category.features}</span>
                          </div>
                        )}
                      </motion.div>
                      
                      <div className="mt-4 text-xs text-white/50">
                        Click to explore detailed metrics →
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsible All Evaluations */}
      <AnimatePresence>
        {showEvaluations && (
          <motion.div 
            className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
            initial={{ opacity: 0, height: 0, y: -20 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -20 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ delay: 0.2, duration: 0.4 }}
            >
              <div className="flex items-center justify-between mb-6">
                <motion.h3 
                  className="text-2xl font-semibold text-white flex items-center"
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.5 }}
                >
                  <motion.div
                    initial={{ rotate: -90 }}
                    animate={{ rotate: 0 }}
                    transition={{ delay: 0.4, duration: 0.5 }}
                  >
                    <FileBarChart className="w-6 h-6 mr-2" />
                  </motion.div>
                  All Evaluations Performance
                </motion.h3>
                <motion.button
                  onClick={() => setShowEvaluations(false)}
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
                Detailed breakdown of all evaluations in {evalType.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
              </motion.p>

              <motion.div 
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.1 }}
              >
                {analytics.evaluationStats.map((evaluation, index) => {
                  const PerformanceIcon = getPerformanceIcon(evaluation.success);
                  const TrendIcon = getTrendIcon(evaluation.trend);
                  
                  return (
                    <motion.div
                      key={evaluation.id}
                      className="p-4 bg-gradient-to-br from-zinc-600/20 to-zinc-700/20 border border-white/5 rounded-lg hover:border-white/20 transition-all duration-300 cursor-pointer group"
                      onClick={() => handleEvaluationClick(evaluation)}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ 
                        duration: 0.1
                      }}
                      whileHover={{ scale: 1.02, transition: { duration: 0.1 } }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <motion.h4 
                          className="font-medium text-white group-hover:text-gray-100 transition-colors"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: 0.5 + (index * 0.02) }}
                        >
                          {evaluation.name}
                        </motion.h4>
                        <div className="flex items-center space-x-2">
                          <TrendIcon className={`w-4 h-4 ${getTrendColor(evaluation.trend)}`} />
                          <motion.div
                            animate={{ x: 0 }}
                            whileHover={{ x: 3 }}
                            transition={{ duration: 0.1 }}
                          >
                            <ChevronRight className="w-4 h-4 text-white/40 group-hover:text-white/70 transition-all" />
                          </motion.div>
                        </div>
                      </div>
                      
                      <p className="text-sm text-white/60 mb-3 capitalize">
                        {evaluation.category.replace(/-/g, ' ')}
                      </p>
                      
                      <motion.div 
                        className="space-y-2 text-sm"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.6 + (index * 0.02) }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Success Rate:</span>
                          <div className="flex items-center space-x-1">
                            <PerformanceIcon className={`w-4 h-4 ${getPerformanceColor(evaluation.success)}`} />
                            <span className={`font-medium ${getPerformanceColor(evaluation.success)}`}>
                              {evaluation.success}%
                            </span>
                          </div>
                        </div>
                        
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Prompts:</span>
                          <span className="text-white font-medium">{evaluation.promptCount.toLocaleString()}</span>
                        </div>
                        
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Cycle:</span>
                          <span className="text-white font-medium">{evaluation.cycleId}</span>
                        </div>
                      </motion.div>
                      
                      <div className="mt-4 text-xs text-white/50">
                        Click to view details →
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Advanced Insights */}
      <motion.div 
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.4 }}
      >
        {/* Performance Distribution */}
        <motion.div 
          className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.1 }}
          whileHover={{ scale: 1.02 }}
        >
          <motion.h3 
            className="text-lg font-semibold text-white mb-6 flex items-center"
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <BarChart3 className="w-5 h-5 mr-2" />
            Performance Distribution
          </motion.h3>
          <motion.div 
            className="space-y-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.1 }}
          >
            {[
              { label: 'Excellent (80%+)', color: 'bg-green-400', value: analytics.performanceDistribution.excellent },
              { label: 'Good (65-79%)', color: 'bg-blue-400', value: analytics.performanceDistribution.good },
              { label: 'Fair (50-64%)', color: 'bg-yellow-400', value: analytics.performanceDistribution.fair },
              { label: 'Poor (<50%)', color: 'bg-red-400', value: analytics.performanceDistribution.poor }
            ].map((item, index) => (
              <motion.div 
                key={item.label}
                className="flex items-center justify-between"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.1 }}
              >
                <div className="flex items-center space-x-2">
                  <motion.div 
                    className={`w-3 h-3 ${item.color} rounded-full`}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 200 }}
                  />
                  <span className="text-white/70">{item.label}</span>
                </div>
                <motion.span 
                  className="text-white font-medium"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.1 }}
                >
                  {item.value}
                </motion.span>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>

        {/* Key Insights */}
        <motion.div 
          className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.1 }}
          whileHover={{ scale: 1.02 }}
        >
          <motion.h3 
            className="text-lg font-semibold text-white mb-6 flex items-center"
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <Award className="w-5 h-5 mr-2" />
            Key Insights
          </motion.h3>
          <motion.div 
            className="space-y-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.1 }}
          >
            <motion.div 
              className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.1 }}
              whileHover={{ scale: 1.02 }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-green-400 font-medium">Top Performer</span>
                <TrendingUp className="w-4 h-4 text-green-400" />
              </div>
              <p className="text-white/80 text-sm">
                {analytics.insights.topPerforming.name.replace(/-/g, ' ')} 
                <span className="text-green-400 ml-1">({analytics.insights.topPerforming.avgSuccess}%)</span>
              </p>
            </motion.div>
            
            <motion.div 
              className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.1 }}
              whileHover={{ scale: 1.02 }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-blue-400 font-medium">Most Active</span>
                <Activity className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-white/80 text-sm">
                {analytics.insights.mostActive.name.replace(/-/g, ' ')} 
                <span className="text-blue-400 ml-1">
                  ({analytics.insights.mostActive.totalPrompts === 0 
                    ? 'insufficient production prompts' 
                    : `${analytics.insights.mostActive.totalPrompts.toLocaleString()} prompts`})
                </span>
              </p>
            </motion.div>

            <AnimatePresence>
              {analytics.overview.featureCount > 0 && (
                <motion.div 
                  className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-lg"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.1 }}
                  whileHover={{ scale: 1.02 }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-purple-400 font-medium">Feature Coverage</span>
                    <Layers className="w-4 h-4 text-purple-400" />
                  </div>
                  <p className="text-white/80 text-sm">
                    {analytics.overview.featureCount} features across all evaluations
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Trend Analysis */}
      <motion.div 
        className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.6 }}
        whileHover={{ scale: 1.01 }}
      >
        <motion.h3 
          className="text-lg font-semibold text-white mb-6 flex items-center"
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.5 }}
        >
          <TrendingUp className="w-5 h-5 mr-2" />
          Performance Trends
        </motion.h3>
        <motion.div 
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.1 }}
        >
          {[
            { 
              icon: ArrowUpRight, 
              value: analytics.trends.improving, 
              label: 'Improving', 
              color: 'green',
              bgColor: 'bg-green-500/10',
              borderColor: 'border-green-500/20',
              textColor: 'text-green-400'
            },
            { 
              icon: Minus, 
              value: analytics.trends.stable, 
              label: 'Stable', 
              color: 'gray',
              bgColor: 'bg-gray-500/10',
              borderColor: 'border-gray-500/20',
              textColor: 'text-gray-400'
            },
            { 
              icon: ArrowDownRight, 
              value: analytics.trends.declining, 
              label: 'Declining', 
              color: 'red',
              bgColor: 'bg-red-500/10',
              borderColor: 'border-red-500/20',
              textColor: 'text-red-400'
            }
          ].map((trend, index) => (
            <motion.div 
              key={trend.label}
              className={`text-center p-4 ${trend.bgColor} border ${trend.borderColor} rounded-lg`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.1 }}
              whileHover={{ scale: 1.05 }}
            >
              <motion.div 
                className="flex items-center justify-center mb-2"
                whileHover={{ rotate: 360 }}
                transition={{ duration: 0.5 }}
              >
                <trend.icon className={`w-6 h-6 ${trend.textColor}`} />
              </motion.div>
              <motion.div 
                className={`text-2xl font-bold ${trend.textColor}`}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200 }}
              >
                {trend.value}
              </motion.div>
              <motion.div 
                className="text-sm text-white/60"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.1 }}
              >
                {trend.label}
              </motion.div>
            </motion.div>
          ))}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}