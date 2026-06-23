// app/analytics/_data/index.ts
import { doc, collection, onSnapshot, getDocs, getDoc, Unsubscribe } from 'firebase/firestore';
import { db } from '@/app/utils/init-firebase';
import { getCache, setCache, invalidateCache, clearAllCache } from "../../utils/cacheManager";

export interface EvalCycle {
  id: string; // Changed from number to string
  cycleId?: string; // For feature-level cycles
  success: number;
  failure: number;
  promptCount: number;
  features?: Record<string, {
    success: number;
    failure: number;
    promptCount: number;
  }>;
}

export interface FeatureEvalData {
  cycleId: string; // String cycle ID
  success: number;
  failure: number;
  promptCount: number;
}

export interface Feature {
  id: string;
  name: string;
  evalData: FeatureEvalData[]; // Array of eval data per cycle
}

export interface BaseEval {
  id: string;
  name: string;
  questionId?: string; // Added questionId for Metabase integration
  recentEvalCycles: EvalCycle[];
  features?: Record<string, Feature>; // Optional features
  [key: string]: any; // Allow any additional properties
}

export interface EvalData {
  [category: string]: {
    [evalKey: string]: BaseEval;
  };
}

export interface FirestoreEvalStructure {
  [evalType: string]: EvalData;
}

// ===== COMPARISON INTERFACES =====
export interface ComparisonItem {
  id: string;
  evalType: string;
  category?: string;
  evalName?: string;
  cycles: string[];
  label: string;
  displayPath: string;
}

export interface ComparisonData {
  itemId: string;
  evalType: string;
  category?: string;
  evalName?: string;
  cycles: {
    cycleId: string;
    success: number;
    failure: number;
    promptCount: number;
    timestamp?: string | null;
    date?: Date | null;
  }[];
  metadata: {
    name: string;
    totalCycles: number;
    avgSuccess: number;
    trend: 'up' | 'down' | 'stable';
  };
}

// Active listeners tracking
const activeListeners = new Map<string, Unsubscribe>();

// Cache paths
const CACHE_PATHS = {
  ALL_EVALS: 'firestore:Evals',
  EVAL_TYPE: (evalType: string) => `firestore:Evals/${evalType}`,
  CATEGORY: (evalType: string, category: string) => `firestore:Evals/${evalType}/${category}`,
  SPECIFIC_EVAL: (evalType: string, category: string, evalKey: string) => 
    `firestore:Evals/${evalType}/${category}/${evalKey}`,
} as const;

// Helper function to get cycle ID consistently
export function getCycleId(cycle: any): string {
  const id = cycle.cycleId ?? cycle.id;
  return typeof id === 'string' ? id : String(id);
}

// ===== COMPARISON HELPER FUNCTIONS =====

// Enhanced date extraction from cycle IDs
export function extractDateFromCycleId(cycleId: string): Date | null {
  try {
    // Look for date pattern YYYYMMDD anywhere in the string
    const dateMatch = cycleId.match(/(\d{8})/);
    if (dateMatch) {
      const dateStr = dateMatch[1];
      const year = parseInt(dateStr.substring(0, 4));
      const month = parseInt(dateStr.substring(4, 6)) - 1; // Month is 0-indexed
      const day = parseInt(dateStr.substring(6, 8));
      
      const date = new Date(year, month, day);
      
      // Validate the date
      if (date.getFullYear() === year && 
          date.getMonth() === month && 
          date.getDate() === day) {
        return date;
      }
    }
    
    return null;
  } catch (error) {
    console.warn('Error extracting date from cycle ID:', cycleId, error);
    return null;
  }
}

// Extract timestamp from cycle ID (for sorting and display)
export function extractTimestampFromCycleId(cycleId: string): string | null {
  try {
    // Look for timestamp pattern YYYYMMDD-HHMMSS or just YYYYMMDD
    const timestampMatch = cycleId.match(/(\d{8})-(\d{6})/);
    if (timestampMatch) {
      return `${timestampMatch[1]}-${timestampMatch[2]}`;
    }
    
    // If no time part, just return the date part
    const dateMatch = cycleId.match(/(\d{8})/);
    if (dateMatch) {
      return dateMatch[1];
    }
    
    return null;
  } catch (error) {
    console.warn('Error extracting timestamp from cycle ID:', cycleId, error);
    return null;
  }
}

// Filter cycles by date range
export function filterCyclesByDateRange(
  cycles: any[],
  dateRange: { start: string; end: string } | null
): any[] {
  if (!dateRange) return cycles;
  
  const startDate = new Date(dateRange.start);
  const endDate = new Date(dateRange.end);
  
  return cycles.filter(cycle => {
    const cycleDate = extractDateFromCycleId(getCycleId(cycle));
    if (!cycleDate) return false; // Exclude cycles without valid dates
    
    return cycleDate >= startDate && cycleDate <= endDate;
  });
}

// Helper function to calculate trend
function calculateTrend(cycles: any[]): 'up' | 'down' | 'stable' {
  if (cycles.length < 2) return 'stable';
  
  const recent = cycles[cycles.length - 1];
  const previous = cycles[cycles.length - 2];
  
  if (recent.success > previous.success) return 'up';
  if (recent.success < previous.success) return 'down';
  return 'stable';
}

// ===== NEW COMPARISON API FUNCTIONS =====

// Extract cycles for a specific provider
function extractProviderCycles(
  providerData: BaseEval,
  requestedCycles: string[],
  item: ComparisonItem,
  selectedCycles?: string[],
  dateRange?: { start: string; end: string } | null
): ComparisonData | null {
  console.log(`\n🔍 Extracting cycles for provider: ${providerData.name}`);
  
  if (!providerData.recentEvalCycles || providerData.recentEvalCycles.length === 0) {
    console.warn('❌ No recentEvalCycles found for provider');
    return null;
  }

  const allCycles = providerData.recentEvalCycles;
  console.log('📋 Available cycles:', allCycles.map(c => ({
    id: getCycleId(c),
    success: c.success,
    failure: c.failure,
    promptCount: c.promptCount
  })));

  // Determine which cycles to use
  const cyclesToUse = selectedCycles && selectedCycles.length > 0 ? selectedCycles : requestedCycles;
  console.log('🎯 Filtering for cycles:', cyclesToUse);

  // Filter cycles
  let filteredCycles = allCycles.filter(cycle => {
    const cycleId = getCycleId(cycle);
    const isIncluded = cyclesToUse.includes(cycleId);
    console.log(`  Cycle ${cycleId}: ${isIncluded ? 'INCLUDED' : 'excluded'}`);
    return isIncluded;
  });

  // Apply date range filter if provided
  if (dateRange) {
    console.log('📅 Applying date range filter:', dateRange);
    const beforeDateFilter = filteredCycles.length;
    filteredCycles = filterCyclesByDateRange(filteredCycles, dateRange);
    console.log(`📅 Date filtering: ${beforeDateFilter} → ${filteredCycles.length} cycles`);
  }

  if (filteredCycles.length === 0) {
    console.warn('❌ No cycles remaining after filtering!');
    return null;
  }

  // Transform cycles
  const transformedCycles = filteredCycles.map(cycle => ({
    cycleId: getCycleId(cycle),
    success: cycle.success || 0,
    failure: cycle.failure || 0,
    promptCount: cycle.promptCount || 0,
    timestamp: extractTimestampFromCycleId(getCycleId(cycle)),
    date: extractDateFromCycleId(getCycleId(cycle))
  })).sort((a, b) => {
    // Sort by cycle ID numerically
    const aNum = parseInt(a.cycleId) || 0;
    const bNum = parseInt(b.cycleId) || 0;
    return aNum - bNum;
  });

  const avgSuccess = transformedCycles.length > 0 
    ? transformedCycles.reduce((sum, c) => sum + c.success, 0) / transformedCycles.length 
    : 0;

  console.log('✅ Provider cycles extracted:', {
    name: providerData.name,
    cycleCount: transformedCycles.length,
    avgSuccess: avgSuccess.toFixed(2)
  });

  return {
    itemId: item.id,
    evalType: item.evalType,
    category: item.category,
    evalName: item.evalName,
    cycles: transformedCycles,
    metadata: {
      name: providerData.name,
      totalCycles: transformedCycles.length,
      avgSuccess,
      trend: calculateTrend(transformedCycles)
    }
  };
}

// Aggregate category data for specific cycles
function aggregateCategoryForCycles(
  categoryData: Record<string, BaseEval>,
  requestedCycles: string[],
  item: ComparisonItem,
  selectedCycles?: string[],
  dateRange?: { start: string; end: string } | null
): ComparisonData | null {
  console.log(`\n🔄 Aggregating category for cycles`);
  console.log('📋 Providers in category:', Object.keys(categoryData));
  
  // Determine which cycles to use
  const cyclesToUse = selectedCycles && selectedCycles.length > 0 ? selectedCycles : requestedCycles;
  console.log('🎯 Target cycles:', cyclesToUse);

  // For each cycle, collect success rates from all providers
  const cycleAggregates: Record<string, {
    totalSuccess: number;
    totalFailure: number;
    totalPromptCount: number;
    providerCount: number;
    providers: string[];
  }> = {};

  // Initialize cycle aggregates
  cyclesToUse.forEach(cycleId => {
    cycleAggregates[cycleId] = {
      totalSuccess: 0,
      totalFailure: 0,
      totalPromptCount: 0,
      providerCount: 0,
      providers: []
    };
  });

  // Process each provider in the category
  Object.entries(categoryData).forEach(([providerKey, providerData]) => {
    console.log(`  Processing provider: ${providerKey}`);
    
    if (!providerData.recentEvalCycles || providerData.recentEvalCycles.length === 0) {
      console.log(`    ⚠️ No cycles found for provider ${providerKey}`);
      return;
    }

    // Find cycles that match our target cycles
    providerData.recentEvalCycles.forEach(cycle => {
      const cycleId = getCycleId(cycle);
      
      if (cyclesToUse.includes(cycleId)) {
        console.log(`    ✅ Found cycle ${cycleId} in provider ${providerKey}:`, {
          success: cycle.success,
          failure: cycle.failure,
          promptCount: cycle.promptCount
        });
        
        const aggregate = cycleAggregates[cycleId];
        aggregate.totalSuccess += cycle.success || 0;
        aggregate.totalFailure += cycle.failure || 0;
        aggregate.totalPromptCount += cycle.promptCount || 0;
        aggregate.providerCount += 1;
        aggregate.providers.push(providerKey);
      }
    });
  });

  // Convert aggregates to cycles
  const aggregatedCycles = Object.entries(cycleAggregates)
    .filter(([cycleId, aggregate]) => aggregate.providerCount > 0)
    .map(([cycleId, aggregate]) => {
      const avgSuccess = aggregate.providerCount > 0 ? aggregate.totalSuccess / aggregate.providerCount : 0;
      const avgFailure = aggregate.providerCount > 0 ? aggregate.totalFailure / aggregate.providerCount : 0;
      
      console.log(`  📊 Cycle ${cycleId} aggregated from ${aggregate.providerCount} providers:`, {
        avgSuccess: avgSuccess.toFixed(2),
        avgFailure: avgFailure.toFixed(2),
        providers: aggregate.providers
      });

      return {
        cycleId,
        success: avgSuccess,
        failure: avgFailure,
        promptCount: aggregate.totalPromptCount,
        timestamp: extractTimestampFromCycleId(cycleId),
        date: extractDateFromCycleId(cycleId)
      };
    })
    .sort((a, b) => {
      const aNum = parseInt(a.cycleId) || 0;
      const bNum = parseInt(b.cycleId) || 0;
      return aNum - bNum;
    });

  // Apply date range filter if provided
  let finalCycles = aggregatedCycles;
  if (dateRange) {
    console.log('📅 Applying date range filter to aggregated cycles');
    const beforeDateFilter = finalCycles.length;
    finalCycles = filterCyclesByDateRange(finalCycles, dateRange);
    console.log(`📅 Date filtering: ${beforeDateFilter} → ${finalCycles.length} cycles`);
  }

  if (finalCycles.length === 0) {
    console.warn('❌ No aggregated cycles found for category');
    return null;
  }

  const avgSuccess = finalCycles.length > 0 
    ? finalCycles.reduce((sum, c) => sum + c.success, 0) / finalCycles.length 
    : 0;

  console.log('✅ Category aggregation completed:', {
    category: item.category,
    cycleCount: finalCycles.length,
    avgSuccess: avgSuccess.toFixed(2)
  });

  return {
    itemId: item.id,
    evalType: item.evalType,
    category: item.category,
    evalName: undefined,
    cycles: finalCycles,
    metadata: {
      name: `${item.category} (Category Average)`,
      totalCycles: finalCycles.length,
      avgSuccess,
      trend: calculateTrend(finalCycles)
    }
  };
}

// Aggregate eval type data for specific cycles
function aggregateTypeForCycles(
  typeData: EvalData,
  requestedCycles: string[],
  item: ComparisonItem,
  selectedCycles?: string[],
  dateRange?: { start: string; end: string } | null
): ComparisonData | null {
  console.log(`\n🔄 Aggregating eval type for cycles`);
  console.log('📋 Categories in type:', Object.keys(typeData));
  
  // Determine which cycles to use
  const cyclesToUse = selectedCycles && selectedCycles.length > 0 ? selectedCycles : requestedCycles;
  console.log('🎯 Target cycles:', cyclesToUse);

  // For each cycle, collect success rates from all providers across all categories
  const cycleAggregates: Record<string, {
    totalSuccess: number;
    totalFailure: number;
    totalPromptCount: number;
    providerCount: number;
    providers: string[];
  }> = {};

  // Initialize cycle aggregates
  cyclesToUse.forEach(cycleId => {
    cycleAggregates[cycleId] = {
      totalSuccess: 0,
      totalFailure: 0,
      totalPromptCount: 0,
      providerCount: 0,
      providers: []
    };
  });

  // Process each category in the eval type
  Object.entries(typeData).forEach(([categoryKey, categoryData]) => {
    console.log(`  Processing category: ${categoryKey}`);
    
    // Process each provider in the category
    Object.entries(categoryData).forEach(([providerKey, providerData]) => {
      console.log(`    Processing provider: ${providerKey}`);
      
      if (!providerData.recentEvalCycles || providerData.recentEvalCycles.length === 0) {
        console.log(`      ⚠️ No cycles found for provider ${providerKey}`);
        return;
      }

      // Find cycles that match our target cycles
      providerData.recentEvalCycles.forEach(cycle => {
        const cycleId = getCycleId(cycle);
        
        if (cyclesToUse.includes(cycleId)) {
          console.log(`      ✅ Found cycle ${cycleId} in provider ${providerKey}:`, {
            success: cycle.success,
            failure: cycle.failure,
            promptCount: cycle.promptCount
          });
          
          const aggregate = cycleAggregates[cycleId];
          aggregate.totalSuccess += cycle.success || 0;
          aggregate.totalFailure += cycle.failure || 0;
          aggregate.totalPromptCount += cycle.promptCount || 0;
          aggregate.providerCount += 1;
          aggregate.providers.push(`${categoryKey}/${providerKey}`);
        }
      });
    });
  });

  // Convert aggregates to cycles
  const aggregatedCycles = Object.entries(cycleAggregates)
    .filter(([cycleId, aggregate]) => aggregate.providerCount > 0)
    .map(([cycleId, aggregate]) => {
      const avgSuccess = aggregate.providerCount > 0 ? aggregate.totalSuccess / aggregate.providerCount : 0;
      const avgFailure = aggregate.providerCount > 0 ? aggregate.totalFailure / aggregate.providerCount : 0;
      
      console.log(`  📊 Cycle ${cycleId} aggregated from ${aggregate.providerCount} providers:`, {
        avgSuccess: avgSuccess.toFixed(2),
        avgFailure: avgFailure.toFixed(2),
        providerCount: aggregate.providerCount
      });

      return {
        cycleId,
        success: avgSuccess,
        failure: avgFailure,
        promptCount: aggregate.totalPromptCount,
        timestamp: extractTimestampFromCycleId(cycleId),
        date: extractDateFromCycleId(cycleId)
      };
    })
    .sort((a, b) => {
      const aNum = parseInt(a.cycleId) || 0;
      const bNum = parseInt(b.cycleId) || 0;
      return aNum - bNum;
    });

  // Apply date range filter if provided
  let finalCycles = aggregatedCycles;
  if (dateRange) {
    console.log('📅 Applying date range filter to aggregated cycles');
    const beforeDateFilter = finalCycles.length;
    finalCycles = filterCyclesByDateRange(finalCycles, dateRange);
    console.log(`📅 Date filtering: ${beforeDateFilter} → ${finalCycles.length} cycles`);
  }

  if (finalCycles.length === 0) {
    console.warn('❌ No aggregated cycles found for eval type');
    return null;
  }

  const avgSuccess = finalCycles.length > 0 
    ? finalCycles.reduce((sum, c) => sum + c.success, 0) / finalCycles.length 
    : 0;

  console.log('✅ Eval type aggregation completed:', {
    evalType: item.evalType,
    cycleCount: finalCycles.length,
    avgSuccess: avgSuccess.toFixed(2)
  });

  return {
    itemId: item.id,
    evalType: item.evalType,
    category: undefined,
    evalName: undefined,
    cycles: finalCycles,
    metadata: {
      name: `${item.evalType} (Type Average)`,
      totalCycles: finalCycles.length,
      avgSuccess,
      trend: calculateTrend(finalCycles)
    }
  };
}

// Main comparison data fetch function
export async function fetchComparisonData(
  items: ComparisonItem[],
  dateRange?: { start: string; end: string } | null,
  selectedCycles?: string[],
  useCache: boolean = true
): Promise<ComparisonData[]> {
  try {
    console.log('🔍 DEBUG: Starting fetchComparisonData');
    console.log('📋 Items to fetch:', items);
    console.log('📅 Date range filter:', dateRange);
    console.log('🔄 Selected cycles filter:', selectedCycles);
    
    const allEvals = await fetchAllEvals(useCache);
    console.log('📦 All evals loaded:', Object.keys(allEvals));
    
    const comparisonResults: ComparisonData[] = [];

    for (const item of items) {
      console.log(`\n🎯 Processing item: ${item.label}`);
      console.log('🔍 Item details:', {
        evalType: item.evalType,
        category: item.category,
        evalName: item.evalName,
        requestedCycles: item.cycles
      });

      const { evalType, category, evalName, cycles: requestedCycles } = item;
      
      // Check if evalType exists
      const typeData = allEvals[evalType];
      if (!typeData) {
        console.warn(`❌ Eval type '${evalType}' not found in data`);
        continue;
      }

      let comparisonData: ComparisonData | null = null;

      if (evalName && category) {
        // SPECIFIC PROVIDER IN CATEGORY
        console.log(`📁 Processing specific provider: ${evalType}/${category}/${evalName}`);
        
        const categoryData = typeData[category];
        if (!categoryData) {
          console.warn(`❌ Category '${category}' not found in eval type '${evalType}'`);
          continue;
        }
        
        const providerData = categoryData[evalName];
        if (!providerData) {
          console.warn(`❌ Provider '${evalName}' not found in category '${evalType}/${category}'`);
          continue;
        }
        
        console.log('✅ Found provider data:', {
          name: providerData.name,
          cycleCount: providerData.recentEvalCycles?.length || 0
        });
        
        comparisonData = extractProviderCycles(
          providerData,
          requestedCycles,
          item,
          selectedCycles,
          dateRange
        );
        
      } else if (category) {
        // CATEGORY AGGREGATION
        console.log(`📁 Processing category aggregation: ${evalType}/${category}`);
        
        const categoryData = typeData[category];
        if (!categoryData) {
          console.warn(`❌ Category '${category}' not found in eval type '${evalType}'`);
          continue;
        }
        
        console.log('✅ Found category data with providers:', Object.keys(categoryData));
        
        comparisonData = aggregateCategoryForCycles(
          categoryData,
          requestedCycles,
          item,
          selectedCycles,
          dateRange
        );
        
      } else {
        // EVAL TYPE AGGREGATION
        console.log(`📁 Processing eval type aggregation: ${evalType}`);
        
        comparisonData = aggregateTypeForCycles(
          typeData,
          requestedCycles,
          item,
          selectedCycles,
          dateRange
        );
      }

      if (comparisonData) {
        console.log('✅ Successfully processed item:', {
          name: comparisonData.metadata.name,
          cycleCount: comparisonData.cycles.length,
          avgSuccess: comparisonData.metadata.avgSuccess.toFixed(2)
        });
        comparisonResults.push(comparisonData);
      } else {
        console.warn('❌ No comparison data generated for item:', item.label);
      }
    }

    console.log('✅ Final comparison results:', comparisonResults.length, 'items');
    return comparisonResults;
    
  } catch (error) {
    console.error('❌ Error in fetchComparisonData:', error);
    throw error;
  }
}

// Get available cycles with date information
export async function getAvailableCyclesWithDates(useCache: boolean = true): Promise<Array<{
  cycleId: string;
  date: Date | null;
  dateString: string;
}>> {
  try {
    const allEvals = await fetchAllEvals(useCache);
    const cycleMap = new Map<string, { date: Date | null; dateString: string }>();

    Object.values(allEvals).forEach(evalType => {
      Object.values(evalType).forEach(category => {
        Object.values(category).forEach(evalItem => {
          if (evalItem.recentEvalCycles) {
            evalItem.recentEvalCycles.forEach(cycle => {
              const cycleId = getCycleId(cycle);
              if (!cycleMap.has(cycleId)) {
                const date = extractDateFromCycleId(cycleId);
                const dateString = date ? date.toISOString().split('T')[0] : 'Unknown';
                cycleMap.set(cycleId, { date, dateString });
              }
            });
          }
        });
      });
    });

    return Array.from(cycleMap.entries())
      .map(([cycleId, { date, dateString }]) => ({ cycleId, date, dateString }))
      .sort((a, b) => {
        // Sort by date if available, otherwise by cycle ID
        if (a.date && b.date) {
          return b.date.getTime() - a.date.getTime(); // Newest first
        }
        if (a.date && !b.date) return -1;
        if (!a.date && b.date) return 1;
        
        const aNum = parseInt(a.cycleId) || 0;
        const bNum = parseInt(b.cycleId) || 0;
        return bNum - aNum; // Descending order
      });
  } catch (error) {
    console.error('Error getting available cycles with dates:', error);
    return [];
  }
}

// Get all available cycles across all evaluations
export async function getAvailableCyclesForComparison(useCache: boolean = true): Promise<string[]> {
  try {
    const allEvals = await fetchAllEvals(useCache);
    const cycleSet = new Set<string>();

    Object.values(allEvals).forEach(evalType => {
      Object.values(evalType).forEach(category => {
        Object.values(category).forEach(evalItem => {
          if (evalItem.recentEvalCycles) {
            evalItem.recentEvalCycles.forEach(cycle => {
              cycleSet.add(getCycleId(cycle));
            });
          }
        });
      });
    });

    return Array.from(cycleSet).sort((a, b) => {
      const aNum = parseInt(a) || 0;
      const bNum = parseInt(b) || 0;
      return bNum - aNum; // Descending order (newest first)
    });
  } catch (error) {
    console.error('Error getting available cycles:', error);
    return [];
  }
}

// ===== ORIGINAL FUNCTIONS (UNCHANGED) =====

export async function fetchAllEvals(useCache: boolean = true): Promise<FirestoreEvalStructure> {
  const cachePath = CACHE_PATHS.ALL_EVALS;

  try {
    if (useCache) {
      const cachedData = await getCache(cachePath);
      if (cachedData) {
        console.log('✅ Cache hit! Using cached data for all evals');
        return cachedData;
      }
      console.log('❌ Cache miss, fetching from Firestore');
    }

    console.log('⚡ Fetching all evals from Firestore');
    const snapshot = await getDocs(collection(db, 'Evals'));
    const data: FirestoreEvalStructure = {};

    snapshot.forEach(doc => {
      data[doc.id] = doc.data() as EvalData;
    });

    if (useCache) {
      await invalidateCache(cachePath);  // Critical explicit invalidation
      await setCache(cachePath, data);
      console.log('💾 Cache explicitly refreshed after fetching from Firestore');
    }

    console.log('✅ Fetch completed:', {
      evalTypes: Object.keys(data),
      totalTypes: Object.keys(data).length,
      cached: useCache,
      timestamp: new Date().toLocaleTimeString()
    });

    return data;
  } catch (error) {
    console.error('❌ Error fetching evals from Firestore:', error);
    throw error;
  }
}

export function subscribeToAllEvals(
  callback: (data: FirestoreEvalStructure) => void,
  onError?: (error: Error) => void,
  useCache: boolean = true
): () => void {
  const cachePath = CACHE_PATHS.ALL_EVALS;
  const evalsCollection = collection(db, 'Evals');

  // First, load data quickly from cache
  if (useCache) {
    getCache(cachePath).then(cachedData => {
      if (cachedData) {
        console.log('✅ Initial cache hit for all evals');
        callback(cachedData);
      }
    }).catch(console.warn);
  }

  // Listen to Firestore for real-time updates
  const unsubscribe = onSnapshot(evalsCollection, async (snapshot) => {
    const freshData: FirestoreEvalStructure = {};
    snapshot.forEach((doc) => {
      freshData[doc.id] = doc.data() as EvalData;
    });

    // Immediately update cache with fresh data
    await setCache(cachePath, freshData);
    console.log('🔥 Cache updated with fresh Firestore data in real-time');

    // Send fresh data directly to UI
    callback(freshData);
  }, (error) => {
    console.error('❌ Firestore listener error:', error);
    if (onError) onError(error);
  });

  // Return cleanup function
  return () => {
    unsubscribe();
    console.log('🧹 Real-time listener unsubscribed');
  };
}

// Enhanced real-time listener for specific eval type - FIXED VERSION
export function subscribeToEvalType(
  evalType: string,
  callback: (data: EvalData | null) => void,
  onError?: (error: Error) => void,
  useCache: boolean = true
): () => void {
  const listenerId = `eval-type-${evalType}`;
  const cachePath = CACHE_PATHS.EVAL_TYPE(evalType);
  const evalTypeDoc = doc(db, 'Evals', evalType);

  if (activeListeners.has(listenerId)) {
    activeListeners.get(listenerId)!();
    activeListeners.delete(listenerId);
  }

  if (useCache) {
    getCache(cachePath).then(cachedData => {
      if (cachedData) {
        console.log(`✅ Initial cache hit for ${evalType}`);
        callback(cachedData);
      }
    }).catch(console.warn);
  }

  const unsubscribe = onSnapshot(evalTypeDoc, async (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.data() as EvalData;

      // CRITICAL FIX: Explicitly invalidate and refresh cache
      await invalidateCache(cachePath);
      await setCache(cachePath, data);
      console.log(`🔥 Cache forcefully updated for ${evalType}`);

      callback(data);
    } else {
      await invalidateCache(cachePath);
      callback(null);
    }
  }, (error) => {
    console.error(`❌ Firestore listener error for ${evalType}:`, error);
    if (onError) onError(error);
  });

  activeListeners.set(listenerId, unsubscribe);

  return () => {
    unsubscribe();
    activeListeners.delete(listenerId);
    console.log(`🧹 Listener for ${evalType} cleaned up`);
  };
}

// Enhanced category subscription - FIXED VERSION
export function subscribeToCategory(
  evalType: string,
  category: string,
  callback: (data: Record<string, BaseEval>) => void,
  onError?: (error: Error) => void,
  useCache: boolean = true
): () => void {
  const listenerId = `category-${evalType}-${category}`;
  const cachePath = CACHE_PATHS.CATEGORY(evalType, category);
  const evalTypeDoc = doc(db, 'Evals', evalType);

  if (activeListeners.has(listenerId)) {
    activeListeners.get(listenerId)!();
    activeListeners.delete(listenerId);
  }

  if (useCache) {
    getCache(cachePath).then(cachedData => {
      if (cachedData) {
        console.log(`✅ Initial cache hit for ${evalType}/${category}`);
        callback(cachedData);
      }
    }).catch(console.warn);
  }

  const unsubscribe = onSnapshot(evalTypeDoc, async (snapshot) => {
    if (snapshot.exists()) {
      const evalData = snapshot.data() as EvalData;
      const categoryData = evalData[category] || {};

      // CRITICAL FIX: Explicit cache invalidation and update
      await invalidateCache(cachePath);
      await setCache(cachePath, categoryData);
      console.log(`🔥 Cache forcefully updated for ${evalType}/${category}`);

      callback(categoryData);
    } else {
      await invalidateCache(cachePath);
      callback({});
    }
  }, (error) => {
    console.error(`❌ Firestore listener error for ${evalType}/${category}:`, error);
    if (onError) onError(error);
  });

  activeListeners.set(listenerId, unsubscribe);

  return () => {
    unsubscribe();
    activeListeners.delete(listenerId);
    console.log(`🧹 Listener for ${evalType}/${category} cleaned up`);
  };
}

// Enhanced one-time fetch with your cache manager
export async function fetchEvalsByType(evalType: string, useCache: boolean = true): Promise<EvalData | null> {
  const cachePath = CACHE_PATHS.EVAL_TYPE(evalType);
  
  try {
    // Try cache first using your cache manager
    if (useCache) {
      const cachedData = await getCache(cachePath);
      if (cachedData) {
        console.log(`✅ Cache hit for eval type: ${evalType}`);
        return cachedData;
      }
    }
    
    // Fetch from Firestore
    const evalTypeDoc = doc(db, 'Evals', evalType);
    const snapshot = await getDoc(evalTypeDoc);
    
    if (!snapshot.exists()) {
      console.warn(`No data found for eval type: ${evalType}`);
      return null;
    }
    
    const data = snapshot.data() as EvalData;
    
    // Cache the result using your cache manager
    if (useCache) {
      await setCache(cachePath, data);
    }
    
    return data;
  } catch (error) {
    console.error(`Error fetching ${evalType}:`, error);
    return null;
  }
}

// Enhanced specific eval fetch with your cache manager
export async function getSpecificEval(
  evalType: string, 
  category: string, 
  evalKey: string,
  useCache: boolean = true
): Promise<BaseEval | null> {
  const cachePath = CACHE_PATHS.SPECIFIC_EVAL(evalType, category, evalKey);
  
  try {
    // Try cache first using your cache manager
    if (useCache) {
      const cachedData = await getCache(cachePath);
      if (cachedData) {
        console.log(`✅ Cache hit for eval: ${evalType}/${category}/${evalKey}`);
        return cachedData;
      }
    }
    
    const evalTypeDoc = doc(db, 'Evals', evalType);
    const snapshot = await getDoc(evalTypeDoc);
    
    if (!snapshot.exists()) {
      console.warn(`No data found for eval type: ${evalType}`);
      return null;
    }
    
    const evalData = snapshot.data() as EvalData;
    const specificEval = evalData[category]?.[evalKey];
    
    if (!specificEval) {
      console.warn(`No data found for eval: ${evalType}/${category}/${evalKey}`);
      return null;
    }
    
    // Cache the result using your cache manager
    if (useCache) {
      await setCache(cachePath, specificEval);
    }
    
    return specificEval;
  } catch (error) {
    console.error(`Error getting evaluation ${evalKey}:`, error);
    return null;
  }
}

// Enhanced overall stats with caching - Updated for string cycle IDs
export function subscribeToOverallStats(
  callback: (stats: { avgSuccess: number; totalPrompts: number; totalEvals: number }) => void,
  onError?: (error: Error) => void,
  useCache: boolean = true
): () => void {
  return subscribeToAllEvals(
    (allEvals) => {
      let totalSuccess = 0;
      let totalPrompts = 0;
      let totalEvals = 0;
      
      // Process all eval types dynamically
      Object.values(allEvals).forEach(evalType => {
        if (evalType && typeof evalType === 'object') {
          Object.values(evalType).forEach(category => {
            if (category && typeof category === 'object') {
              Object.values(category).forEach(evalItem => {
                if (evalItem && evalItem.recentEvalCycles && evalItem.recentEvalCycles.length > 0) {
                  // Sort cycles by ID to get the latest one
                  const sortedCycles = [...evalItem.recentEvalCycles].sort((a, b) => {
                    const aId = parseInt(getCycleId(a)) || 0;
                    const bId = parseInt(getCycleId(b)) || 0;
                    return bId - aId; // Descending order
                  });
                  
                  const latest = sortedCycles[0];
                  totalSuccess += latest.success || 0;
                  totalPrompts += latest.promptCount || 0;
                  totalEvals++;
                }
              });
            }
          });
        }
      });
      
      const stats = {
        avgSuccess: totalEvals > 0 ? totalSuccess / totalEvals : 0,
        totalPrompts,
        totalEvals
      };
      
      console.log('📊 Calculated overall stats:', stats);
      callback(stats);
    },
    onError,
    useCache
  );
}

// Utility functions
export function hasFeatures(evalData: BaseEval): boolean {
  return 'features' in evalData && evalData.features !== undefined;
}

export function getEvalProperty(evalData: BaseEval, property: string): any {
  return evalData[property];
}

export function isEvalType(evalData: BaseEval, type: string): boolean {
  return evalData.id?.toLowerCase().includes(type.toLowerCase()) || false;
}

export async function getEvalCategories(evalType: string, useCache: boolean = true): Promise<string[]> {
  try {
    const evalData = await fetchEvalsByType(evalType, useCache);
    return evalData ? Object.keys(evalData) : [];
  } catch (error) {
    console.error(`Error getting categories for ${evalType}:`, error);
    return [];
  }
}

export async function getEvalsInCategory(
  evalType: string, 
  category: string,
  useCache: boolean = true
): Promise<Record<string, BaseEval>> {
  const cachePath = CACHE_PATHS.CATEGORY(evalType, category);
  
  try {
    if (useCache) {
      const cachedData = await getCache(cachePath);
      if (cachedData) {
        return cachedData;
      }
    }
    
    const evalTypeDoc = doc(db, 'Evals', evalType);
    const snapshot = await getDoc(evalTypeDoc);
    
    if (!snapshot.exists()) {
      console.warn(`No data found for eval type: ${evalType}`);
      return {};
    }
    
    const evalData = snapshot.data() as EvalData;
    const categoryData = evalData[category] || {};
    
    if (useCache) {
      await setCache(cachePath, categoryData);
    }
    
    return categoryData;
  } catch (error) {
    console.error(`Error getting evals in category ${category}:`, error);
    return {};
  }
}

export async function getAvailableEvalTypes(useCache: boolean = true): Promise<string[]> {
  try {
    const allEvals = await fetchAllEvals(useCache);
    const evalTypes = Object.keys(allEvals);
    console.log('📋 Available eval types:', evalTypes);
    return evalTypes;
  } catch (error) {
    console.error('Error getting available eval types:', error);
    return [];
  }
}

export function subscribeToAvailableEvalTypes(
  callback: (evalTypes: string[]) => void,
  onError?: (error: Error) => void,
  useCache: boolean = true
): () => void {
  return subscribeToAllEvals(
    (allEvals) => {
      const evalTypes = Object.keys(allEvals);
      console.log('📋 Real-time eval types update:', evalTypes);
      callback(evalTypes);
    },
    onError,
    useCache
  );
}

// Helper function to get the latest cycle from an eval
export function getLatestCycle(evalData: BaseEval): EvalCycle | null {
  if (!evalData.recentEvalCycles || evalData.recentEvalCycles.length === 0) {
    return null;
  }
  
  // Sort cycles by ID (string comparison with numeric sorting)
  const sortedCycles = [...evalData.recentEvalCycles].sort((a, b) => {
    const aId = parseInt(getCycleId(a)) || 0;
    const bId = parseInt(getCycleId(b)) || 0;
    return bId - aId; // Descending order (latest first)
  });
  
  return sortedCycles[0];
}

// Helper function to get available cycles for an eval
export function getAvailableCycles(evalData: BaseEval): string[] {
  if (!evalData.recentEvalCycles || evalData.recentEvalCycles.length === 0) {
    return [];
  }
  
  return evalData.recentEvalCycles
    .map(cycle => getCycleId(cycle))
    .sort((a, b) => {
      const aNum = parseInt(a) || 0;
      const bNum = parseInt(b) || 0;
      return bNum - aNum; // Descending order (newest first)
    });
}

// Helper function to get a specific cycle from an eval
export function getCycleData(evalData: BaseEval, cycleId: string): EvalCycle | null {
  if (!evalData.recentEvalCycles || evalData.recentEvalCycles.length === 0) {
    return null;
  }
  
  return evalData.recentEvalCycles.find(cycle => getCycleId(cycle) === cycleId) || null;
}

// Helper function to get feature data for a specific cycle
export function getFeatureCycleData(feature: Feature, cycleId: string): FeatureEvalData | null {
  if (!feature.evalData || feature.evalData.length === 0) {
    return null;
  }
  
  return feature.evalData.find(data => data.cycleId === cycleId) || null;
}

// Cache management utilities using your cache manager
export async function invalidateAllEvalCache(): Promise<void> {
  console.log('🧹 Invalidating all eval cache');
  await clearAllCache();
}

export async function invalidateEvalTypeCache(evalType: string): Promise<void> {
  console.log(`🧹 Invalidating cache for eval type: ${evalType}`);
  await invalidateCache(CACHE_PATHS.EVAL_TYPE(evalType));
}

export async function invalidateCategoryCache(evalType: string, category: string): Promise<void> {
  console.log(`🧹 Invalidating cache for category: ${evalType}/${category}`);
  await invalidateCache(CACHE_PATHS.CATEGORY(evalType, category));
}

// Enhanced cleanup with cache cleanup
export function cleanupAllListeners(): void {
  console.log('🧹 Cleaning up all Firestore listeners and cache');
  activeListeners.forEach((unsubscribe, listenerId) => {
    console.log(`🧹 Cleaning up listener: ${listenerId}`);
    unsubscribe();
  });
  activeListeners.clear();
}