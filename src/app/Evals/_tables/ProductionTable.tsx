'use client';

import React, { useState, useRef, useEffect } from 'react';
import { FeatureEvalCycle, ToolEvalCycle } from '../_types/evalTypes';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Minus,
  MoreVertical,
  Copy,
  Download,
} from 'lucide-react';

import html2canvas from 'html2canvas';

type EvalCurveCycle = ToolEvalCycle | FeatureEvalCycle;
interface ProductionTableProps {
  data: EvalCurveCycle[];
}

export default function ProductionTable({ data }: ProductionTableProps) {
  const [showOptions, setShowOptions] = useState(false);
  const [optionsPosition, setOptionsPosition] = useState({ x: 0, y: 0 });
  const tableRef = useRef<HTMLDivElement>(null);

  const getTrendIcon = (current: number, previous: number | undefined) => {
    const base = previous ?? 0;
    if (current > base) return <TrendingUp className="h-4 w-4 text-green-500" />;
    if (current < base) return <TrendingDown className="h-4 w-4 text-red-500" />;
    return <Minus className="h-4 w-4 text-gray-400" />;
  };

  const getTrendValue = (current: number, previous: number | undefined) => {
    const base = previous ?? 0;
    const diff = current - base;
    const sign = diff > 0 ? '+' : '';
    return `${sign}${diff.toLocaleString()}`;
  };

  const getTrendColor = (current: number, previous: number | undefined) => {
    const base = previous ?? 0;
    if (current > base) return 'text-green-600';
    if (current < base) return 'text-red-600';
    return 'text-gray-500';
  };

  const getCycleId = (c: { id?: number; cycleId?: number }) => c.cycleId ?? c.id;

  const copyData = async () => {
    const csvData = convertToCSV();
    try {
      await navigator.clipboard.writeText(csvData);
      alert('Data copied to clipboard!');
    } catch (err) {
      console.error('Failed to copy data:', err);
    }
    setShowOptions(false);
  };

  const convertToCSV = () => {
    const headers = ['Model Name', 'Prompt Count', 'Trend'];
    const rows = validData.map((cycle, index) => {
      const previousCycle = validData[index + 1];
      const volumeTrend = getTrendValue(cycle.promptCount ?? 0, previousCycle?.promptCount);
      return [
        `C${getCycleId(cycle)}`,
        `${cycle.promptCount}`,
        volumeTrend,
      ];
    });

    return [headers, ...rows].map((row) => row.join(',')).join('\n');
  };

  const downloadCSV = () => {
    const csvData = convertToCSV();
    const blob = new Blob([csvData], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'production-data.csv';
    link.click();
    window.URL.revokeObjectURL(url);
    setShowOptions(false);
  };

  const downloadXLSX = () => {
    const csvData = convertToCSV();
    const blob = new Blob([csvData], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'production-data.xlsx';
    link.click();
    window.URL.revokeObjectURL(url);
    setShowOptions(false);
  };

  const handleOptionsClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setOptionsPosition({
      x: rect.left - 150,
      y: rect.bottom + 5,
    });
    setShowOptions(!showOptions);
  };

  useEffect(() => {
    const handleClickOutside = () => setShowOptions(false);
    if (showOptions) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showOptions]);

  const validData = data.filter(
    (cycle) => cycle.promptCount !== undefined && cycle.promptCount !== null
  );

  if (validData.length === 0) {
    return (
      <div className="bg-zinc-800/30 rounded-lg shadow-sm border border-white/10">
        <div className="px-3 py-4 border-b border-white/10">
          <div className="flex items-center space-x-2">
            <BarChart3 className="h-5 w-5 text-gray-600" />
            <h3 className="text-lg font-semibold text-white">Production Numbers</h3>
          </div>
          <p className="text-sm text-gray-400">Prompt counts and processing volume</p>
        </div>
        <div className="p-6 text-center text-gray-400">No production data available</div>
      </div>
    );
  }

  return (
    <div className="relative">
      <div ref={tableRef} className="bg-zinc-800/30 rounded-lg shadow-sm border border-white/10">
        <div className="px-3 py-4 border-b border-white/10 flex justify-between items-center group">
          <div>
            <h3 className="text-lg font-semibold text-white">Production Numbers</h3>
            <p className="text-sm text-gray-400">Prompt Production Count</p>
          </div>
          <button
            onClick={handleOptionsClick}
            className={`transition-opacity duration-200 p-2 hover:bg-white/10 rounded-lg ${
              showOptions ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            <MoreVertical className="h-5 w-5 text-gray-400 hover:text-white" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-zinc-800">
              <tr>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                  Model Name
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                  Prompt Count
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                  Trend
                </th>
              </tr>
            </thead>
            <tbody className="bg-zinc-800/30 divide-y divide-white/10">
              {validData.map((cycle, index) => {
                const previousCycle = validData[index + 1];
                const currentPromptCount = cycle.promptCount ?? 0;
                const previousPromptCount = previousCycle?.promptCount;
                const volumeTrend = getTrendValue(currentPromptCount, previousPromptCount);
                const volumeTrendColor = getTrendColor(currentPromptCount, previousPromptCount);

                return (
                  <tr key={getCycleId(cycle)} className="hover:bg-zinc-900/70">
                    <td className="px-3 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {getCycleId(cycle)}
                      </span>
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap">
                      <span className="text-sm font-semibold text-white">
                        {currentPromptCount.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-1">
                        {getTrendIcon(currentPromptCount, previousPromptCount)}
                        <span className={`text-xs font-medium ${volumeTrendColor}`}>{volumeTrend}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showOptions && (
        <div
          className="fixed z-50 bg-zinc-900/20 backdrop-blur-lg border border-white/10 rounded-md shadow-lg w-48"
          style={{ left: optionsPosition.x, top: optionsPosition.y }}
        >
          <button
            onClick={copyData}
            className="flex items-center space-x-3 w-full px-4 py-2 text-sm text-gray-300 hover:bg-white/10 hover:text-white border-b border-white/10"
          >
            <Copy className="h-4 w-4" />
            <span>Copy Data</span>
          </button>

          <button
            onClick={downloadCSV}
            className="flex items-center space-x-3 w-full px-4 py-2 text-sm text-gray-300 hover:bg-white/10 hover:text-white border-b border-white/10"
          >
            <Download className="h-4 w-4" />
            <span>Download CSV</span>
          </button>

          <button
            onClick={downloadXLSX}
            className="flex items-center space-x-3 w-full px-4 py-2 text-sm text-gray-300 hover:bg-white/10 hover:text-white"
          >
            <Download className="h-4 w-4" />
            <span>Download XLSX</span>
          </button>
        </div>
      )}
    </div>
  );
}
