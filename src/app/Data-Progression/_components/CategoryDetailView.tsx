// _components/CategoryDetailView.tsx
"use client";

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { Folder } from 'lucide-react';
import { FeatureData, getDataPointsCount } from '../_stores/dataProgressionStore';
import DistributionCharts from './DistributionCharts';
import FeatureDistributionChart from './FeatureDistributionChart';
import { useDataProgressionContext } from '../_context/DataProgressionContext';

interface CategoryDetailViewProps {
  category: string;
  features: FeatureData[];
  onBack: () => void;
}

export default function CategoryDetailView({ category, features, onBack }: CategoryDetailViewProps) {
  const router = useRouter();
  const { aggregatedFeaturesData, featuresData, currentCycleId } = useDataProgressionContext();
  
  // Determine which data to use based on whether a cycle is selected
  const categoryFeatures = useMemo(() => {
    if (currentCycleId) {
      // Specific cycle selected - use filtered data from featuresData
      return featuresData.filter(f => f.category === category && f.cycle_id === currentCycleId);
    } else {
      // No cycle selected - use aggregated data
      return aggregatedFeaturesData.filter(f => f.category === category);
    }
  }, [aggregatedFeaturesData, featuresData, category, currentCycleId]);

  const handleFeatureClick = (featureId: string) => {
    router.push(`/Data-Progression?category=${encodeURIComponent(category)}&feature_id=${featureId}`);
  };

  // Calculate category aggregated data for charts
  const aggregatedData = React.useMemo(() => {
    if (categoryFeatures.length === 0) {
      return {
        id: `category-${category}`,
        tool_id: '',
        cycle_id: currentCycleId || 'all-cycles',
        feature_id: category,
        feature_name: category.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
        tag: `category-${category}`,
        category,
        total_data_points: 0,
        distributions: {
          resolutions: {},
          os_types: {},
          contextual: {
            contextual: 0,
            non_contextual: 0
          }
        }
      };
    }

    const totalDataPoints = categoryFeatures.reduce((sum, feature) => sum + getDataPointsCount(feature), 0);

    // Aggregate distributions
    const aggregatedResolutions: Record<string, number> = {};
    const aggregatedOsTypes: Record<string, number> = {};
    let totalContextual = 0;
    let totalNonContextual = 0;

    categoryFeatures.forEach(feature => {
      // Aggregate resolutions
      Object.entries(feature.distributions.resolutions).forEach(([resolution, count]) => {
        aggregatedResolutions[resolution] = (aggregatedResolutions[resolution] || 0) + (count as number);
      });

      // Aggregate OS types
      Object.entries(feature.distributions.os_types).forEach(([os, count]) => {
        aggregatedOsTypes[os] = (aggregatedOsTypes[os] || 0) + (count as number);
      });

      // Aggregate contextual data
      totalContextual += feature.distributions.contextual.contextual;
      totalNonContextual += feature.distributions.contextual.non_contextual;
    });

    return {
      id: `category-${category}-${currentCycleId || 'all'}`,
      tool_id: categoryFeatures[0]?.tool_id || '',
      cycle_id: currentCycleId || 'all-cycles',
      feature_id: category,
      feature_name: category.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      tag: `category-${category}`,
      category,
      total_data_points: totalDataPoints,
      distributions: {
        resolutions: aggregatedResolutions,
        os_types: aggregatedOsTypes,
        contextual: {
          contextual: totalContextual,
          non_contextual: totalNonContextual
        }
      }
    };
  }, [categoryFeatures, category, currentCycleId]);

  const categoryDisplayName = category.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return (
    <div className="p-6 space-y-8 relative top-[12vh]">
      {/* Category Overview Charts */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
      >
        <DistributionCharts
          data={aggregatedData}
          title={`${categoryDisplayName} Category Overview${currentCycleId ? ` - ${currentCycleId}` : ' (All Cycles)'}`}
        />
      </motion.div>

      {/* Feature Distribution Chart */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.4 }}
      >
        <FeatureDistributionChart
          features={categoryFeatures}
          categoryName={category}
        />
      </motion.div>

      {/* Distribution Details Tables */}
      <motion.div
        className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.4 }}
      >
        <h2 className="text-xl font-semibold text-white mb-6">
          Detailed Distribution Breakdown
          {currentCycleId && (
            <span className="ml-2 text-sm text-white/60 font-normal">
              ({currentCycleId})
            </span>
          )}
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Resolution Distribution Table */}
          <div className="relative group">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-white">Resolution Distribution</h3>
              <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <button className="p-1 text-white/60 hover:text-white transition-colors">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left py-2 px-2 text-white/80 font-medium">Resolution</th>
                    <th className="text-right py-2 px-2 text-white/80 font-medium">Count</th>
                    <th className="text-right py-2 px-2 text-white/80 font-medium">Percentage</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(aggregatedData.distributions.resolutions)
                    .sort(([,a], [,b]) => (b as number) - (a as number))
                    .map(([resolution, count]) => (
                      <tr key={resolution} className="border-b border-white/5">
                        <td className="py-2 px-2 text-white">{resolution}</td>
                        <td className="py-2 px-2 text-right text-white">{(count as number).toLocaleString()}</td>
                        <td className="py-2 px-2 text-right text-blue-400">
                          {aggregatedData.total_data_points > 0 
                            ? ((count as number) / aggregatedData.total_data_points * 100).toFixed(1)
                            : '0.0'
                          }%
                        </td>
                      </tr>
                    ))
                  }
                </tbody>
              </table>
            </div>
          </div>

          {/* OS Distribution Table */}
          <div className="relative group">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-white">OS Distribution</h3>
              <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <button className="p-1 text-white/60 hover:text-white transition-colors">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left py-2 px-2 text-white/80 font-medium">Operating System</th>
                    <th className="text-right py-2 px-2 text-white/80 font-medium">Count</th>
                    <th className="text-right py-2 px-2 text-white/80 font-medium">Percentage</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(aggregatedData.distributions.os_types)
                    .sort(([,a], [,b]) => (b as number) - (a as number))
                    .map(([os, count]) => (
                      <tr key={os} className="border-b border-white/5">
                        <td className="py-2 px-2 text-white">{os.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</td>
                        <td className="py-2 px-2 text-right text-white">{(count as number).toLocaleString()}</td>
                        <td className="py-2 px-2 text-right text-purple-400">
                          {aggregatedData.total_data_points > 0 
                            ? ((count as number) / aggregatedData.total_data_points * 100).toFixed(1)
                            : '0.0'
                          }%
                        </td>
                      </tr>
                    ))
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Features Distribution Summary Table */}
      <motion.div
        className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.6 }}
      >
        <h2 className="text-xl font-semibold text-white mb-6">
          Features Distribution Summary
          {currentCycleId && (
            <span className="ml-2 text-sm text-white/60 font-normal">
              ({currentCycleId})
            </span>
          )}
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left py-3 px-2 text-white/80 font-medium">Feature</th>
                <th className="text-right py-3 px-2 text-white/80 font-medium">Total Data Points</th>
                <th className="text-right py-3 px-2 text-white/80 font-medium">Contextual</th>
                <th className="text-right py-3 px-2 text-white/80 font-medium">Non-Contextual</th>
                <th className="text-right py-3 px-2 text-white/80 font-medium">Contextual %</th>
                <th className="text-right py-3 px-2 text-white/80 font-medium">Top Resolution</th>
                <th className="text-right py-3 px-2 text-white/80 font-medium">Top OS</th>
              </tr>
            </thead>
            <tbody>
              {categoryFeatures.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-white/40">
                    No features found for this category
                    {currentCycleId && ` in cycle ${currentCycleId}`}
                  </td>
                </tr>
              ) : (
                categoryFeatures.map((feature) => {
                  const dataPoints = getDataPointsCount(feature);
                  const contextualPercentage = dataPoints > 0 ? (feature.distributions.contextual.contextual / dataPoints * 100) : 0;
                  const topResolution = Object.entries(feature.distributions.resolutions).sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0] || 'N/A';
                  const topOS = Object.entries(feature.distributions.os_types).sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0]?.replace('_', ' ') || 'N/A';

                  return (
                    <tr
                      key={`${feature.id}-${feature.feature_id}-${feature.cycle_id}`}
                      className="border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer"
                      onClick={() => handleFeatureClick(feature.feature_id)}
                    >
                      <td className="py-3 px-2 text-white font-medium hover:text-blue-400 transition-colors">{feature.feature_name}</td>
                      <td className="py-3 px-2 text-right text-white">{dataPoints.toLocaleString()}</td>
                      <td className="py-3 px-2 text-right text-green-400">{feature.distributions.contextual.contextual.toLocaleString()}</td>
                      <td className="py-3 px-2 text-right text-red-400">{feature.distributions.contextual.non_contextual.toLocaleString()}</td>
                      <td className="py-3 px-2 text-right">
                        <span className={`font-medium ${contextualPercentage >= 80 ? 'text-green-400' : contextualPercentage >= 60 ? 'text-yellow-400' : 'text-red-400'}`}>
                          {contextualPercentage.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right text-white/70">{topResolution}</td>
                      <td className="py-3 px-2 text-right text-white/70">{topOS}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
