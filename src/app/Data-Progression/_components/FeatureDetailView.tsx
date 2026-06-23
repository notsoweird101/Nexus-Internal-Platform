// _components/FeatureDetailView.tsx
"use client";

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { Database } from 'lucide-react';
import { FeatureData, SubFeatureData, getDataPointsCount } from '../_stores/dataProgressionStore';
import DistributionCharts from './DistributionCharts';
import SubFeatureDistributionChart from './SubFeatureDistributionChart';
import { useDataProgressionContext } from '../_context/DataProgressionContext';

interface FeatureDetailViewProps {
  category: string;
  feature: FeatureData;
  onBack: () => void;
}

export default function FeatureDetailView({ category, feature, onBack }: FeatureDetailViewProps) {
  const router = useRouter();
  const { aggregatedSubFeaturesData, subFeaturesData, aggregatedFeaturesData, featuresData, currentCycleId } = useDataProgressionContext();

  const handleSubFeatureClick = (subFeatureId: string) => {
    router.push(`/Data-Progression?category=${encodeURIComponent(category)}&feature_id=${feature.feature_id}&sub_feature_id=${subFeatureId}`);
  };

  // Get the correct feature data based on cycle selection
  const currentFeature = useMemo(() => {
    if (currentCycleId) {
      // Specific cycle selected - use filtered data
      const cycleFeature = featuresData.find(f => 
        f.feature_id === feature.feature_id && f.cycle_id === currentCycleId
      );
      return cycleFeature || feature;
    } else {
      // No cycle selected - use aggregated data
      const aggregatedFeature = aggregatedFeaturesData.find(f => f.feature_id === feature.feature_id);
      return aggregatedFeature || feature;
    }
  }, [aggregatedFeaturesData, featuresData, feature, currentCycleId]);

  // Get sub-features for this feature - handle both cycle-specific and aggregated data
  const subFeatures = useMemo(() => {
    if (currentCycleId) {
      // Specific cycle selected - use filtered data
      return subFeaturesData.filter(sub => 
        sub.feature_id === feature.feature_id && sub.cycle_id === currentCycleId
      );
    } else {
      // No cycle selected - use aggregated data
      return aggregatedSubFeaturesData.filter(sub => sub.feature_id === feature.feature_id);
    }
  }, [aggregatedSubFeaturesData, subFeaturesData, feature.feature_id, currentCycleId]);

  return (
    <div className="p-6 space-y-8 relative top-[12vh]">
      {/* Feature Overview Charts */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
      >
        <DistributionCharts
          data={currentFeature}
          title={`${currentFeature.feature_name} Feature Analysis${currentCycleId ? ` - ${currentCycleId}` : ' (All Cycles)'}`}
        />
      </motion.div>

      {/* Sub-Features Distribution Chart */}
      {subFeatures.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <SubFeatureDistributionChart
            subFeatures={subFeatures}
            featureName={currentFeature.feature_name}
            category={category}
            featureId={currentFeature.feature_id}
          />
        </motion.div>
      )}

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
                  {Object.entries(currentFeature.distributions.resolutions)
                    .sort(([,a], [,b]) => (b as number) - (a as number))
                    .map(([resolution, count]) => {
                      const totalDataPoints = getDataPointsCount(currentFeature);
                      return (
                        <tr key={resolution} className="border-b border-white/5">
                          <td className="py-2 px-2 text-white">{resolution}</td>
                          <td className="py-2 px-2 text-right text-white">{(count as number).toLocaleString()}</td>
                          <td className="py-2 px-2 text-right text-blue-400">
                            {totalDataPoints > 0 
                              ? ((count as number) / totalDataPoints * 100).toFixed(1)
                              : '0.0'
                            }%
                          </td>
                        </tr>
                      );
                    })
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
                  {Object.entries(currentFeature.distributions.os_types)
                    .sort(([,a], [,b]) => (b as number) - (a as number))
                    .map(([os, count]) => {
                      const totalDataPoints = getDataPointsCount(currentFeature);
                      return (
                        <tr key={os} className="border-b border-white/5">
                          <td className="py-2 px-2 text-white">{os.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</td>
                          <td className="py-2 px-2 text-right text-white">{(count as number).toLocaleString()}</td>
                          <td className="py-2 px-2 text-right text-purple-400">
                            {totalDataPoints > 0 
                              ? ((count as number) / totalDataPoints * 100).toFixed(1)
                              : '0.0'
                            }%
                          </td>
                        </tr>
                      );
                    })
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Sub-Features Distribution Summary Table */}
      {subFeatures.length > 0 && (
        <motion.div
          className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <h2 className="text-xl font-semibold text-white mb-6">
            Sub-Features Distribution Summary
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
                  <th className="text-left py-3 px-2 text-white/80 font-medium">Sub-Feature</th>
                  <th className="text-right py-3 px-2 text-white/80 font-medium">Total Data Points</th>
                  <th className="text-right py-3 px-2 text-white/80 font-medium">Contextual</th>
                  <th className="text-right py-3 px-2 text-white/80 font-medium">Non-Contextual</th>
                  <th className="text-right py-3 px-2 text-white/80 font-medium">Contextual %</th>
                  <th className="text-right py-3 px-2 text-white/80 font-medium">Top Resolution</th>
                  <th className="text-right py-3 px-2 text-white/80 font-medium">Top OS</th>
                  <th className="text-right py-3 px-2 text-white/80 font-medium">Tag</th>
                </tr>
              </thead>
              <tbody>
                {subFeatures.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-white/40">
                      No sub-features found for this feature
                      {currentCycleId && ` in cycle ${currentCycleId}`}
                    </td>
                  </tr>
                ) : (
                  subFeatures.map((subFeature) => {
                    const dataPoints = getDataPointsCount(subFeature);
                    const contextualPercentage = dataPoints > 0 ? (subFeature.distributions.contextual.contextual / dataPoints * 100) : 0;
                    const topResolution = Object.entries(subFeature.distributions.resolutions).sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0] || 'N/A';
                    const topOS = Object.entries(subFeature.distributions.os_types).sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0]?.replace('_', ' ') || 'N/A';

                    return (
                      <tr
                        key={`${subFeature.feature_id}-${subFeature.sub_feature_id}-${subFeature.id}`}
                        className="border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer"
                        onClick={() => handleSubFeatureClick(subFeature.sub_feature_id)}
                      >
                        <td className="py-3 px-2 text-white font-medium hover:text-blue-400 transition-colors">{subFeature.sub_feature_name}</td>
                        <td className="py-3 px-2 text-right text-white">{dataPoints.toLocaleString()}</td>
                        <td className="py-3 px-2 text-right text-green-400">{subFeature.distributions.contextual.contextual.toLocaleString()}</td>
                        <td className="py-3 px-2 text-right text-red-400">{subFeature.distributions.contextual.non_contextual.toLocaleString()}</td>
                        <td className="py-3 px-2 text-right">
                          <span className={`font-medium ${contextualPercentage >= 80 ? 'text-green-400' : contextualPercentage >= 60 ? 'text-yellow-400' : 'text-red-400'}`}>
                            {contextualPercentage.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right text-white/70">{topResolution}</td>
                        <td className="py-3 px-2 text-right text-white/70">{topOS}</td>
                        <td className="py-3 px-2 text-right text-white/70">{subFeature.tag}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
}
