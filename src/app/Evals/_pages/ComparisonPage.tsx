// app/analytics/_pages/ComparisonPage.tsx

"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, BarChart3, TrendingUp, Calendar, Table, Download, RefreshCw, Filter } from "lucide-react";
import ComparisonSelector from "../_components/ComparisonSelector";
import ComparisonFilters from "../_components/ComparisonFilters";
import ComparisonChart from "../_charts/ComparisonChart";
import MultiCycleChart from "../_charts/MultiCycleChart";
import ComparisonTable from "../_tables/ComparisonTable";
import { useComparison } from "../_hooks/useComparison";

interface ComparisonItem {
  id: string;
  evalType: string;
  category?: string;
  evalName?: string;
  cycles: string[];
  label: string;
  displayPath: string;
}

export default function ComparisonPage() {
  const [selectedItems, setSelectedItems] = useState<ComparisonItem[]>([]);
  const [viewMode, setViewMode] = useState<'chart' | 'trends' | 'table'>('trends'); // Default to trends
  const [dateRange, setDateRange] = useState<{ start: string; end: string } | null>(null);
  const [selectedCycles, setSelectedCycles] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(true);
  
  const {
    comparisonData,
    loading,
    error,
    fetchComparison,
    clearComparison
  } = useComparison();

  // Enhanced fetch comparison data with better filtering
  useEffect(() => {
    if (selectedItems.length > 0) {
      fetchComparison(selectedItems, dateRange, selectedCycles);
    } else {
      clearComparison();
    }
  }, [selectedItems, dateRange, selectedCycles, fetchComparison, clearComparison]);

  const addComparisonItem = (item: Omit<ComparisonItem, 'id'>) => {
    if (selectedItems.length < 8) {
      const newItem = { ...item, id: Date.now().toString() + Math.random().toString(36).substr(2, 5) };
      setSelectedItems(prev => [...prev, newItem]);
    }
  };

  const removeComparisonItem = (id: string) => {
    setSelectedItems(prev => prev.filter(item => item.id !== id));
  };

  const clearAll = () => {
    setSelectedItems([]);
    setDateRange(null);
    setSelectedCycles([]);
  };

  const exportData = () => {
    if (!comparisonData) return;
    
    // Enhanced CSV export with more details
    const csvData = comparisonData.flatMap(item => 
      item.cycles.map(cycle => ({
        'Item': item.metadata.name,
        'Type': item.evalType,
        'Category': item.category || 'N/A',
        'Evaluation': item.evalName || 'N/A',
        'Cycle': cycle.cycleId,
        'Date': cycle.date ? cycle.date.toISOString().split('T')[0] : 'N/A',
        'Success Rate': cycle.success.toFixed(2),
        'Failure Rate': cycle.failure.toFixed(2),
        'Prompt Count': cycle.promptCount
      }))
    );
    
    const csvContent = [
      Object.keys(csvData[0]).join(','),
      ...csvData.map(row => Object.values(row).map(val => 
        typeof val === 'string' && val.includes(',') ? `"${val}"` : val
      ).join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evaluation-comparison-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Enhanced Comparison Setup */}
      <motion.div 
        className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6 shadow-lg"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-semibold text-white mb-2">Setup Comparison</h3>
            <p className="text-zinc-400 text-sm">
              Compare up to 8 evaluations with advanced filtering by date ranges and specific cycles
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                showFilters 
                  ? 'bg-purple-600 text-white shadow-lg' 
                  : 'bg-zinc-700 text-zinc-300 hover:bg-zinc-600'
              }`}
            >
              <Filter className="w-4 h-4" />
              Filters
            </button>
            <button
              onClick={() => setViewMode('chart')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                viewMode === 'chart' 
                  ? 'bg-blue-600 text-white shadow-lg scale-105' 
                  : 'bg-zinc-700 text-zinc-300 hover:bg-zinc-600'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Chart
            </button>
            <button
              onClick={() => setViewMode('trends')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                viewMode === 'trends' 
                  ? 'bg-blue-600 text-white shadow-lg scale-105' 
                  : 'bg-zinc-700 text-zinc-300 hover:bg-zinc-600'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              Trends
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                viewMode === 'table' 
                  ? 'bg-blue-600 text-white shadow-lg scale-105' 
                  : 'bg-zinc-700 text-zinc-300 hover:bg-zinc-600'
              }`}
            >
              <Table className="w-4 h-4" />
              Table
            </button>
          </div>
        </div>

        {/* Enhanced Filters */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
            >
              <ComparisonFilters 
                dateRange={dateRange}
                onDateRangeChange={setDateRange}
                selectedCycles={selectedCycles}
                onSelectedCyclesChange={setSelectedCycles}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Selected Items with Enhanced Display */}
        <div className="mt-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <span className="text-sm text-zinc-300">
                Selected for Comparison ({selectedItems.length}/8)
              </span>
              {comparisonData && (
                <div className="flex gap-2">
                  <button
                    onClick={exportData}
                    className="flex items-center gap-1 px-3 py-1 bg-green-600/20 text-green-400 border border-green-500/30 rounded-lg text-xs hover:bg-green-600/30 transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    Export CSV
                  </button>
                  <span className="text-xs text-zinc-500 px-2 py-1 bg-zinc-700/50 rounded">
                    {comparisonData.reduce((sum, item) => sum + item.cycles.length, 0)} data points
                  </span>
                </div>
              )}
            </div>
            {selectedItems.length > 0 && (
              <button
                onClick={clearAll}
                className="text-xs text-red-400 hover:text-red-300 transition-colors flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Clear All
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-3 mb-4">
            <AnimatePresence>
              {selectedItems.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, scale: 0.8, x: -20 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.8, x: 20 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center gap-2 bg-gradient-to-r from-blue-600/20 to-purple-600/20 border border-blue-500/30 rounded-lg px-4 py-2 group hover:from-blue-600/30 hover:to-purple-600/30 transition-all"
                >
                  <div className="flex flex-col">
                    <span className="text-sm text-blue-200 font-medium">{item.label}</span>
                    <span className="text-xs text-blue-300/70">{item.displayPath}</span>
                    {item.cycles.length > 0 && (
                      <span className="text-xs text-purple-300/70">
                        Cycles: {item.cycles.slice(0, 3).join(', ')}
                        {item.cycles.length > 3 && ` +${item.cycles.length - 3} more`}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => removeComparisonItem(item.id)}
                    className="text-blue-300 hover:text-red-300 transition-colors p-1 rounded hover:bg-red-500/20"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Add New Item */}
          <ComparisonSelector 
            onSelect={addComparisonItem}
            disabled={selectedItems.length >= 8}
          />
        </div>
      </motion.div>

      {/* Comparison Results */}
      <AnimatePresence>
        {selectedItems.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5 }}
            className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl p-6 shadow-lg"
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-semibold text-white">
                  Comparison Results
                </h3>
                {(dateRange || selectedCycles.length > 0) && (
                  <p className="text-sm text-zinc-400 mt-1">
                    {dateRange && (
                      <span>Date range: {dateRange.start} to {dateRange.end}</span>
                    )}
                    {dateRange && selectedCycles.length > 0 && <span> • </span>}
                    {selectedCycles.length > 0 && (
                      <span>{selectedCycles.length} specific cycles selected</span>
                    )}
                  </p>
                )}
              </div>
              {comparisonData && (
                <button
                  onClick={() => fetchComparison(selectedItems, dateRange, selectedCycles)}
                  className="flex items-center gap-2 px-3 py-1 bg-zinc-700 text-zinc-300 rounded-lg text-sm hover:bg-zinc-600 transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  Refresh
                </button>
              )}
            </div>

            {loading && (
              <div className="flex items-center justify-center py-16">
                <div className="flex flex-col items-center gap-4">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                  <p className="text-zinc-400">Loading comparison data...</p>
                  <p className="text-zinc-500 text-sm">
                    Applying filters and processing {selectedItems.length} comparison{selectedItems.length > 1 ? 's' : ''}
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-6 text-center">
                <p className="text-red-400 font-medium mb-2">Error loading comparison data</p>
                <p className="text-red-300 text-sm">{error}</p>
                <button
                  onClick={() => fetchComparison(selectedItems, dateRange, selectedCycles)}
                  className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  Retry
                </button>
              </div>
            )}

            {!loading && !error && comparisonData && comparisonData.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5 }}
              >
                {viewMode === 'chart' && (
                  <ComparisonChart 
                    data={comparisonData} 
                    items={selectedItems}
                  />
                )}
                
                {viewMode === 'trends' && (
                  <MultiCycleChart 
                    data={comparisonData} 
                    items={selectedItems}
                  />
                )}
                
                {viewMode === 'table' && (
                  <ComparisonTable 
                    data={comparisonData} 
                    items={selectedItems}
                  />
                )}
              </motion.div>
            )}

            {!loading && !error && comparisonData && comparisonData.length === 0 && (
              <div className="text-center py-16">
                <Calendar className="w-16 h-16 mx-auto mb-4 text-zinc-600" />
                <p className="text-zinc-400 text-lg mb-2">No data found</p>
                <p className="text-zinc-500 text-sm mb-4">
                  The selected evaluations don't have data for the specified criteria
                </p>
                <div className="space-y-2 text-xs text-zinc-600 max-w-md mx-auto">
                  <p>• Check if the date range includes evaluation cycles</p>
                  <p>• Verify that selected cycles exist for chosen evaluations</p>
                  <p>• Try expanding the date range or removing cycle filters</p>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {selectedItems.length === 0 && (
        <motion.div 
          className="text-center py-16"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
        >
          <Calendar className="w-20 h-20 mx-auto mb-6 text-zinc-600" />
          <h3 className="text-xl font-semibold text-white mb-2">Start Your Comparison</h3>
          <p className="text-zinc-400 mb-6 max-w-md mx-auto">
            Select evaluations from different types, categories, or cycles to compare their performance side by side.
            Use date ranges and cycle filters for precise analysis.
          </p>
          <div className="flex justify-center">
            <ComparisonSelector 
              onSelect={addComparisonItem}
              disabled={false}
            />
          </div>
        </motion.div>
      )}
    </div>
  );
}