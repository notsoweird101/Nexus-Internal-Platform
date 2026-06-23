'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { useState, useMemo } from 'react';
import { useDataProgressionContext } from './_context/DataProgressionContext';
import { useDataProgressionStore, getDataPointsCount } from './_stores/dataProgressionStore';
import LoadingState from './_components/LoadingState';
import PageHeader from './_components/PageHeader';
import CategoryDetailView from './_components/CategoryDetailView';
import FeatureDetailView from './_components/FeatureDetailView';
import SubFeatureDetailView from './_components/SubFeatureDetailView';
import DistributionCharts from './_components/DistributionCharts';
import FeatureCategoryChart from './_components/FeatureCategoryChart';
import { motion } from 'framer-motion';
import { Database, FileBarChart, Folder } from 'lucide-react';

export default function DataProgressionPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // Get current selections from URL and decode them properly
  const currentCategory = searchParams.get('category') ? decodeURIComponent(searchParams.get('category')!) : null;
  const currentFeatureId = searchParams.get('feature_id');
  const currentSubFeatureId = searchParams.get('sub_feature_id');

  // Context and store
  const { loading, error, featuresData, subFeaturesData, categoriesData } = useDataProgressionContext();

  // Calculate overview statistics and aggregated data
  const { overviewStats, aggregatedData } = useMemo(() => {
    if (!featuresData || featuresData.length === 0) return { overviewStats: null, aggregatedData: null };

    const categories = Object.keys(categoriesData);
    let totalDataPoints = 0;
    let totalSuccessRate = 0;
    let validFeatures = 0;

    const categoryDataPoints: Record<string, number> = {};

    // Aggregate all data for charts
    const aggregatedResolutions: Record<string, number> = {};
    const aggregatedOsTypes: Record<string, number> = {};
    let totalContextual = 0;
    let totalNonContextual = 0;

    Object.entries(categoriesData).forEach(([category, features]) => {
      const categoryTotal = features.reduce((sum, feature) => {
        // Use helper function to get data points count
        const dataPoints = getDataPointsCount(feature);
        // Use contextual data as proxy for success rate
        const contextual = feature?.distributions?.contextual?.contextual || 0;
        const successRate = dataPoints > 0 ? (contextual / dataPoints * 100) : 0;

        totalDataPoints += dataPoints;
        totalSuccessRate += successRate;
        validFeatures++;

        // Aggregate distributions for charts
        Object.entries(feature.distributions.resolutions).forEach(([resolution, count]) => {
          aggregatedResolutions[resolution] = (aggregatedResolutions[resolution] || 0) + (count as number);
        });

        Object.entries(feature.distributions.os_types).forEach(([os, count]) => {
          aggregatedOsTypes[os] = (aggregatedOsTypes[os] || 0) + (count as number);
        });

        totalContextual += feature.distributions.contextual.contextual;
        totalNonContextual += feature.distributions.contextual.non_contextual;

        return sum + dataPoints;
      }, 0);
      categoryDataPoints[category] = categoryTotal;
    });

    const sortedCategories = Object.entries(categoryDataPoints)
      .sort(([,a], [,b]) => b - a);

    const overviewStats = {
      totalCategories: categories.length,
      totalFeatures: featuresData.length,
      totalDataPoints,
      avgSuccessRate: validFeatures > 0 ? Math.round((totalSuccessRate / validFeatures) * 100) / 100 : 0,
      mostActiveCategory: sortedCategories[0]?.[0] || '',
      leastActiveCategory: sortedCategories[sortedCategories.length - 1]?.[0] || '',
    };

    const aggregatedData = {
      id: 'overall-tool-analysis',
      tool_id: featuresData[0]?.tool_id || '',
      cycle_id: featuresData[0]?.cycle_id || '',
      feature_id: 'overall-tool',
      feature_name: 'Overall Tool Analysis',
      tag: 'overall-analysis',
      category: 'overall',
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

    return { overviewStats, aggregatedData };
  }, [featuresData, categoriesData]);

  const handleNavigation = (params: Record<string, string | null>) => {
    const urlParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) {
        // Properly encode category names that might have special characters
        urlParams.set(key, key === 'category' ? encodeURIComponent(value) : value);
      }
    });

    const queryString = urlParams.toString();
    router.push(`/Data-Progression${queryString ? `?${queryString}` : ''}`);
  };


  if (loading) {
    return <LoadingState />;
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Data Progression Overview</h1>
          <p className="text-red-400">Error: {error}</p>
        </div>
      </div>
    );
  }

  if (!featuresData || !overviewStats) {
    return (
      <div className="p-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Data Progression Overview</h1>
          <p className="text-white/60">No data progression data available</p>
        </div>
      </div>
    );
  }

  // Find current data based on URL parameters
  const currentCategoryFeatures = currentCategory ? categoriesData[currentCategory] || [] : [];
  const currentFeature = currentFeatureId ? currentCategoryFeatures.find(f => f.feature_id === currentFeatureId) : null;
  const currentSubFeature = currentSubFeatureId ?
    subFeaturesData.find(sf => sf.sub_feature_id === currentSubFeatureId) : null;

  // Render different views based on current selection
  if (currentSubFeatureId && currentSubFeature) {
    // Sub-feature detail view
    return (
      <>
        <PageHeader title={currentSubFeature.sub_feature_name} />
        <SubFeatureDetailView
          subFeature={currentSubFeature}
          onBack={() => handleNavigation({ category: currentCategory, feature_id: currentFeatureId })}
        />
      </>
    );
  }

  if (currentFeatureId && currentFeature && currentCategory) {
    // Feature detail view
    return (
      <>
        <PageHeader title={currentFeature.feature_name} />
        <FeatureDetailView
          category={currentCategory}
          feature={currentFeature}
          onBack={() => handleNavigation({ category: currentCategory })}
        />
      </>
    );
  }

  if (currentCategory && currentCategoryFeatures.length > 0) {
    // Category detail view
    const categoryDisplayName = currentCategory.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    return (
      <>
        <PageHeader title={categoryDisplayName} />
        <CategoryDetailView
          category={currentCategory}
          features={currentCategoryFeatures}
          onBack={() => handleNavigation({})}
        />
      </>
    );
  }

  // Main overview page
  return (
    <>
      <PageHeader
        title="Fusion 360 Data Progression Overview"
      />
      <div className="p-6 space-y-8 relative top-[8vh]">
        {/* Quick Stats */}
        <motion.div
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-blue-500/20 rounded-lg">
                <Folder className="w-6 h-6 text-blue-400" />
              </div>
              <span className="text-2xl font-bold text-white">
                {overviewStats.totalCategories}
              </span>
            </div>
            <h3 className="font-semibold text-white mb-1">Feature Categories</h3>
            <p className="text-sm text-white/60">Active feature categories</p>
          </div>

          <div className="bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-green-500/20 rounded-lg">
                <FileBarChart className="w-6 h-6 text-green-400" />
              </div>
              <span className="text-2xl font-bold text-green-400">
                {overviewStats.totalFeatures}
              </span>
            </div>
            <h3 className="font-semibold text-white mb-1">Total Features</h3>
            <p className="text-sm text-white/60">{overviewStats.totalFeatures} individual features</p>
          </div>

          <div className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 border border-orange-500/20 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-orange-500/20 rounded-lg">
                <Database className="w-6 h-6 text-orange-400" />
              </div>
              <span className="text-2xl font-bold text-orange-400">
                {overviewStats.totalDataPoints.toLocaleString()}
              </span>
            </div>
            <h3 className="font-semibold text-white mb-1">Total Data Points</h3>
            <p className="text-sm text-white/60">{overviewStats.totalDataPoints.toLocaleString()} data points tracked</p>
          </div>
        </motion.div>

        {/* Overall Tool Analysis Charts */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <DistributionCharts
            data={aggregatedData}
            title="Overall Tool Distribution Analysis"
          />
        </motion.div>

        {/* Feature Categories Area Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
        >
          <FeatureCategoryChart
            categoriesData={categoriesData}
            title="Feature Categories Overview"
          />
        </motion.div>


      </div>
    </>
  );
}