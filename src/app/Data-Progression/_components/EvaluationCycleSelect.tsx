// _components/EvaluationCycleSelect.tsx
"use client";

import React, { useState, useMemo } from 'react';
import { useDataProgressionContext } from '../_context/DataProgressionContext';
import { useSearchParams, useRouter } from 'next/navigation';
import { ChevronDown, Calendar, Search } from 'lucide-react';
import * as Select from '@radix-ui/react-select';

export default function EvaluationCycleSelect() {
  const { toolsData } = useDataProgressionContext();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');

  // Get evaluation cycles from tools collection with proper type assertion
  const evaluationCycles = useMemo(() => {
    if (!toolsData || !toolsData.evaluation_cycles) {
      return [];
    }
    // Create a copy of the array before sorting to avoid mutating read-only array
    return [...(toolsData.evaluation_cycles as string[])].sort();
  }, [toolsData]);

  // Filter cycles based on search term
  const filteredCycles = useMemo(() => {
    if (!searchTerm) return evaluationCycles;
    return evaluationCycles.filter(cycle =>
      cycle.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [evaluationCycles, searchTerm]);

  const currentCycle = searchParams.get('cycle_id') || 'all';

  const handleCycleChange = (cycleId: string) => {
    const params = new URLSearchParams(searchParams);

    // If "all" is selected, remove cycle_id param
    if (cycleId === 'all') {
      params.delete('cycle_id');
    } else {
      params.set('cycle_id', cycleId);
    }

    const queryString = params.toString();
    router.push(`/Data-Progression${queryString ? `?${queryString}` : ''}`);
  };

  const formatCycleName = (cycle: string) => {
    // Convert cycle ID to a more readable format
    return cycle
      .split('-')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  };

  if (evaluationCycles.length === 0) {
    return null;
  }

  return (
    <div className="relative">
      <Select.Root value={currentCycle} onValueChange={handleCycleChange}>
        <Select.Trigger className="flex items-center space-x-2 px-3 py-2 bg-zinc-800/50 border border-white/10 rounded-lg hover:bg-zinc-700/50 transition-colors text-white/70 hover:text-white min-w-[12rem] h-10">
          <Calendar className="w-4 h-4" />
          <Select.Value placeholder="All Cycles">
            {currentCycle === 'all' ? 'All Cycles (Aggregated)' : formatCycleName(currentCycle)}
          </Select.Value>
          <Select.Icon>
            <ChevronDown className="w-4 h-4" />
          </Select.Icon>
        </Select.Trigger>

        <Select.Portal>
          <Select.Content 
            className="bg-zinc-800 border border-white/10 rounded-lg shadow-xl backdrop-blur-xl overflow-hidden"
            position="popper"
            side="bottom"
            align="start"
            sideOffset={5}
            style={{ zIndex: 9999 }}
          >
            <div className="p-2 border-b border-white/10">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  placeholder="Search cycles..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-zinc-700/50 border border-white/10 rounded text-white placeholder-white/40 focus:outline-none focus:border-blue-400/50 text-sm"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            </div>

            <Select.Viewport className="max-h-60 overflow-y-auto">
              {/* All Cycles option */}
              <Select.Item
                value="all"
                className="relative flex items-center px-3 py-2 text-sm text-white/70 hover:text-white hover:bg-zinc-700/50 cursor-pointer outline-none data-[highlighted]:bg-zinc-700/50 data-[highlighted]:text-white"
              >
                <Select.ItemText>All Cycles (Aggregated)</Select.ItemText>
              </Select.Item>

              {/* Separator */}
              <div className="h-px bg-white/10 my-1" />

              {/* Filtered cycle options */}
              {filteredCycles.map((cycle: string) => (
                <Select.Item
                  key={cycle}
                  value={cycle}
                  className="relative flex items-center px-3 py-2 text-sm text-white/70 hover:text-white hover:bg-zinc-700/50 cursor-pointer outline-none data-[highlighted]:bg-zinc-700/50 data-[highlighted]:text-white"
                >
                  <Select.ItemText>{formatCycleName(cycle)}</Select.ItemText>
                </Select.Item>
              ))}

              {filteredCycles.length === 0 && searchTerm && (
                <div className="px-3 py-2 text-sm text-white/40">
                  No cycles found matching "{searchTerm}"
                </div>
              )}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
