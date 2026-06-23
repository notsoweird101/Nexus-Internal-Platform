// app/analytics/_components/ComparisonFilters.tsx

"use client";

import React from "react";
import { Calendar, X } from "lucide-react";

interface ComparisonFiltersProps {
  dateRange: { start: string; end: string } | null;
  onDateRangeChange: (range: { start: string; end: string } | null) => void;
  selectedCycles: string[];
  onSelectedCyclesChange: (cycles: string[]) => void;
}

export default function ComparisonFilters({ 
  dateRange, 
  onDateRangeChange,
  selectedCycles,
  onSelectedCyclesChange
}: ComparisonFiltersProps) {
  const handleDateRangeChange = (start: string, end: string) => {
    if (start && end) {
      onDateRangeChange({ start, end });
    }
  };

  return (
    <div className="space-y-4 p-4 bg-zinc-800/50 rounded-lg border border-zinc-700">
      {/* Date Range Filter */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-zinc-400" />
          <span className="text-sm text-zinc-300">Date Range:</span>
        </div>
        
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateRange?.start || ''}
            onChange={(e) => {
              const newStart = e.target.value;
              if (newStart && dateRange?.end) {
                handleDateRangeChange(newStart, dateRange.end);
              } else if (newStart) {
                handleDateRangeChange(newStart, new Date().toISOString().split('T')[0]);
              }
            }}
            className="px-3 py-1 bg-zinc-700 border border-zinc-600 rounded text-white text-sm focus:outline-none focus:border-blue-500"
          />
          <span className="text-zinc-400">to</span>
          <input
            type="date"
            value={dateRange?.end || ''}
            onChange={(e) => {
              const newEnd = e.target.value;
              if (newEnd && dateRange?.start) {
                handleDateRangeChange(dateRange.start, newEnd);
              }
            }}
            className="px-3 py-1 bg-zinc-700 border border-zinc-600 rounded text-white text-sm focus:outline-none focus:border-blue-500"
          />
        </div>

        {dateRange && (
          <button
            onClick={() => {
              onDateRangeChange(null);
              onSelectedCyclesChange([]);
            }}
            className="px-2 py-1 text-xs text-red-400 hover:text-red-300 transition-colors flex items-center gap-1"
          >
            <X className="w-3 h-3" />
            Clear Date Range
          </button>
        )}
      </div>

      {/* Filter Summary */}
      {(dateRange || selectedCycles.length > 0) && (
        <div className="pt-2 border-t border-zinc-600">
          <div className="text-xs text-zinc-400">
            Active Filters: 
            {dateRange && (
              <span className="text-blue-400 ml-1">
                Date Range ({dateRange.start} to {dateRange.end})
              </span>
            )}
            {dateRange && selectedCycles.length > 0 && <span className="text-zinc-500">, </span>}
            {selectedCycles.length > 0 && (
              <span className="text-green-400">
                {selectedCycles.length} Specific Cycle{selectedCycles.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}