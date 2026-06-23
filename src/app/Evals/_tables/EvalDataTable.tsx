"use client";

import React, { useState, useRef } from "react";
import { FeatureEvalCycle, ToolEvalCycle } from "../_types/evalTypes";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  MoreVertical,
  Copy,
  Download,
} from "lucide-react";
import html2canvas from "html2canvas";

type EvalCurveCycle = ToolEvalCycle | FeatureEvalCycle;
interface EvalDataTableProps {
  data: EvalCurveCycle[];
}

export default function EvalDataTable({ data }: EvalDataTableProps) {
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
    return `${sign}${diff.toFixed(1)}%`;
  };  

  const getTrendColor = (current: number, previous: number | undefined) => {
    const base = previous ?? 0;
    if (current > base) return "text-green-600";
    if (current < base) return "text-red-600";
    return "text-gray-500";
  };  

  const getCycleId = (c: { id?: string | number; cycleId?: string | number }) =>
    c.cycleId ?? c.id ?? "";

  const handleOptionsClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setOptionsPosition({
      x: rect.left - 150, // Position menu to the left of the button
      y: rect.bottom + 5,
    });
    setShowOptions(!showOptions);
  };

  const copyData = async () => {
    const csvData = convertToCSV();
    try {
      await navigator.clipboard.writeText(csvData);
      alert("Data copied to clipboard!");
    } catch (err) {
      console.error("Failed to copy data:", err);
    }
    setShowOptions(false);
  };

  const convertToCSV = () => {
    const headers = ["Model Name", "Success Rate", "Trend"];
    const rows = data.map((cycle, index) => {
      const previousCycle = data[index + 1];
      const successTrend = getTrendValue(cycle.success, previousCycle?.success);
      return [getCycleId(cycle).toString(), `${cycle.success}%`, successTrend];
    });

    return [headers, ...rows].map((row) => row.join(",")).join("\n");
  };

  const convertToXLSX = () => {
    const headers = ["Model Name", "Success Rate", "Trend"];
    const rows = data.map((cycle, index) => {
      const previousCycle = data[index + 1];
      const successTrend = getTrendValue(cycle.success, previousCycle?.success);
      return [getCycleId(cycle).toString(), cycle.success, successTrend];
    });

    // Simple XLSX-like structure (would need a proper library like xlsx for real implementation)
    return [headers, ...rows];
  };

  const downloadCSV = () => {
    const csvData = convertToCSV();
    const blob = new Blob([csvData], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "eval-data.csv";
    link.click();
    window.URL.revokeObjectURL(url);
    setShowOptions(false);
  };

  const downloadXLSX = () => {
    // For a real implementation, you'd use a library like xlsx
    // Here's a simplified version that downloads as CSV with .xlsx extension
    const csvData = convertToCSV();
    const blob = new Blob([csvData], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "eval-data.xlsx";
    link.click();
    window.URL.revokeObjectURL(url);
    setShowOptions(false);
  };

  // Close options menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = () => setShowOptions(false);
    if (showOptions) {
      document.addEventListener("click", handleClickOutside);
      return () => document.removeEventListener("click", handleClickOutside);
    }
  }, [showOptions]);

  return (
    <div className="relative">
      <div
        ref={tableRef}
        className="bg-zinc-800/30 rounded-lg shadow-sm border border-white/10"
      >
        <div className="px-3 py-4 border-b border-white/10 flex justify-between items-center group">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Success/Failure Rates
            </h3>
            <p className="text-sm text-gray-400">Performance across Models</p>
          </div>

          {/* 3-dot menu button */}
          <button
            onClick={handleOptionsClick}
            className={`transition-opacity duration-200 p-2 hover:bg-white/10 rounded-lg ${
              showOptions ? "opacity-100" : "opacity-0 group-hover:opacity-100"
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
                  Success Rate
                </th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                  Trend
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {data.map((cycle, index) => {
                const previousCycle = data[index + 1];
                const successTrend = getTrendValue(
                  cycle.success,
                  previousCycle?.success
                );
                const successTrendColor = getTrendColor(
                  cycle.success,
                  previousCycle?.success
                );

                return (
                  <tr key={getCycleId(cycle)} className="hover:bg-zinc-900/70">
                    <td className="px-3 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 truncate">
                        {getCycleId(cycle)}
                      </span>
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <span className="text-sm font-semibold text-white">
                          {cycle.success}%
                        </span>
                        <div className="ml-2 w-16 bg-white/10 rounded-full h-2">
                          <div
                            className="h-2 rounded-full"
                            style={{
                              width: `${cycle.success}%`,
                              backgroundColor:
                                cycle.success >= 50 ? "#439e47" : "#ca3f3f",
                            }}
                          ></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-1">
                        {getTrendIcon(cycle.success, previousCycle?.success)}
                        <span
                          className={`text-xs font-medium ${successTrendColor}`}
                        >
                          {successTrend}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Options dropdown menu */}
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
