"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { ChevronUp, ChevronDown, TrendingUp, TrendingDown, Minus } from "lucide-react";

interface ComparisonData {
  itemId: string;
  evalType: string;
  category?: string;
  evalName?: string;
  cycles: {
    cycleId: string;
    success: number;
    failure: number;
    promptCount: number;
  }[];
  metadata: {
    name: string;
    totalCycles: number;
    avgSuccess: number;
    trend: 'up' | 'down' | 'stable';
  };
}

interface ComparisonItem {
  id: string;
  label: string;
  displayPath: string;
}

interface ComparisonTableProps {
  data: ComparisonData[];
  items: ComparisonItem[];
}

type SortField = 'name' | 'avgSuccess' | 'totalCycles' | 'trend';
type SortDirection = 'asc' | 'desc';

export default function ComparisonTable({ data, items }: ComparisonTableProps) {
  const [sortField, setSortField] = useState<SortField>('avgSuccess');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const sortedData = [...data].sort((a, b) => {
    let aValue: any, bValue: any;
    
    switch (sortField) {
      case 'name':
        aValue = a.metadata.name.toLowerCase();
        bValue = b.metadata.name.toLowerCase();
        break;
      case 'avgSuccess':
        aValue = a.metadata.avgSuccess;
        bValue = b.metadata.avgSuccess;
        break;
      case 'totalCycles':
        aValue = a.metadata.totalCycles;
        bValue = b.metadata.totalCycles;
        break;
      case 'trend':
        const trendOrder = { up: 3, stable: 2, down: 1 };
        aValue = trendOrder[a.metadata.trend];
        bValue = trendOrder[b.metadata.trend];
        break;
      default:
        return 0;
    }
    
    if (sortDirection === 'asc') {
      return aValue > bValue ? 1 : -1;
    } else {
      return aValue < bValue ? 1 : -1;
    }
  });

  const toggleRowExpansion = (itemId: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId);
    } else {
      newExpanded.add(itemId);
    }
    setExpandedRows(newExpanded);
  };

  const SortButton = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <button
      onClick={() => handleSort(field)}
      className="flex items-center gap-1 text-left hover:text-white transition-colors"
    >
      {children}
      {sortField === field && (
        sortDirection === 'asc' ? 
        <ChevronUp className="w-4 h-4" /> : 
        <ChevronDown className="w-4 h-4" />
      )}
    </button>
  );

  const TrendIcon = ({ trend }: { trend: 'up' | 'down' | 'stable' }) => {
    const icons = {
      up: <TrendingUp className="w-4 h-4 text-green-400" />,
      down: <TrendingDown className="w-4 h-4 text-red-400" />,
      stable: <Minus className="w-4 h-4 text-gray-400" />
    };
    return icons[trend];
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="w-full"
    >
      <div className="mb-6">
        <h4 className="text-lg font-semibold text-white mb-2">Detailed Comparison Table</h4>
        <p className="text-zinc-400 text-sm">Complete breakdown of all comparison metrics</p>
      </div>

      <div className="bg-zinc-900/50 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-zinc-800/50 border-b border-zinc-700">
              <tr>
                <th className="text-left p-4 text-zinc-300 font-medium">
                  <SortButton field="name">Evaluation</SortButton>
                </th>
                <th className="text-left p-4 text-zinc-300 font-medium">
                  <SortButton field="avgSuccess">Avg Success</SortButton>
                </th>
                <th className="text-left p-4 text-zinc-300 font-medium">
                  <SortButton field="totalCycles">Cycles</SortButton>
                </th>
                <th className="text-left p-4 text-zinc-300 font-medium">
                  <SortButton field="trend">Trend</SortButton>
                </th>
                <th className="text-left p-4 text-zinc-300 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {sortedData.map((item, index) => {
                const itemInfo = items.find(i => i.id === item.itemId);
                const isExpanded = expandedRows.has(item.itemId);
                
                return (
                  <React.Fragment key={item.itemId}>
                    <motion.tr
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: index * 0.1 }}
                      className="border-b border-zinc-700/50 hover:bg-zinc-800/30 transition-colors"
                    >
                      <td className="p-4">
                        <div>
                          <div className="text-white font-medium">{item.metadata.name}</div>
                          <div className="text-zinc-400 text-sm">{itemInfo?.displayPath}</div>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className="text-white font-medium">
                            {item.metadata.avgSuccess.toFixed(1)}%
                          </span>
                                                    <div className="w-16 bg-zinc-700 rounded-full h-2">
                            <div 
                              className="bg-green-500 h-2 rounded-full transition-all duration-500"
                              style={{ width: `${Math.min(item.metadata.avgSuccess, 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="text-white">{item.metadata.totalCycles}</span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <TrendIcon trend={item.metadata.trend} />
                          <span className={`text-sm capitalize ${
                            item.metadata.trend === 'up' ? 'text-green-400' :
                            item.metadata.trend === 'down' ? 'text-red-400' : 'text-gray-400'
                          }`}>
                            {item.metadata.trend}
                          </span>
                        </div>
                      </td>
                      <td className="p-4">
                        <button
                          onClick={() => toggleRowExpansion(item.itemId)}
                          className="text-blue-400 hover:text-blue-300 transition-colors text-sm"
                        >
                          {isExpanded ? 'Hide' : 'Show'} Cycles
                        </button>
                      </td>
                    </motion.tr>

                    {isExpanded && (
                      <motion.tr
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="bg-zinc-800/20"
                      >
                        <td colSpan={5} className="p-4">
                          <div className="bg-zinc-800/50 rounded-lg p-4">
                            <h5 className="text-white font-medium mb-3">Cycle Details</h5>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                              {item.cycles
                                .sort((a, b) => {
                                  const aNum = parseInt(a.cycleId) || 0;
                                  const bNum = parseInt(b.cycleId) || 0;
                                  return aNum - bNum;
                                })
                                .map((cycle) => (
                                <div 
                                  key={cycle.cycleId}
                                  className="bg-zinc-700/30 border border-zinc-600/50 rounded-lg p-3"
                                >
                                  <div className="text-white font-medium mb-2">Cycle {cycle.cycleId}</div>
                                  <div className="space-y-1 text-sm">
                                    <div className="flex justify-between">
                                      <span className="text-zinc-400">Success:</span>
                                      <span className="text-green-400">{cycle.success.toFixed(1)}%</span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-zinc-400">Failure:</span>
                                      <span className="text-red-400">{cycle.failure.toFixed(1)}%</span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-zinc-400">Prompts:</span>
                                      <span className="text-white">{cycle.promptCount.toLocaleString()}</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </motion.tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Summary Row */}
      <div className="mt-6 bg-gradient-to-r from-zinc-800/50 to-zinc-700/30 border border-zinc-600/50 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-white">
              {data.length}
            </div>
            <div className="text-zinc-400 text-sm">Items Compared</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-green-400">
              {data.length > 0 ? 
                (data.reduce((sum, item) => sum + item.metadata.avgSuccess, 0) / data.length).toFixed(1) 
                : '0'
              }%
            </div>
            <div className="text-zinc-400 text-sm">Overall Average</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-blue-400">
              {data.reduce((sum, item) => sum + item.metadata.totalCycles, 0)}
            </div>
            <div className="text-zinc-400 text-sm">Total Cycles</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-purple-400">
              {data.filter(item => item.metadata.trend === 'up').length}
            </div>
            <div className="text-zinc-400 text-sm">Improving Trends</div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
