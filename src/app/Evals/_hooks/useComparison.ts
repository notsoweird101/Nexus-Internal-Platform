// app/analytics/_hooks/useComparison.ts

import { useState, useCallback } from 'react';
import { fetchComparisonData } from '../_data';

interface ComparisonItem {
  id: string;
  evalType: string;
  category?: string;
  evalName?: string;
  cycles: string[];
  label: string;
  displayPath: string;
}

interface CycleData {
  cycleId: string;
  success: number;
  failure: number;
  promptCount: number;
  timestamp?: any;
  date?: Date | null;
}

interface ComparisonData {
  itemId: string;
  evalType: string;
  category?: string;
  evalName?: string;
  cycles: CycleData[];
  metadata: {
    name: string;
    totalCycles: number;
    avgSuccess: number;
    trend: 'up' | 'down' | 'stable';
  };
}

export function useComparison() {
  const [comparisonData, setComparisonData] = useState<ComparisonData[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchComparison = useCallback(async (
    items: ComparisonItem[], 
    dateRange?: { start: string; end: string } | null,
    selectedCycles?: string[]
  ) => {
    if (items.length === 0) {
      setComparisonData(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      console.log('🔄 useComparison: Fetching data for', items.length, 'items');
      console.log('📅 Date range:', dateRange);
      console.log('🔄 Selected cycles:', selectedCycles);
      
      // Use your existing fetchComparisonData function from _data/index.ts
      const data = await fetchComparisonData(items, dateRange, selectedCycles, true);
      setComparisonData(data);
      
      console.log('✅ useComparison: Data fetched successfully');
      console.log('📊 Results:', data.map(d => ({
        name: d.metadata.name,
        cycles: d.cycles.length,
        avgSuccess: d.metadata.avgSuccess.toFixed(1)
      })));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      console.error('❌ useComparison: Error fetching data:', errorMessage);
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  const clearComparison = useCallback(() => {
    setComparisonData(null);
    setError(null);
  }, []);

  return {
    comparisonData,
    loading,
    error,
    fetchComparison,
    clearComparison
  };
}