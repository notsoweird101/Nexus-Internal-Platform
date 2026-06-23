// _context/DataProgressionContext.tsx
"use client";

import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDataProgressionStore } from '../_stores/dataProgressionStore';
import { useDataProgressionOverview } from '../_hooks/useDataProgressionQueries';
import { FeatureData, SubFeatureData } from '../_stores/dataProgressionStore';

interface DataProgressionContextType {
  loading: boolean;
  error: string | null;
  toolsData: any;
  featuresData: any[];
  subFeaturesData: any[];
  categoriesData: Record<string, any[]>;
  overallStats: any;
  currentCycleId: string | null;
  aggregatedFeaturesData: FeatureData[]; // NEW
  aggregatedSubFeaturesData: SubFeatureData[]; // NEW
}

const DataProgressionContext = createContext<DataProgressionContextType | undefined>(undefined);

// Provider Component
export function DataProgressionProvider({ children }: { children: React.ReactNode }) {
  const searchParams = useSearchParams();
  const currentCycleId = searchParams.get('cycle_id');

  // Zustand store
  const {
    toolData,
    categoriesData,
    featuresData,
    subFeaturesData,
    loading,
    error,
    overallStats,
    setToolData,
    setCategoriesData,
    setFeaturesData,
    setSubFeaturesData,
    setLoading,
    setError,
    isCacheValid,
  } = useDataProgressionStore();

  // TanStack queries - pass cycleId to filter data
  const [toolsQuery, featuresQuery, subFeaturesQuery] = useDataProgressionOverview(currentCycleId || undefined);

  // Load data on mount and manage loading states
  useEffect(() => {
    // Check if cache is valid first
    if (isCacheValid() && toolData && Object.keys(categoriesData).length > 0) {
      console.log('🎯 DataProgression: Using cached data');
      setLoading(false);
      return;
    }

    // If queries are still loading, keep loading state true
    if (toolsQuery.isLoading || featuresQuery.isLoading || subFeaturesQuery.isLoading) {
      setLoading(true);
      return;
    }

    // If all queries have data, process it
    if (toolsQuery.data && featuresQuery.data && subFeaturesQuery.data) {
      console.log('🔥 DataProgression: All data loaded successfully');
      console.log('📊 DataProgression: Sample feature data:', featuresQuery.data[0]);

      try {
        // Set tool data
        setToolData(toolsQuery.data);

        // Set features data
        const featuresMap: Record<string, any> = {};
        featuresQuery.data.forEach((feature: any) => {
          console.log('📄 Processing feature:', feature.id, 'Category:', feature.category, 'DataPoints:', feature.total_data_points);
          featuresMap[feature.id] = feature;
        });
        setFeaturesData(featuresMap);

        // Set subfeatures data
        const subFeaturesMap: Record<string, any> = {};
        subFeaturesQuery.data.forEach((subFeature: any) => {
          subFeaturesMap[subFeature.id] = subFeature;
        });
        setSubFeaturesData(subFeaturesMap);

        // Group features by category for sidebar
        const categoriesMap: Record<string, any[]> = {};
        featuresQuery.data.forEach((feature: any) => {
          const category = feature.category;
          if (!categoriesMap[category]) {
            categoriesMap[category] = [];
          }
          categoriesMap[category].push(feature);
        });
        setCategoriesData(categoriesMap);

        setLoading(false);
      } catch (error: any) {
        console.error('❌ DataProgression: Failed to process data:', error);
        setError(error.message || 'Failed to process data');
        setLoading(false);
      }
    }
  }, [
    toolsQuery.data,
    featuresQuery.data,
    subFeaturesQuery.data,
    toolsQuery.isLoading,
    featuresQuery.isLoading,
    subFeaturesQuery.isLoading,
    currentCycleId, // Re-run when cycle changes
  ]);

  // Handle query errors
  useEffect(() => {
    const errors = [toolsQuery.error, featuresQuery.error, subFeaturesQuery.error]
      .filter(Boolean)
      .map((err: any) => err?.message || 'Unknown error');

    if (errors.length > 0) {
      setError(errors.join(', '));
      setLoading(false);
    }
  }, [toolsQuery.error, featuresQuery.error, subFeaturesQuery.error]);

  // NEW: Aggregate features by feature_id when no cycle is selected
  const aggregatedFeaturesData = useMemo(() => {
    const allFeatures = Object.values(featuresData) as FeatureData[];
    
    if (currentCycleId) {
      // Filter by selected cycle
      return allFeatures.filter(f => f.cycle_id === currentCycleId);
    }

    // Aggregate across all cycles
    const featureMap = new Map<string, FeatureData>();

    allFeatures.forEach(feature => {
      const key = feature.feature_id;
      
      if (!featureMap.has(key)) {
        // First occurrence - create base
        featureMap.set(key, {
          ...feature,
          id: `aggregated-${key}`,
          cycle_id: 'all-cycles',
          total_data_points: feature.total_data_points,
          distributions: {
            resolutions: { ...feature.distributions.resolutions },
            os_types: { ...feature.distributions.os_types },
            contextual: {
              contextual: feature.distributions.contextual.contextual,
              non_contextual: feature.distributions.contextual.non_contextual,
            },
          },
        });
      } else {
        // Aggregate with existing
        const existing = featureMap.get(key)!;
        
        existing.total_data_points += feature.total_data_points;
        
        // Aggregate resolutions
        Object.entries(feature.distributions.resolutions).forEach(([res, count]) => {
          existing.distributions.resolutions[res] = 
            (existing.distributions.resolutions[res] || 0) + count;
        });
        
        // Aggregate OS types
        Object.entries(feature.distributions.os_types).forEach(([os, count]) => {
          existing.distributions.os_types[os] = 
            (existing.distributions.os_types[os] || 0) + count;
        });
        
        // Aggregate contextual data
        existing.distributions.contextual.contextual += feature.distributions.contextual.contextual;
        existing.distributions.contextual.non_contextual += feature.distributions.contextual.non_contextual;
      }
    });

    return Array.from(featureMap.values());
  }, [featuresData, currentCycleId]);

  // NEW: Aggregate subfeatures by sub_feature_id when no cycle is selected
  const aggregatedSubFeaturesData = useMemo(() => {
    const allSubFeatures = Object.values(subFeaturesData) as SubFeatureData[];
    
    if (currentCycleId) {
      // Filter by selected cycle
      return allSubFeatures.filter(sf => sf.cycle_id === currentCycleId);
    }

    // Aggregate across all cycles
    const subFeatureMap = new Map<string, SubFeatureData>();

    allSubFeatures.forEach(subFeature => {
      const key = `${subFeature.feature_id}-${subFeature.sub_feature_id}`;
      
      if (!subFeatureMap.has(key)) {
        // First occurrence - create base
        subFeatureMap.set(key, {
          ...subFeature,
          id: `aggregated-${key}`,
          cycle_id: 'all-cycles',
          total_count: subFeature.total_count,
          distributions: {
            resolutions: { ...subFeature.distributions.resolutions },
            os_types: { ...subFeature.distributions.os_types },
            contextual: {
              contextual: subFeature.distributions.contextual.contextual,
              non_contextual: subFeature.distributions.contextual.non_contextual,
            },
          },
        });
      } else {
        // Aggregate with existing
        const existing = subFeatureMap.get(key)!;
        
        existing.total_count += subFeature.total_count;
        
        // Aggregate resolutions
        Object.entries(subFeature.distributions.resolutions).forEach(([res, count]) => {
          existing.distributions.resolutions[res] = 
            (existing.distributions.resolutions[res] || 0) + count;
        });
        
        // Aggregate OS types
        Object.entries(subFeature.distributions.os_types).forEach(([os, count]) => {
          existing.distributions.os_types[os] = 
            (existing.distributions.os_types[os] || 0) + count;
        });
        
        // Aggregate contextual data
        existing.distributions.contextual.contextual += subFeature.distributions.contextual.contextual;
        existing.distributions.contextual.non_contextual += subFeature.distributions.contextual.non_contextual;
      }
    });

    return Array.from(subFeatureMap.values());
  }, [subFeaturesData, currentCycleId]);

  // Context value
  const contextValue: DataProgressionContextType = {
    loading: loading || toolsQuery.isLoading || featuresQuery.isLoading || subFeaturesQuery.isLoading,
    error: error || toolsQuery.error?.message || featuresQuery.error?.message || subFeaturesQuery.error?.message || null,
    toolsData: toolData,
    featuresData: Object.values(featuresData),
    subFeaturesData: Object.values(subFeaturesData),
    categoriesData,
    overallStats,
    currentCycleId,
    aggregatedFeaturesData, // NEW
    aggregatedSubFeaturesData, // NEW
  };

  return (
    <DataProgressionContext.Provider value={contextValue}>
      {children}
    </DataProgressionContext.Provider>
  );
}

// Hook to use the context
export function useDataProgressionContext() {
  const context = useContext(DataProgressionContext);
  if (!context) {
    throw new Error('useDataProgressionContext must be used within DataProgressionProvider');
  }
  return context;
}
