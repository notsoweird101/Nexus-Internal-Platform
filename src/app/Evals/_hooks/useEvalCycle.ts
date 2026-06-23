'use client';

import { useState, useEffect } from 'react';
import { EvalCycle } from '../_data';

// Helper function to get cycle ID consistently
function getCycleId(cycle: EvalCycle): string {
  const id = cycle.cycleId ?? cycle.id;
  return typeof id === 'string' ? id : String(id);
}

export function useEvalCycle(cycles: EvalCycle[], initialCycleId?: string) {
  const [selectedCycleId, setSelectedCycleId] = useState<string>(() => {
    if (initialCycleId) return initialCycleId;
    if (cycles.length > 0) return getCycleId(cycles[0]);
    return ''; // No fallback - empty string if no cycles available
  });

  // Sort cycles by numeric value (newest first)
  const sortedCycles = [...cycles].sort((a, b) => {
    const aNum = parseInt(getCycleId(a)) || 0;
    const bNum = parseInt(getCycleId(b)) || 0;
    return bNum - aNum; // Descending order
  });

  const selectedCycle = sortedCycles.find(cycle => getCycleId(cycle) === selectedCycleId) || null;
  
  const selectCycle = (cycleId: string) => {
    setSelectedCycleId(cycleId);
  };

  const selectNextCycle = () => {
    const currentIndex = sortedCycles.findIndex(cycle => getCycleId(cycle) === selectedCycleId);
    const nextIndex = currentIndex > 0 ? currentIndex - 1 : sortedCycles.length - 1;
    if (sortedCycles[nextIndex]) {
      setSelectedCycleId(getCycleId(sortedCycles[nextIndex]));
    }
  };

  const selectPreviousCycle = () => {
    const currentIndex = sortedCycles.findIndex(cycle => getCycleId(cycle) === selectedCycleId);
    const prevIndex = currentIndex < sortedCycles.length - 1 ? currentIndex + 1 : 0;
    if (sortedCycles[prevIndex]) {
      setSelectedCycleId(getCycleId(sortedCycles[prevIndex]));
    }
  };

  const currentIndex = sortedCycles.findIndex(cycle => getCycleId(cycle) === selectedCycleId);
  const hasNextCycle = currentIndex > 0;
  const hasPreviousCycle = currentIndex < sortedCycles.length - 1;

  // Update selected cycle if it doesn't exist in current cycles
  useEffect(() => {
    if (sortedCycles.length > 0) {
      const cycleExists = sortedCycles.some(cycle => getCycleId(cycle) === selectedCycleId);
      if (!cycleExists || selectedCycleId === '') {
        // Select the most recent cycle if current selection doesn't exist or is empty
        setSelectedCycleId(getCycleId(sortedCycles[0]));
      }
    } else {
      // No cycles available, clear selection
      setSelectedCycleId('');
    }
  }, [cycles, selectedCycleId, sortedCycles]);

  return {
    selectedCycle,
    selectedCycleId,
    selectCycle,
    selectNextCycle,
    selectPreviousCycle,
    hasNextCycle,
    hasPreviousCycle,
    availableCycles: sortedCycles,
    // Additional helper methods
    getCycleById: (cycleId: string) => sortedCycles.find(cycle => getCycleId(cycle) === cycleId),
    getLatestCycle: () => sortedCycles[0],
    getOldestCycle: () => sortedCycles[sortedCycles.length - 1],
    cycleCount: sortedCycles.length,
    // Compatibility methods for numeric operations
    getNumericCycleId: (cycle?: EvalCycle) => {
      const targetCycle = cycle || selectedCycle;
      return targetCycle ? parseInt(getCycleId(targetCycle)) || 0 : 0;
    }
  };
}