"use client";

import React, { useRef, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import { FeatureData, SubFeatureData, getDataPointsCount } from '../_stores/dataProgressionStore';
import ChartExportMenu from './ChartExportMenu';

interface DistributionChartsProps {
  data: FeatureData | SubFeatureData;
  title: string;
}

export default function DistributionCharts({ data, title }: DistributionChartsProps) {
  const contextualChartRef = useRef<HTMLDivElement>(null);
  const resolutionChartRef = useRef<HTMLDivElement>(null);
  const osChartRef = useRef<HTMLDivElement>(null);

  const [animatedContextualData, setAnimatedContextualData] = useState<any[]>([]);
  const [animatedResolutionData, setAnimatedResolutionData] = useState<any[]>([]);
  const [animatedOsData, setAnimatedOsData] = useState<any[]>([]);

  const totalCount = getDataPointsCount(data);
  const contextualPercentage = totalCount > 0
    ? (data.distributions.contextual.contextual / totalCount * 100)
    : 0;
  const nonContextualPercentage = totalCount > 0
    ? (data.distributions.contextual.non_contextual / totalCount * 100)
    : 0;

  // Prepare data for charts
  const contextualData = [
    {
      name: 'Contextual',
      value: data.distributions.contextual.contextual,
      percentage: contextualPercentage,
      fill: '#439e47'
    },
    {
      name: 'Non-Contextual',
      value: data.distributions.contextual.non_contextual,
      percentage: nonContextualPercentage,
      fill: '#ca3f3f'
    }
  ];

  const resolutionData = Object.entries(data.distributions.resolutions)
    .map(([resolution, count]) => ({
      name: resolution,
      value: count as number,
      percentage: totalCount > 0 ? ((count as number) / totalCount * 100) : 0
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  const osData = Object.entries(data.distributions.os_types)
    .map(([os, count]) => ({
      name: os.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      value: count as number,
      percentage: totalCount > 0 ? ((count as number) / totalCount * 100) : 0
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  // Smooth animation effects
  useEffect(() => {
    // Set all data immediately for smooth animation
    setAnimatedContextualData(contextualData);
    setAnimatedResolutionData(resolutionData);
    setAnimatedOsData(osData);
  }, [data]); // Use data as dependency instead of derived objects

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload?.length) {
      const data = payload[0].payload;
      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
          className="bg-zinc-800/90 backdrop-blur-xl p-3 border border-white/10 rounded-lg shadow-md text-sm text-white"
        >
          <p className="font-semibold">{data.name}</p>
          <p className="text-blue-400">Count: <span className="font-semibold">{data.value?.toLocaleString?.() || data.value}</span></p>
          {data.percentage !== undefined && <p className="text-gray-300">Percentage: <span className="font-semibold">{data.percentage.toFixed(1)}%</span></p>}
        </motion.div>
      );
    }
    return null;
  };

  const COLORS = ['#439e47', '#ca3f3f', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#10b981', '#f97316'];

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      {/* Grid of Distribution Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Contextual vs Non-Contextual Area Chart */}
        <motion.div
          className="group relative bg-zinc-800/30 rounded-lg shadow-sm border border-white/10"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          >
            <ChartExportMenu
              title="Contextual vs Non-Contextual"
              chartRef={contextualChartRef}
              data={contextualData}
              filename="contextual_distribution"
            />
          </motion.div>

          <div ref={contextualChartRef} className="flex flex-col gap-4 p-6" data-chart-content>
            <motion.h3
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2, duration: 0.6 }}
              className="text-lg font-semibold text-white"
            >
              Contextual vs Non-Contextual
            </motion.h3>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5, duration: 0.8 }}
            >
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <defs>
                    <linearGradient id="contextualGradient" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="5%" stopColor="#439e47" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#439e47" stopOpacity={0.6}/>
                    </linearGradient>
                    <linearGradient id="nonContextualGradient" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="5%" stopColor="#ca3f3f" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#ca3f3f" stopOpacity={0.6}/>
                    </linearGradient>
                  </defs>
                  <Pie
                    data={animatedContextualData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    isAnimationActive={true}
                    animationDuration={1000}
                  >
                    {animatedContextualData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={index === 0 ? "url(#contextualGradient)" : "url(#nonContextualGradient)"}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    formatter={(value, entry) => (
                      <span style={{ color: entry.color === 'url(#contextualGradient)' ? '#439e47' : '#ca3f3f' }}>
                        {value}
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </motion.div>
          </div>
        </motion.div>

        {/* Resolution Distribution Bar Chart */}
        <motion.div
          className="group relative bg-zinc-800/30 rounded-lg shadow-sm border border-white/10"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          >
            <ChartExportMenu
              title="Resolution Distribution"
              chartRef={resolutionChartRef}
              data={resolutionData}
              filename="resolution_distribution"
            />
          </motion.div>

          <div ref={resolutionChartRef} className="flex flex-col gap-4 p-6" data-chart-content>
            <motion.h3
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="text-lg font-semibold text-white"
            >
              Resolution Distribution
            </motion.h3>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.6, duration: 0.8 }}
            >
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={animatedResolutionData} margin={{ top: 5, right: 5, left: 5, bottom: 25 }}>
                  <defs>
                    <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#3f3f46" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#ffffff', fontSize: 10 }}
                    axisLine={{ stroke: '#52525b' }}
                    tickLine={{ stroke: '#52525b' }}
                    angle={-45}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis
                    tick={{ fill: '#ffffff', fontSize: 10 }}
                    axisLine={{ stroke: '#52525b' }}
                    tickLine={{ stroke: '#52525b' }}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />
                  <Bar
                    dataKey="value"
                    fill="url(#barGradient)"
                    isAnimationActive={true}
                    animationDuration={1000}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </motion.div>
          </div>
        </motion.div>

        {/* OS Distribution Area Chart */}
        <motion.div
          className="group relative bg-zinc-800/30 rounded-lg shadow-sm border border-white/10"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
            className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          >
            <ChartExportMenu
              title="OS Distribution"
              chartRef={osChartRef}
              data={osData}
              filename="os_distribution"
            />
          </motion.div>

          <div ref={osChartRef} className="flex flex-col gap-4 p-6" data-chart-content>
            <motion.h3
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4, duration: 0.6 }}
              className="text-lg font-semibold text-white"
            >
              OS Distribution
            </motion.h3>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.7, duration: 0.8 }}
            >
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={animatedOsData} margin={{ top: 5, right: 5, left: 5, bottom: 25 }}>
                  <defs>
                    <linearGradient id="osGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.6}/>
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.1}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#3f3f46" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#ffffff', fontSize: 10 }}
                    axisLine={{ stroke: '#52525b' }}
                    tickLine={{ stroke: '#52525b' }}
                    angle={-45}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis
                    tick={{ fill: '#ffffff', fontSize: 10 }}
                    axisLine={{ stroke: '#52525b' }}
                    tickLine={{ stroke: '#52525b' }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#8b5cf6"
                    strokeWidth={2}
                    fill="url(#osGradient)"
                    isAnimationActive={true}
                    animationDuration={1500}
                    dot={{ fill: '#8b5cf6', strokeWidth: 2, r: 4 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}