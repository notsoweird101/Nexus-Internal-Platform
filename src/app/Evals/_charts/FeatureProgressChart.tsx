'use client';

import React, { useRef } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Tool } from '../_types/evalTypes';
import { useEvalContext } from '../_context/EvalContext';
import ChartExportMenu from "../_components/ChartExportMenu"

interface FeatureProgressChartProps {
  evalData: Tool;
  title?: string;
}

export default function FeatureProgressChart({
  evalData,
  title = 'Feature Performance',
}: FeatureProgressChartProps) {
  const { selectedCycle } = useEvalContext();
  const chartRef = useRef<HTMLDivElement>(null);

  if (!evalData.features) {
    return (
      <div className="bg-zinc-800/30 p-6 rounded-lg shadow-sm border border-white/10">
        <h3 className="text-lg font-semibold text-white mb-4">{title}</h3>
        <p className="text-white/70">No feature data available</p>
      </div>
    );
  }

  const chartData = Object.entries(evalData.features).map(([_, feature]) => {
    const cycle = feature.evalData?.find(
      (c) => String(c.cycleId) === String(selectedCycle)
    );
    return {
      Feature: feature.name,
      Success: cycle?.success ?? 0,
      Failure: cycle?.failure ?? 0,
      Prompts: cycle?.promptCount ?? 0,
    };
  });

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload?.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-zinc-800/80 backdrop-blur-xl p-3 border border-white/10 rounded-lg shadow-md text-sm text-white">
          <p className="font-semibold">{label}</p>
          <p className="text-green-400">
            Success: <span className="font-semibold">{data.Success}%</span>
          </p>
          <p className="text-red-400">
            Failure: <span className="font-semibold">{data.Failure}%</span>
          </p>
          <p>
            Prompts:{' '}
            <span className="font-semibold">
              {data.Prompts.toLocaleString()}
            </span>
          </p>
        </div>
      );
    }
    return null;
  };

  const renderCustomAxisTick = (props: any) => {
    const { x, y, payload } = props;
    const maxLength = 10;
    const label =
      payload.value.length > maxLength
        ? `${payload.value.slice(0, maxLength)}…`
        : payload.value;

    return (
      <g transform={`translate(${x},${y})`}>
        <text
          dy={16}
          textAnchor="end"
          fill="#ffffff"
          fontSize={11}
          transform="rotate(-25)"
        >
          <title>{payload.value}</title>
          {label}
        </text>
      </g>
    );
  };

  return (
    <div className="relative bg-zinc-800/30 p-6 rounded-lg shadow-sm border border-white/10">
      {/* Export button (absolute floating) */}
      <div className="absolute top-4 right-4 z-10">
        <ChartExportMenu
          title={title}
          chartRef={chartRef}
          data={chartData}
          filename="feature_progress"
        />
      </div>

      {/* Chart body with exportable content - ADD data-chart-content attribute */}
      <div ref={chartRef} className="flex flex-col gap-4" data-chart-content>
        {/* Title */}
        <h3 className="text-lg font-semibold text-white">{title}</h3>

        {/* Inline Legend with improved styling and data-legend attribute */}
        <div 
          className="flex justify-center items-center gap-6 text-sm text-white mt-4" 
          data-legend
          style={{ 
            display: 'flex', 
            justifyContent: 'center', 
            alignItems: 'center', 
            gap: '24px',
            minHeight: '24px' // Ensure consistent height
          }}
        >
          <div className="flex items-center gap-2 leading-none">
            <div 
              className="w-3 h-3 rounded-sm" 
              style={{ backgroundColor: '#439e47', width: '12px', height: '12px' }}
            />
            <span>Success Rate</span>
          </div>
          <div className="flex items-center gap-2 leading-none">
            <div 
              className="w-3 h-3 rounded-sm" 
              style={{ backgroundColor: '#ca3f3f', width: '12px', height: '12px' }}
            />
            <span>Failure Rate</span>
          </div>
        </div>

        {/* Chart */}
        <ResponsiveContainer width="100%" height={300}>
          <BarChart
            data={chartData}
            margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
          >
            <CartesianGrid stroke="#3f3f46" strokeDasharray="3 3" />
            <XAxis
              dataKey="Feature"
              tick={renderCustomAxisTick}
              angle={-25}
              textAnchor="end"
              height={80}
              axisLine={{ stroke: '#52525b' }}
              tickLine={{ stroke: '#52525b' }}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 12, fill: '#ffffff' }}
              label={{
                value: 'Percentage',
                angle: -90,
                position: 'insideLeft',
                fill: '#ffffff',
              }}
              axisLine={{ stroke: '#52525b' }}
              tickLine={{ stroke: '#52525b' }}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />
            <Bar
              dataKey="Success"
              fill="#439e47"
              radius={[2, 2, 0, 0]}
              isAnimationActive={false}
            />
            <Bar
              dataKey="Failure"
              fill="#ca3f3f"
              radius={[2, 2, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}