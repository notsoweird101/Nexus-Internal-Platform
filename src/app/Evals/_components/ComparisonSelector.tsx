// app/analytics/_components/ComparisonSelector.tsx

"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, ChevronDown, Search, Folder, FolderOpen, FileBarChart, Calendar } from "lucide-react";
import { useEvalContext } from "../_context/EvalContext";
import { getAvailableCyclesWithDates } from "../_data";

interface ComparisonItem {
  evalType: string;
  category?: string;
  evalName?: string;
  cycles: string[];
  label: string;
  displayPath: string;
}

interface ComparisonSelectorProps {
  onSelect: (item: ComparisonItem) => void;
  disabled?: boolean;
}

export default function ComparisonSelector({ onSelect, disabled }: ComparisonSelectorProps) {
  const { allEvals } = useEvalContext();
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCycles, setSelectedCycles] = useState<string[]>([]);
  const [availableCycles, setAvailableCycles] = useState<Array<{
    cycleId: string;
    date: Date | null;
    dateString: string;
  }>>([]);
  const [expandedTypes, setExpandedTypes] = useState<Record<string, boolean>>({});
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());

  useEffect(() => {
    getAvailableCyclesWithDates(true).then(setAvailableCycles);
  }, []);

  const handleSelectItem = (evalType: string, category?: string, evalName?: string) => {
    if (selectedCycles.length === 0) {
      alert('Please select at least one cycle');
      return;
    }

    const pathParts = [evalType];
    if (category) pathParts.push(category);
    if (evalName) pathParts.push(evalName);
    
    const displayPath = pathParts.join(' > ');
    const label = evalName || category || evalType;

    onSelect({
      evalType,
      category,
      evalName,
      cycles: selectedCycles,
      label: `${label} (${selectedCycles.length} cycle${selectedCycles.length > 1 ? 's' : ''})`,
      displayPath
    });

    // Reset selection
    setSelectedItems(new Set());
  };

  const addSelectedItems = () => {
    if (selectedCycles.length === 0) {
      alert('Please select at least one cycle');
      return;
    }

    if (selectedItems.size === 0) {
      alert('Please select at least one evaluation');
      return;
    }

    selectedItems.forEach(key => {
      // Parse the key correctly - it contains the actual identifiers, not split by dash
      const item = keyToItemMap.get(key);
      if (!item) return;

      const { evalType, category, evalName } = item;
      const pathParts = [evalType];
      if (category) pathParts.push(category);
      if (evalName) pathParts.push(evalName);
      
      const displayPath = pathParts.join(' > ');
      const label = evalName || category || evalType;

      onSelect({
        evalType,
        category,
        evalName,
        cycles: selectedCycles,
        label: `${label} (${selectedCycles.length} cycle${selectedCycles.length > 1 ? 's' : ''})`,
        displayPath
      });
    });

    resetAndClose();
  };

  const resetAndClose = () => {
    setIsOpen(false);
    setSelectedCycles([]);
    setSelectedItems(new Set());
    setSearchTerm("");
    setExpandedTypes({});
    setExpandedCategories({});
  };

  const toggleType = (evalType: string) => {
    setExpandedTypes(prev => ({ ...prev, [evalType]: !prev[evalType] }));
  };

  const toggleCategory = (evalType: string, category: string) => {
    const key = `${evalType}-${category}`;
    setExpandedCategories(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const [keyToItemMap, setKeyToItemMap] = useState<Map<string, {evalType: string, category?: string, evalName?: string}>>(new Map());

  // Build the key-to-item mapping when data changes
  useEffect(() => {
    const newMap = new Map();
    
    if (allEvals) {
      Object.entries(allEvals).forEach(([evalType, evalTypeData]) => {
        // Add eval type key
        newMap.set(evalType, { evalType });
        
        if (evalTypeData && typeof evalTypeData === 'object') {
          Object.entries(evalTypeData).forEach(([category, categoryData]) => {
            // Add category key  
            const categoryKey = `${evalType}|||${category}`;
            newMap.set(categoryKey, { evalType, category });
            
            if (categoryData && typeof categoryData === 'object') {
              Object.entries(categoryData).forEach(([evalName]) => {
                // Add eval name key
                const evalKey = `${evalType}|||${category}|||${evalName}`;
                newMap.set(evalKey, { evalType, category, evalName });
              });
            }
          });
        }
      });
    }
    
    setKeyToItemMap(newMap);
  }, [allEvals]);

  const toggleItemSelection = (evalType: string, category?: string, evalName?: string) => {
    // Create a unique key using ||| separator to avoid conflicts with dashes in names
    let key = evalType;
    if (category) key += `|||${category}`;
    if (evalName) key += `|||${evalName}`;
    
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
      } else {
        newSet.add(key);
      }
      return newSet;
    });
  };

  const filteredEvals = allEvals ? Object.entries(allEvals).filter(([evalType]) => 
    evalType.toLowerCase().includes(searchTerm.toLowerCase())
  ) : [];

  // Group cycles by date for better organization
  const cyclesByDate = availableCycles.reduce((groups, cycle) => {
    const date = cycle.dateString;
    if (!groups[date]) groups[date] = [];
    groups[date].push(cycle);
    return groups;
  }, {} as Record<string, typeof availableCycles>);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
          disabled
            ? 'bg-zinc-800 border-zinc-700 text-zinc-500 cursor-not-allowed'
            : 'bg-zinc-800 border-zinc-600 text-white hover:bg-zinc-700'
        }`}
      >
        <Plus className="w-4 h-4" />
        Add to Comparison
        <ChevronDown className="w-4 h-4" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-full left-0 right-0 mt-2 bg-zinc-800 border border-zinc-600 rounded-lg shadow-xl z-50 min-w-96"
            style={{ maxHeight: '80vh' }}
          >
            {/* Search */}
            <div className="p-3 border-b border-zinc-600">
              <div className="relative mb-3">
                <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search evaluations..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-3 py-2 bg-zinc-700 border border-zinc-600 rounded text-white placeholder-zinc-400 focus:outline-none focus:border-blue-500"
                />
              </div>

              {selectedItems.size > 0 && (
                <div className="text-xs text-blue-400 mb-2">
                  {selectedItems.size} item{selectedItems.size > 1 ? 's' : ''} selected
                </div>
              )}
            </div>

            {/* Cycle Selection */}
            <div className="p-3 border-b border-zinc-600">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="w-4 h-4 text-zinc-400" />
                <span className="text-sm text-zinc-300">Select Cycles:</span>
                <span className="text-xs text-zinc-500">
                  ({selectedCycles.length} selected)
                </span>
              </div>
              
              <div className="max-h-32 overflow-y-auto">
                {Object.entries(cyclesByDate)
                  .sort(([a], [b]) => b.localeCompare(a))
                  .map(([date, cycles]) => (
                  <div key={date} className="mb-2">
                    <div className="text-xs text-zinc-400 mb-1 sticky top-0 bg-zinc-800 py-1">
                      {date === 'Unknown' ? 'No Date' : date}
                    </div>
                    <div className="flex flex-wrap gap-1 ml-2">
                      {cycles.map(cycle => (
                        <button
                          key={cycle.cycleId}
                          onClick={() => {
                            setSelectedCycles(prev => 
                              prev.includes(cycle.cycleId) 
                                ? prev.filter(c => c !== cycle.cycleId)
                                : [...prev, cycle.cycleId]
                            );
                          }}
                          className={`px-2 py-1 text-xs rounded transition-colors ${
                            selectedCycles.includes(cycle.cycleId)
                              ? 'bg-blue-600 text-white'
                              : 'bg-zinc-700 text-zinc-300 hover:bg-zinc-600'
                          }`}
                          title={`Cycle: ${cycle.cycleId}${cycle.date ? `\nDate: ${cycle.dateString}` : ''}`}
                        >
                          {cycle.cycleId}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Selection for Cycles */}
              <div className="mt-2 flex gap-1 text-xs">
                <button
                  onClick={() => setSelectedCycles(availableCycles.map(c => c.cycleId))}
                  className="px-2 py-1 bg-zinc-700 text-zinc-300 rounded hover:bg-zinc-600"
                >
                  All
                </button>
                <button
                  onClick={() => setSelectedCycles([])}
                  className="px-2 py-1 bg-zinc-700 text-zinc-300 rounded hover:bg-zinc-600"
                >
                  None
                </button>
                <button
                  onClick={() => {
                    const latest = availableCycles.slice(0, 5).map(c => c.cycleId);
                    setSelectedCycles(latest);
                  }}
                  className="px-2 py-1 bg-zinc-700 text-zinc-300 rounded hover:bg-zinc-600"
                >
                  Latest 5
                </button>
              </div>
            </div>

            {/* Evaluation Tree */}
            <div className="flex-1 overflow-y-auto" style={{ maxHeight: '300px' }}>
              {filteredEvals.map(([evalType, evalTypeData]) => (
                <div key={evalType} className="border-b border-zinc-700 last:border-b-0">
                  {/* Eval Type */}
                  <div className="flex items-center">
                    <button
                      onClick={() => toggleItemSelection(evalType)}
                      className={`flex-1 text-left px-3 py-2 hover:bg-zinc-700 transition-colors flex items-center ${
                        selectedItems.has(evalType) ? 'bg-blue-600/20 text-blue-300' : ''
                      }`}
                    >
                      <Folder className="w-4 h-4 mr-2 text-blue-400" />
                      <span className="text-white font-medium">{evalType}</span>
                      <span className="text-xs text-zinc-400 ml-auto">Type</span>
                      {selectedItems.has(evalType) && (
                        <div className="w-2 h-2 bg-blue-500 rounded-full ml-2" />
                      )}
                    </button>
                    <button
                      onClick={() => toggleType(evalType)}
                      className="p-2 hover:bg-zinc-700 transition-colors"
                    >
                      <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${
                        expandedTypes[evalType] ? 'rotate-180' : ''
                      }`} />
                    </button>
                  </div>

                  {/* Categories */}
                  <AnimatePresence>
                    {expandedTypes[evalType] && evalTypeData && typeof evalTypeData === 'object' && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="ml-4 border-l border-zinc-700"
                      >
                        {Object.entries(evalTypeData).map(([category, categoryData]) => {
                          const categoryKey = `${evalType}-${category}`;
                          return (
                            <div key={category}>
                              {/* Category */}
                              <div className="flex items-center">
                                <button
                                  onClick={() => toggleItemSelection(evalType, category)}
                                  className={`flex-1 text-left px-3 py-2 hover:bg-zinc-700 transition-colors flex items-center ${
                                    selectedItems.has(`${evalType}|||${category}`) ? 'bg-purple-600/20 text-purple-300' : ''
                                  }`}
                                >
                                  <FolderOpen className="w-4 h-4 mr-2 text-purple-400" />
                                  <span className="text-zinc-300">{category}</span>
                                  <span className="text-xs text-zinc-400 ml-auto">Category</span>
                                  {selectedItems.has(`${evalType}|||${category}`) && (
                                    <div className="w-2 h-2 bg-purple-500 rounded-full ml-2" />
                                  )}
                                </button>
                                <button
                                  onClick={() => toggleCategory(evalType, category)}
                                  className="p-2 hover:bg-zinc-700 transition-colors"
                                >
                                  <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${
                                    expandedCategories[`${evalType}-${category}`] ? 'rotate-180' : ''
                                  }`} />
                                </button>
                              </div>

                              {/* Individual Evaluations */}
                              <AnimatePresence>
                                {expandedCategories[`${evalType}-${category}`] && categoryData && typeof categoryData === 'object' && (
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="ml-4 border-l border-zinc-700"
                                  >
                                    {Object.entries(categoryData).map(([evalName, evalData]: [string, any]) => {
                                      const evalKey = `${evalType}-${category}-${evalName}`;
                                      return (
                                        evalData?.name && (
                                          <button
                                            key={evalName}
                                            onClick={() => toggleItemSelection(evalType, category, evalName)}
                                            className={`w-full text-left px-3 py-2 hover:bg-zinc-700 transition-colors flex items-center ${
                                              selectedItems.has(`${evalType}|||${category}|||${evalName}`) ? 'bg-green-600/20 text-green-300' : ''
                                            }`}
                                          >
                                            <FileBarChart className="w-4 h-4 mr-2 text-green-400" />
                                            <span className="text-zinc-400 text-sm">{evalData.name}</span>
                                            <span className="text-xs text-zinc-500 ml-auto">Eval</span>
                                            {selectedItems.has(`${evalType}|||${category}|||${evalName}`) && (
                                              <div className="w-2 h-2 bg-green-500 rounded-full ml-2" />
                                            )}
                                          </button>
                                        )
                                      );
                                    })}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="p-3 border-t border-zinc-600 flex gap-2">
              {selectedItems.size > 1 ? (
                <>
                  <button
                    onClick={addSelectedItems}
                    disabled={selectedItems.size === 0 || selectedCycles.length === 0}
                    className="flex-1 px-3 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:bg-zinc-600 disabled:text-zinc-400 transition-colors"
                  >
                    Add {selectedItems.size} Items
                  </button>
                  <button
                    onClick={() => setSelectedItems(new Set())}
                    className="px-3 py-2 bg-zinc-700 text-zinc-300 rounded text-sm hover:bg-zinc-600 transition-colors"
                  >
                    Clear
                  </button>
                </>
              ) : selectedItems.size === 1 ? (
                <button
                  onClick={() => {
                    const key = Array.from(selectedItems)[0];
                    const item = keyToItemMap.get(key);
                    if (item) {
                      handleSelectItem(item.evalType, item.category, item.evalName);
                    }
                  }}
                  disabled={selectedCycles.length === 0}
                  className="flex-1 px-3 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:bg-zinc-600 disabled:text-zinc-400 transition-colors"
                >
                  Add Selected Item
                </button>
              ) : (
                <div className="text-xs text-zinc-500 px-3 py-2">
                  Select evaluations and cycles to add to comparison
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}