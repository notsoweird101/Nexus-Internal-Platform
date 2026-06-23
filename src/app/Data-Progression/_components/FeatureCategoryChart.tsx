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
} from 'recharts';
import { getDataPointsCount } from '../_stores/dataProgressionStore';
import ChartExportMenu from './ChartExportMenu';

interface FeatureCategoryChartProps {
  categoriesData: Record<string, any[]>;
  title: string;
}

export default function FeatureCategoryChart({ categoriesData, title }: FeatureCategoryChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [animatedData, setAnimatedData] = useState<any[]>([]);

  // Prepare data for area chart
  const chartData = Object.entries(categoriesData)
    .map(([categoryName, features]) => {
      const totalDataPoints = features.reduce((sum, feature) => {
        return sum + getDataPointsCount(feature);
      }, 0);

      const avgContextual = features.length > 0
        ? features.reduce((sum, feature) => {
            const contextual = feature?.distributions?.contextual?.contextual || 0;
            const total = getDataPointsCount(feature) || 1;
            return sum + (contextual / total * 100);
          }, 0) / features.length
        : 0;

      return {
        name: categoryName.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
        features: features.length,
        dataPoints: totalDataPoints,
        contextual: avgContextual,
        displayName: categoryName.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()).substring(0, 15) + (categoryName.length > 15 ? '...' : '')
      };
    })
    .sort((a, b) => b.dataPoints - a.dataPoints);

  // Animation effect
  useEffect(() => {
    const animatePoints = async () => {
      const newData = [];
      for (let i = 0; i < chartData.length; i++) {
        newData.push(chartData[i]);
        setAnimatedData([...newData]);
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    };

    const timer = setTimeout(animatePoints, 500);
    return () => clearTimeout(timer);
  }, [categoriesData]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload?.length) {
      const data = payload[0].payload;
      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
          className="bg-zinc-800/90 backdrop-blur-xl p-4 border border-white/10 rounded-lg shadow-md text-sm text-white"
        >
          <p className="font-semibold text-lg mb-2">{data.name}</p>
          <div className="space-y-1">
            <p className="text-blue-400">Features: <span className="font-semibold">{data.features}</span></p>
            <p className="text-green-400">Data Points: <span className="font-semibold">{data.dataPoints.toLocaleString()}</span></p>
            <p className="text-purple-400">Avg Contextual: <span className="font-semibold">{data.contextual.toFixed(1)}%</span></p>
          </div>
        </motion.div>
      );
    }
    return null;
  };

  return (
    <motion.div
      className="relative bg-zinc-800/30 rounded-lg shadow-sm border border-white/10"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: "easeOut" }}
    >
      {/* Export button */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3, duration: 0.5 }}
        className="absolute top-4 right-4 z-10"
      >
        <ChartExportMenu
          title={title}
          chartRef={chartRef}
          data={chartData}
          filename="feature_categories"
        />
      </motion.div>

      {/* Chart body */}
      <div ref={chartRef} className="flex flex-col gap-4 p-6" data-chart-content>
        {/* Title */}
        <motion.h3
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="text-xl font-semibold text-white"
        >
          {title}
        </motion.h3>

        {/* Legend */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
          className="flex justify-center items-center gap-6 text-sm text-white"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.6, duration: 0.4, type: "spring" }}
            className="flex items-center gap-2"
          >
            <div className="w-3 h-3 rounded-sm bg-blue-500" />
            <span>Features Count</span>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.7, duration: 0.4, type: "spring" }}
            className="flex items-center gap-2"
          >
            <div className="w-3 h-3 rounded-sm bg-green-500" />
            <span>Total Data Points</span>
          </motion.div>
        </motion.div>

        {/* Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.8, ease: "easeOut" }}
        >
          <ResponsiveContainer width="100%" height={400}>
            <AreaChart data={animatedData} margin={{ top: 20, right: 30, left: 20, bottom: 80 }}>
              <defs>
                <linearGradient id="featuresGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.6}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="dataPointsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.05}/>
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#3f3f46" strokeDasharray="3 3" />
              <XAxis
                dataKey="displayName"
                tick={{ fill: '#ffffff', fontSize: 11 }}
                axisLine={{ stroke: '#52525b' }}
                tickLine={{ stroke: '#52525b' }}
                angle={-45}
                textAnchor="end"
                height={80}
                interval={0}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: '#ffffff', fontSize: 12 }}
                label={{
                  value: 'Features Count',
                  angle: -90,
                  position: 'insideLeft',
                  fill: '#ffffff'
                }}
                axisLine={{ stroke: '#52525b' }}
                tickLine={{ stroke: '#52525b' }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: '#ffffff', fontSize: 12 }}
                label={{
                  value: 'Data Points (K)',
                  angle: 90,
                  position: 'insideRight',
                  fill: '#ffffff'
                }}
                axisLine={{ stroke: '#52525b' }}
                tickLine={{ stroke: '#52525b' }}
                tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />

              {/* Area fills */}
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="dataPoints"
                stroke="transparent"
                fill="url(#dataPointsGradient)"
                strokeWidth={0}
                dot={false}
                isAnimationActive={true}
                animationDuration={1500}
                animationEasing="ease-out"
                fillOpacity={1}
              />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="features"
                stroke="#3b82f6"
                strokeWidth={3}
                fill="url(#featuresGradient)"
                dot={{ fill: '#3b82f6', strokeWidth: 2, r: 5, stroke: '#3b82f6' }}
                isAnimationActive={true}
                animationDuration={2000}
                animationEasing="ease-out"
                fillOpacity={0.8}
              />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>
      </div>
    </motion.div>
  );
}