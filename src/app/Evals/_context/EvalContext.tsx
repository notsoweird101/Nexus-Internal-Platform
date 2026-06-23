'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useRef, useMemo } from 'react';
import { 
  subscribeToAllEvals, 
  subscribeToOverallStats,
  cleanupAllListeners,
  FirestoreEvalStructure,
  fetchAllEvals,
} from '../_data';
import { getCache, setCache, clearAllCache } from "../../utils/cacheManager";

interface EvalContextType {
  allEvals: FirestoreEvalStructure | null;
  loading: boolean;
  error: string | null;
  selectedEvalType: string | null;
  selectedCategory: string | null;
  selectedEvaluation: string | null;
  selectedEvaluationData: any | null;
  selectedCycle: string; // Changed from number to string
  overallStats: {
    avgSuccess: number;
    totalPrompts: number;
    totalEvals: number;
  };
  setSelectedEvalType: (type: string | null) => void;
  setSelectedCategory: (category: string | null) => void;
  setSelectedEvaluation: (evaluation: string | null) => void;
  setSelectedCycle: (cycle: string) => void; // Changed from number to string
  refreshData: (bypassCache?: boolean) => void;
  clearCache: () => void;
  isCached: boolean;
}

const EvalContext = createContext<EvalContextType | undefined>(undefined);

interface EvalProviderProps {
  children: ReactNode;
  enableCache?: boolean;
}

// Singleton pattern for analytics data to prevent re-initialization
class AnalyticsDataSingleton {
  private static instance: AnalyticsDataSingleton;
  private data: FirestoreEvalStructure | null = null;
  private loading: boolean = true;
  private error: string | null = null;
  private overallStats = { avgSuccess: 0, totalPrompts: 0, totalEvals: 0 };
  private isInitialized: boolean = false;
  private listeners: {
    unsubscribeEvals: (() => void) | null;
    unsubscribeStats: (() => void) | null;
    isSetup: boolean;
  } = {
    unsubscribeEvals: null,
    unsubscribeStats: null,
    isSetup: false
  };
  private subscribers: Set<(state: any) => void> = new Set();
  private providerCount: number = 0;

  static getInstance(): AnalyticsDataSingleton {
    if (!AnalyticsDataSingleton.instance) {
      AnalyticsDataSingleton.instance = new AnalyticsDataSingleton();
    }
    return AnalyticsDataSingleton.instance;
  }

  subscribe(callback: (state: any) => void) {
    this.subscribers.add(callback);
    // Immediately call with current state
    callback({
      data: this.data,
      loading: this.loading,
      error: this.error,
      overallStats: this.overallStats,
      isInitialized: this.isInitialized
    });
    
    return () => {
      this.subscribers.delete(callback);
    };
  }

  private notifySubscribers() {
    const state = {
      data: this.data,
      loading: this.loading,
      error: this.error,
      overallStats: this.overallStats,
      isInitialized: this.isInitialized
    };
    this.subscribers.forEach(callback => callback(state));
  }

  updateData(data: FirestoreEvalStructure) {
    console.log('📦 Singleton updating data with fresh content');
    this.data = data;
    this.loading = false;
    this.error = null;
    this.isInitialized = true;
    this.notifySubscribers();
  }

  updateError(error: string) {
    console.error('❌ Singleton updating with error:', error);
    this.error = error;
    this.loading = false;
    this.notifySubscribers();
  }

  updateStats(stats: any) {
    console.log('📊 Singleton updating stats:', stats);
    this.overallStats = stats;
    this.notifySubscribers();
  }

  setLoading(loading: boolean) {
    this.loading = loading;
    this.notifySubscribers();
  }

  async initialize(enableCache: boolean) {
    if (this.listeners.isSetup) {
      console.log('⚡ Singleton already initialized, skipping');
      return;
    }
    
    console.log('🚀 Initializing analytics data singleton with cache:', enableCache);
    this.listeners.isSetup = true;
    
    try {
      this.setLoading(true);
      
      // Try cache first using your cache manager
      if (enableCache) {
        console.log('🔍 Checking cache for initial data...');
        const cachedData = await getCache('firestore:Evals');
        if (cachedData) {
          console.log('⚡ Found cached data, serving immediately');
          this.updateData(cachedData);
        }
      }
      
      // Initial fetch with cache using your cache manager
      console.log('📥 Fetching initial data...');
      const initialData = await fetchAllEvals(enableCache);
      this.updateData(initialData);
      
      // Setup real-time listeners
      console.log('🔄 Setting up real-time listeners...');
      this.listeners.unsubscribeEvals = subscribeToAllEvals(
        (data) => {
          console.log('🔄 Singleton received real-time eval update');
          this.updateData(data);
        },
        (error) => {
          console.error('❌ Singleton eval listener error:', error);
          this.updateError(`Real-time sync error: ${error.message}`);
        },
        enableCache
      );

      this.listeners.unsubscribeStats = subscribeToOverallStats(
        (stats) => {
          console.log('📊 Singleton received real-time stats update');
          this.updateStats(stats);
        },
        (error) => {
          console.error('❌ Singleton stats listener error:', error);
        },
        enableCache
      );
      
      console.log('✅ Singleton initialization completed');
      
    } catch (err) {
      console.error('❌ Singleton initialization failed:', err);
      this.updateError(err instanceof Error ? err.message : 'Failed to load data');
    }
  }

  incrementProviderCount() {
    this.providerCount++;
    console.log(`📦 Provider mounted, count: ${this.providerCount}`);
  }

  decrementProviderCount() {
    this.providerCount--;
    console.log(`🗑️ Provider unmounted, count: ${this.providerCount}`);
    
    if (this.providerCount === 0) {
      // Cleanup with delay to allow for quick remounts
      setTimeout(() => {
        if (this.providerCount === 0) {
          console.log('🧹 No active providers, cleaning up singleton');
          this.cleanup();
        }
      }, 500); // Increased delay for better UX
    }
  }

  private cleanup() {
    console.log('🧹 Singleton cleanup starting...');
    
    if (this.listeners.unsubscribeEvals) {
      this.listeners.unsubscribeEvals();
      this.listeners.unsubscribeEvals = null;
    }
    if (this.listeners.unsubscribeStats) {
      this.listeners.unsubscribeStats();
      this.listeners.unsubscribeStats = null;
    }
    
    this.listeners.isSetup = false;
    cleanupAllListeners();
    
    // Reset state
    this.data = null;
    this.loading = true;
    this.error = null;
    this.overallStats = { avgSuccess: 0, totalPrompts: 0, totalEvals: 0 };
    this.isInitialized = false;
    this.subscribers.clear();
    
    console.log('✅ Singleton cleanup completed');
  }

  async refresh(bypassCache: boolean = false, enableCache: boolean = true) {
    console.log('🔄 Singleton refresh requested, bypassCache:', bypassCache);
    this.setLoading(true);
    
    try {
      if (bypassCache && enableCache) {
        console.log('🗑️ Clearing all cache before refresh using your cache manager');
        await clearAllCache();
      }
      
      console.log('📥 Fetching fresh data using your cache manager...');
      const data = await fetchAllEvals(enableCache && !bypassCache);
      this.updateData(data);
      
      console.log('✅ Singleton refresh completed');
    } catch (err) {
      console.error('❌ Singleton refresh failed:', err);
      this.updateError(err instanceof Error ? err.message : 'Refresh failed');
    }
  }
}

const analyticsSingleton = AnalyticsDataSingleton.getInstance();

export function EvalProvider({ children, enableCache = true }: EvalProviderProps) {
  // Singleton state
  const [singletonState, setSingletonState] = useState({
    data: null as FirestoreEvalStructure | null,
    loading: true,
    error: null as string | null,
    overallStats: { avgSuccess: 0, totalPrompts: 0, totalEvals: 0 },
    isInitialized: false
  });
  
  // Component-specific state (selection state)
  const [selectedEvalType, setSelectedEvalType] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedEvaluation, setSelectedEvaluation] = useState<string | null>(null);
  const [selectedCycle, setSelectedCycleState] = useState<string>(''); // Changed to string
  
  // Debug wrapper for setSelectedCycle
  const setSelectedCycle = React.useCallback((newCycle: string) => {
    console.log('🎯 EvalContext: setSelectedCycle called with:', newCycle, 'Current:', selectedCycle);
    setSelectedCycleState(newCycle);
  }, [selectedCycle]);
  
  const providerIdRef = useRef(Math.random().toString(36).substr(2, 9));

  // Helper function to get cycle ID from cycle object
  const getCycleId = (c: any): string => {
    const id = c.cycleId ?? c.id;
    return typeof id === 'string' ? id : String(id);
  };

  // Subscribe to singleton
  useEffect(() => {
    console.log(`🔌 Provider ${providerIdRef.current} connecting to singleton`);
    analyticsSingleton.incrementProviderCount();
    
    const unsubscribe = analyticsSingleton.subscribe((state) => {
      setSingletonState(state);
    });
    
    // Initialize if needed
    if (!singletonState.isInitialized) {
      analyticsSingleton.initialize(enableCache);
    }
    
    return () => {
      console.log(`🔌 Provider ${providerIdRef.current} disconnecting from singleton`);
      unsubscribe();
      analyticsSingleton.decrementProviderCount();
    };
  }, [enableCache, singletonState.isInitialized]);

  // Memoized callbacks to prevent child re-renders
  const refreshData = useMemo(() => 
    async (bypassCache: boolean = false) => {
      console.log('🔄 Manual refresh requested via context');
      await analyticsSingleton.refresh(bypassCache, enableCache);
    }, [enableCache]);

  const clearCache = useMemo(() => 
    async () => {
      if (!enableCache) {
        console.warn('⚠️ Cache is disabled, nothing to clear');
        return;
      }
      
      try {
        console.log('🗑️ Manual cache clear requested using your cache manager');
        await clearAllCache();
        await analyticsSingleton.refresh(true, enableCache);
        console.log('✅ Cache cleared and data refreshed');
      } catch (err) {
        console.error('❌ Failed to clear cache:', err);
      }
    }, [enableCache]);

  // Memoized selection setters
  const memoizedSetters = useMemo(() => ({
    setSelectedEvalType,
    setSelectedCategory,
    setSelectedEvaluation,
    setSelectedCycle, // This now uses the debug wrapper
  }), [setSelectedCycle]); // Add setSelectedCycle to dependencies

  // Computed evaluation object
  const selectedEvaluationData = useMemo(() => {
    if (!selectedEvalType || !selectedCategory || !selectedEvaluation || !singletonState.data) {
      return null;
    }
    return singletonState.data[selectedEvalType]?.[selectedCategory]?.[selectedEvaluation] ?? null;
  }, [selectedEvalType, selectedCategory, selectedEvaluation, singletonState.data]);

  // Auto-select latest cycle when evaluation data changes - DISABLE THIS FOR NOW
  useEffect(() => {
    // TEMPORARILY DISABLED - This might be overriding manual selections
    // if (selectedEvaluationData?.recentEvalCycles && 
    //     Array.isArray(selectedEvaluationData.recentEvalCycles) && 
    //     selectedEvaluationData.recentEvalCycles.length > 0) {
      
    //   // Get all cycle IDs and find the latest one
    //   const cycleIds = selectedEvaluationData.recentEvalCycles
    //     .map((cycle: any) => getCycleId(cycle))
    //     .filter(Boolean);
      
    //   if (cycleIds.length > 0) {
    //     // Sort cycle IDs numerically and get the latest
    //     const latestCycleId = cycleIds
    //       .sort((a: string, b: string) => {
    //         const aNum = parseInt(a) || 0;
    //         const bNum = parseInt(b) || 0;
    //         return bNum - aNum; // Descending order
    //       })[0];
        
    //     if (latestCycleId && latestCycleId !== selectedCycle) {
    //       console.log(`🔄 Auto-selecting latest cycle: ${latestCycleId}`);
    //       setSelectedCycle(latestCycleId);
    //     }
    //   }
    // }
    
    console.log('EvalContext: Auto-cycle selection DISABLED to prevent override');
  }, [selectedEvaluationData, selectedCycle, getCycleId]);

  // Memoized context value to prevent unnecessary re-renders
  const value: EvalContextType = useMemo(() => ({
    allEvals: singletonState.data,
    loading: singletonState.loading,
    error: singletonState.error,
    selectedEvalType,
    selectedCategory,
    selectedEvaluation,
    selectedEvaluationData,
    selectedCycle,
    overallStats: singletonState.overallStats,
    setSelectedEvalType: memoizedSetters.setSelectedEvalType,
    setSelectedCategory: memoizedSetters.setSelectedCategory,
    setSelectedEvaluation: memoizedSetters.setSelectedEvaluation,
    setSelectedCycle: memoizedSetters.setSelectedCycle,
    refreshData,
    clearCache,
    isCached: enableCache,
  }), [
    singletonState,
    selectedEvalType,
    selectedCategory,
    selectedEvaluation,
    selectedEvaluationData,
    selectedCycle,
    memoizedSetters,
    refreshData,
    clearCache,
    enableCache
  ]);

  return (
    <EvalContext.Provider value={value}>
      {children}
    </EvalContext.Provider>
  );
}

export function useEvalContext() {
  const context = useContext(EvalContext);
  if (context === undefined) {
    throw new Error('useEvalContext must be used within an EvalProvider');
  }
  return context;
}

// Hook for cache-aware data fetching using your cache manager
export function useCachedEvalData() {
  const context = useEvalContext();
  
  const forceRefresh = useMemo(() => 
    () => {
      console.log('🔄 Force refresh triggered');
      return context.refreshData(true);
    }, [context.refreshData]);
    
  const softRefresh = useMemo(() => 
    () => {
      console.log('🔄 Soft refresh triggered');
      return context.refreshData(false);
    }, [context.refreshData]);
  
  return useMemo(() => ({
    ...context,
    forceRefresh,
    softRefresh,
  }), [context, forceRefresh, softRefresh]);
}