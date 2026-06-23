import { FeatureData, SubFeatureData, getDataPointsCount } from '../_stores/dataProgressionStore';

export interface Insight {
  type: 'success' | 'warning' | 'info' | 'recommendation';
  title: string;
  description: string;
  metric?: string;
}

// Generate insights for a single feature
export function generateFeatureInsights(
  feature: FeatureData,
  subFeatures: SubFeatureData[]
): Insight[] {
  const insights: Insight[] = [];
  const dataPoints = getDataPointsCount(feature);
  const contextualRate = (feature.distributions.contextual.contextual / dataPoints) * 100;

  // Performance insights
  if (contextualRate >= 80) {
    insights.push({
      type: 'success',
      title: 'Excellent Performance',
      description: `This feature shows outstanding contextual usage patterns, indicating users are effectively utilizing it in relevant scenarios.`,
      metric: `${contextualRate.toFixed(1)}%`
    });
  } else if (contextualRate < 50) {
    insights.push({
      type: 'warning',
      title: 'Low Contextual Usage',
      description: `Users may be struggling to use this feature appropriately. Consider improving documentation or user guidance.`,
      metric: `${contextualRate.toFixed(1)}%`
    });
  }

  // Data volume insights
  if (dataPoints < 1000) {
    insights.push({
      type: 'info',
      title: 'Limited Data Sample',
      description: `With ${dataPoints.toLocaleString()} data points, consider collecting more usage data for more reliable insights and trend analysis.`,
      metric: `${dataPoints.toLocaleString()} ops`
    });
  } else if (dataPoints > 50000) {
    insights.push({
      type: 'success',
      title: 'Rich Data Collection',
      description: `Excellent data volume provides highly reliable insights. This feature is well-documented through extensive usage patterns.`,
      metric: `${dataPoints.toLocaleString()} ops`
    });
  }

  // Sub-features insights
  if (subFeatures.length === 0) {
    insights.push({
      type: 'recommendation',
      title: 'Consider Sub-Feature Analysis',
      description: `Breaking down this feature into sub-components could provide more granular insights and help identify specific areas for improvement.`
    });
  } else {
    const lowPerformingSubFeatures = subFeatures.filter(sf => {
      const sfContextual = (sf.distributions.contextual.contextual / getDataPointsCount(sf)) * 100;
      return sfContextual < 40;
    });

    if (lowPerformingSubFeatures.length > 0) {
      insights.push({
        type: 'warning',
        title: 'Underperforming Sub-Features',
        description: `${lowPerformingSubFeatures.length} sub-features show poor contextual usage. Focus optimization efforts on: ${lowPerformingSubFeatures.slice(0, 2).map(sf => sf.sub_feature_name).join(', ')}.`,
        metric: `${lowPerformingSubFeatures.length} issues`
      });
    }

    const bestSubFeature = subFeatures.reduce((best, current) => {
      const currentRate = (current.distributions.contextual.contextual / getDataPointsCount(current)) * 100;
      const bestRate = (best.distributions.contextual.contextual / getDataPointsCount(best)) * 100;
      return currentRate > bestRate ? current : best;
    });

    const bestRate = (bestSubFeature.distributions.contextual.contextual / getDataPointsCount(bestSubFeature)) * 100;
    if (bestRate > 85) {
      insights.push({
        type: 'success',
        title: 'Best Practice Example',
        description: `"${bestSubFeature.sub_feature_name}" demonstrates excellent usage patterns. Use this as a model for improving other sub-features.`,
        metric: `${bestRate.toFixed(1)}%`
      });
    }
  }

  // Resolution diversity insights
  const resolutionCount = Object.keys(feature.distributions.resolutions).length;
  if (resolutionCount < 3) {
    insights.push({
      type: 'recommendation',
      title: 'Expand Resolution Testing',
      description: `Currently tested on ${resolutionCount} resolutions. Consider expanding to more screen sizes for broader compatibility insights.`,
      metric: `${resolutionCount} resolutions`
    });
  }

  return insights;
}

// Generate insights for a category
export function generateCategoryInsights(
  category: string,
  features: FeatureData[]
): Insight[] {
  const insights: Insight[] = [];

  const totalDataPoints = features.reduce((sum, f) => sum + getDataPointsCount(f), 0);
  const avgContextual = features.reduce((sum, f) => {
    const rate = (f.distributions.contextual.contextual / getDataPointsCount(f)) * 100;
    return sum + rate;
  }, 0) / features.length;

  // Category performance
  if (avgContextual >= 75) {
    insights.push({
      type: 'success',
      title: 'High-Performing Category',
      description: `This category shows strong overall performance with consistent contextual usage across most features.`,
      metric: `${avgContextual.toFixed(1)}% avg`
    });
  } else if (avgContextual < 60) {
    insights.push({
      type: 'warning',
      title: 'Category Needs Attention',
      description: `Below-average contextual usage suggests users may face challenges with features in this category. Consider UX improvements.`,
      metric: `${avgContextual.toFixed(1)}% avg`
    });
  }

  // Feature distribution insights
  const mostUsedFeature = features.reduce((max, current) =>
    getDataPointsCount(current) > getDataPointsCount(max) ? current : max
  );
  const leastUsedFeature = features.reduce((min, current) =>
    getDataPointsCount(current) < getDataPointsCount(min) ? current : min
  );

  const usageRatio = getDataPointsCount(mostUsedFeature) / getDataPointsCount(leastUsedFeature);
  if (usageRatio > 10) {
    insights.push({
      type: 'info',
      title: 'Uneven Feature Usage',
      description: `Significant usage disparity detected. "${mostUsedFeature.feature_name}" is heavily used while "${leastUsedFeature.feature_name}" shows limited adoption.`,
      metric: `${usageRatio.toFixed(1)}x difference`
    });
  }

  // Data collection insights
  if (totalDataPoints < 5000) {
    insights.push({
      type: 'recommendation',
      title: 'Increase Data Collection',
      description: `Category would benefit from more comprehensive data collection to identify trends and improvement opportunities.`,
      metric: `${totalDataPoints.toLocaleString()} total ops`
    });
  }

  // Feature count insights
  if (features.length < 3) {
    insights.push({
      type: 'info',
      title: 'Limited Feature Coverage',
      description: `Consider expanding feature analysis in this category or consolidating with related categories for better insights.`,
      metric: `${features.length} features`
    });
  }

  return insights;
}

// Generate insights for a sub-feature
export function generateSubFeatureInsights(subFeature: SubFeatureData): Insight[] {
  const insights: Insight[] = [];
  const totalCount = getDataPointsCount(subFeature);
  const contextualPercentage = totalCount > 0
    ? (subFeature.distributions.contextual.contextual / totalCount * 100)
    : 0;

  // Performance analysis
  if (contextualPercentage >= 80) {
    insights.push({
      type: 'success',
      title: 'Optimal Usage Pattern',
      description: `This sub-feature demonstrates excellent contextual usage, indicating users understand when and how to use it effectively.`,
      metric: `${contextualPercentage.toFixed(1)}%`
    });
  } else if (contextualPercentage < 50) {
    insights.push({
      type: 'warning',
      title: 'Usage Pattern Concern',
      description: `Low contextual usage suggests users may need better guidance or the feature interface requires improvement.`,
      metric: `${contextualPercentage.toFixed(1)}%`
    });
  }

  // Data volume
  if (totalCount < 500) {
    insights.push({
      type: 'info',
      title: 'Limited Usage Data',
      description: `With ${totalCount.toLocaleString()} operations, more data would help validate current insights and identify usage trends.`,
      metric: `${totalCount.toLocaleString()} ops`
    });
  }

  // Technical insights
  const resolutionCount = Object.keys(subFeature.distributions.resolutions).length;
  const osCount = Object.keys(subFeature.distributions.os_types).length;

  if (resolutionCount < 3) {
    insights.push({
      type: 'recommendation',
      title: 'Expand Resolution Coverage',
      description: `Testing across more screen resolutions would provide better insights into cross-platform performance.`,
      metric: `${resolutionCount} resolutions`
    });
  }

  if (osCount < 2) {
    insights.push({
      type: 'recommendation',
      title: 'Multi-Platform Testing',
      description: `Expanding testing to multiple operating systems would help identify platform-specific usage patterns.`,
      metric: `${osCount} OS types`
    });
  }

  // Excellence recognition
  if (contextualPercentage >= 85 && totalCount >= 2000) {
    insights.push({
      type: 'success',
      title: 'Exemplary Performance',
      description: `This sub-feature represents a best practice example with high contextual usage and substantial data validation.`,
      metric: 'Top Performer'
    });
  }

  return insights;
}

// Generate insights for overall tool
export function generateOverallInsights(
  categoriesData: Record<string, FeatureData[]>,
  totalDataPoints: number,
  totalCategories: number,
  totalFeatures: number
): Insight[] {
  const insights: Insight[] = [];

  // Overall data health
  if (totalDataPoints > 100000) {
    insights.push({
      type: 'success',
      title: 'Comprehensive Data Collection',
      description: `Excellent data volume across ${totalCategories} categories provides robust foundation for data-driven decisions.`,
      metric: `${totalDataPoints.toLocaleString()} ops`
    });
  }

  // Category balance
  const categoryDataPoints = Object.entries(categoriesData).map(([cat, features]) => ({
    category: cat,
    dataPoints: features.reduce((sum, f) => sum + getDataPointsCount(f), 0)
  }));

  const maxCategoryData = Math.max(...categoryDataPoints.map(c => c.dataPoints));
  const minCategoryData = Math.min(...categoryDataPoints.map(c => c.dataPoints));
  const dataBalance = maxCategoryData / minCategoryData;

  if (dataBalance > 20) {
    const mostActive = categoryDataPoints.find(c => c.dataPoints === maxCategoryData);
    const leastActive = categoryDataPoints.find(c => c.dataPoints === minCategoryData);

    insights.push({
      type: 'warning',
      title: 'Data Collection Imbalance',
      description: `Significant disparity between categories. "${mostActive?.category}" has ${dataBalance.toFixed(1)}x more data than "${leastActive?.category}".`,
      metric: `${dataBalance.toFixed(1)}x imbalance`
    });
  }

  // Feature distribution
  const avgFeaturesPerCategory = totalFeatures / totalCategories;
  if (avgFeaturesPerCategory < 3) {
    insights.push({
      type: 'recommendation',
      title: 'Expand Feature Analysis',
      description: `Consider deeper feature analysis or category consolidation to improve insight granularity.`,
      metric: `${avgFeaturesPerCategory.toFixed(1)} avg features/category`
    });
  }

  return insights;
}