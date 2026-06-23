// _components/SubFeatureDetailView.tsx
"use client";

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Layers, Database, Tag } from 'lucide-react';
import { SubFeatureData, getDataPointsCount } from '../_stores/dataProgressionStore';
import DistributionCharts from './DistributionCharts';
import { useDataProgressionContext } from '../_context/DataProgressionContext';

interface SubFeatureDetailViewProps {
  subFeature: SubFeatureData;
  onBack: () => void;
}

export default function SubFeatureDetailView({ subFeature, onBack }: SubFeatureDetailViewProps) {
  const { aggregatedSubFeaturesData, subFeaturesData, currentCycleId } = useDataProgressionContext();
  
  // Get the correct subfeature data based on cycle selection
  const currentSubFeature = useMemo(() => {
    if (currentCycleId) {
      // Specific cycle selected - use filtered data
      const cycleSubFeature = subFeaturesData.find(sf => 
        sf.sub_feature_id === subFeature.sub_feature_id && 
        sf.feature_id === subFeature.feature_id &&
        sf.cycle_id === currentCycleId
      );
      return cycleSubFeature || subFeature;
    } else {
      // No cycle selected - use aggregated data
      const aggregatedSubFeature = aggregatedSubFeaturesData.find(sf => 
        sf.sub_feature_id === subFeature.sub_feature_id &&
        sf.feature_id === subFeature.feature_id
      );
      return aggregatedSubFeature || subFeature;
    }
  }, [aggregatedSubFeaturesData, subFeaturesData, subFeature, currentCycleId]);
  
  const totalCount = getDataPointsCount(currentSubFeature);
  const contextualPercentage = totalCount > 0
    ? (currentSubFeature.distributions.contextual.contextual / totalCount * 100)
    : 0;

  const nonContextualPercentage = totalCount > 0
    ? (currentSubFeature.distributions.contextual.non_contextual / totalCount * 100)
    : 0;

  return (
    <div className="p-6 space-y-8 relative top-[12vh]">
      {/* Quick Stats */}
      <motion.div
        className="grid grid-cols-1 md:grid-cols-4 gap-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1 }}
      >
        <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <Database className="w-6 h-6 text-blue-400" />
            </div>
            <span className="text-2xl font-bold text-white">
              {totalCount.toLocaleString()}
            </span>
          </div>
          <h3 className="font-semibold text-white mb-1">Total Data Points</h3>
          <p className="text-sm text-white/60">
            Recorded in this sub-feature
            {currentCycleId && (
              <span className="block mt-1 text-xs text-white/40">
                ({currentCycleId})
              </span>
            )}
          </p>
        </div>

        <div className="bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-green-500/20 rounded-lg">
              <Database className="w-6 h-6 text-green-400" />
            </div>
            <span className="text-2xl font-bold text-green-400">
              {contextualPercentage.toFixed(1)}%
            </span>
          </div>
          <h3 className="font-semibold text-white mb-1">Contextual Usage</h3>
          <p className="text-sm text-white/60">{currentSubFeature.distributions.contextual.contextual.toLocaleString()} data points</p>
        </div>

        <div className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 border border-orange-500/20 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-orange-500/20 rounded-lg">
              <Database className="w-6 h-6 text-orange-400" />
            </div>
            <span className="text-2xl font-bold text-orange-400">
              {nonContextualPercentage.toFixed(1)}%
            </span>
          </div>
          <h3 className="font-semibold text-white mb-1">Non-Contextual</h3>
          <p className="text-sm text-white/60">{currentSubFeature.distributions.contextual.non_contextual.toLocaleString()} data points</p>
        </div>

        <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-purple-500/20 rounded-lg">
              <Tag className="w-6 h-6 text-purple-400" />
            </div>
            <span className="text-lg font-bold text-white">
              {Object.keys(currentSubFeature.distributions.resolutions).length}
            </span>
          </div>
          <h3 className="font-semibold text-white mb-1">Resolutions</h3>
          <p className="text-sm text-white/60">Different screen sizes</p>
        </div>
      </motion.div>

      {/* Sub-Feature Analysis Charts */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
      >
        <DistributionCharts
          data={currentSubFeature}
          title={`${currentSubFeature.sub_feature_name} Detailed Analysis${currentCycleId ? ` - ${currentCycleId}` : ' (All Cycles)'}`}
        />
      </motion.div>

      {/* Distribution Details Table */}
      <motion.div
        className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.5 }}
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
                  {Object.entries(currentSubFeature.distributions.resolutions)
                    .sort(([,a], [,b]) => (b as number) - (a as number))
                    .map(([resolution, count]) => (
                      <tr key={resolution} className="border-b border-white/5">
                        <td className="py-2 px-2 text-white">{resolution}</td>
                        <td className="py-2 px-2 text-right text-white">{(count as number).toLocaleString()}</td>
                        <td className="py-2 px-2 text-right text-blue-400">
                          {totalCount > 0 
                            ? ((count as number) / totalCount * 100).toFixed(1)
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
                  {Object.entries(currentSubFeature.distributions.os_types)
                    .sort(([,a], [,b]) => (b as number) - (a as number))
                    .map(([os, count]) => (
                      <tr key={os} className="border-b border-white/5">
                        <td className="py-2 px-2 text-white">{os.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</td>
                        <td className="py-2 px-2 text-right text-white">{(count as number).toLocaleString()}</td>
                        <td className="py-2 px-2 text-right text-purple-400">
                          {totalCount > 0 
                            ? ((count as number) / totalCount * 100).toFixed(1)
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

      {/* Sub-Feature Metadata */}
      <motion.div
        className="bg-zinc-800/30 border border-white/10 rounded-xl p-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.7 }}
      >
        <h2 className="text-xl font-semibold text-white mb-6">Sub-Feature Details</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-white mb-3">Basic Information</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-white/10">
                <span className="text-white/60">Tool ID:</span>
                <span className="text-white font-medium">{currentSubFeature.tool_id}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/10">
                <span className="text-white/60">Cycle ID:</span>
                <span className="text-white font-medium">
                  {currentCycleId || currentSubFeature.cycle_id === 'all-cycles' ? (currentCycleId || 'All Cycles') : currentSubFeature.cycle_id}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/10">
                <span className="text-white/60">Feature ID:</span>
                <span className="text-white font-medium">{currentSubFeature.feature_id}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/10">
                <span className="text-white/60">Sub-Feature ID:</span>
                <span className="text-white font-medium">{currentSubFeature.sub_feature_id}</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-white/60">Category:</span>
                <span className="text-white font-medium">{currentSubFeature.category}</span>
              </div>
            </div>
          </div>

          {/* Distribution Summary */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-white mb-3">Distribution Summary</h3>
            <div className="space-y-3">
              <div className="p-3 bg-zinc-700/30 rounded-lg">
                <div className="text-sm text-white/60 mb-1">Most Used Resolution</div>
                <div className="text-white font-medium">
                  {Object.entries(currentSubFeature.distributions.resolutions)
                    .sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0] || 'N/A'}
                </div>
              </div>
              <div className="p-3 bg-zinc-700/30 rounded-lg">
                <div className="text-sm text-white/60 mb-1">Most Used OS</div>
                <div className="text-white font-medium">
                  {Object.entries(currentSubFeature.distributions.os_types)
                    .sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0]?.replace('_', ' ') || 'N/A'}
                </div>
              </div>
              <div className="p-3 bg-zinc-700/30 rounded-lg">
                <div className="text-sm text-white/60 mb-1">Usage Tag</div>
                <div className="text-white font-medium">{currentSubFeature.tag}</div>
              </div>
              {currentCycleId && (
                <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                  <div className="text-sm text-blue-400 mb-1">Evaluation Cycle</div>
                  <div className="text-white font-medium">{currentCycleId}</div>
                </div>
              )}
              {!currentCycleId && currentSubFeature.cycle_id === 'all-cycles' && (
                <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-lg">
                  <div className="text-sm text-purple-400 mb-1">Data Scope</div>
                  <div className="text-white font-medium">Aggregated Across All Cycles</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
