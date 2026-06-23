"use client";

import React, { useRef, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
  Bar,
} from 'recharts';
import { SubFeatureData, getDataPointsCount } from '../_stores/dataProgressionStore';
import ChartExportMenu from './ChartExportMenu';

interface SubFeatureDistributionChartProps {
  subFeatures: SubFeatureData[];
  featureName: string;
  category: string;
  featureId: string;
}

export default function SubFeatureDistributionChart({
  subFeatures,
  featureName,
  category,
  featureId
}: SubFeatureDistributionChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [animatedData, setAnimatedData] = useState<any[]>([]);
  const router = useRouter();

  // Prepare data for area chart
  const chartData = subFeatures
    .map((subFeature, index) => {
      const dataPoints = getDataPointsCount(subFeature);
      const contextualPercentage = dataPoints > 0
        ? (subFeature.distributions.contextual.contextual / dataPoints * 100)
        : 0;

      return {
        name: subFeature.sub_feature_name.length > 20
          ? subFeature.sub_feature_name.substring(0, 20) + '...'
          : subFeature.sub_feature_name,
        fullName: subFeature.sub_feature_name,
        subFeatureId: subFeature.sub_feature_id,
        dataPoints,
        contextual: contextualPercentage,
        nonContextual: 100 - contextualPercentage,
        order: index + 1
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
        await new Promise(resolve => setTimeout(resolve, 150));
      }
    };

    const timer = setTimeout(animatePoints, 500);
    return () => clearTimeout(timer);
  }, [subFeatures]);

  const handlePointClick = (data: any) => {
    if (data && data.subFeatureId) {
      router.push(`/Data-Progression?category=${encodeURIComponent(category)}&feature_id=${featureId}&sub_feature_id=${data.subFeatureId}`);
    }
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload?.length) {
      const data = payload[0].payload;
      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
          className="bg-zinc-800/90 backdrop-blur-xl p-4 border border-white/10 rounded-lg shadow-md text-sm text-white max-w-xs cursor-pointer"
          onClick={() => handlePointClick(data)}
        >
          <p className="font-semibold text-base mb-2">{data.fullName}</p>
          <div className="space-y-1">
            <p className="text-blue-400">Data Points: <span className="font-semibold">{data.dataPoints.toLocaleString()}</span></p>
            <p className="text-green-400">Contextual: <span className="font-semibold">{data.contextual.toFixed(1)}%</span></p>
            <p className="text-red-400">Non-Contextual: <span className="font-semibold">{data.nonContextual.toFixed(1)}%</span></p>
          </div>
          <p className="text-xs text-white/60 mt-2">Click to view details</p>
        </motion.div>
      );
    }
    return null;
  };

  return (
    <motion.div
      className="group relative bg-zinc-800/30 rounded-lg shadow-sm border border-white/10"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: "easeOut" }}
    >
      {/* Export button */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3, duration: 0.5 }}
        className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
      >
        <ChartExportMenu
          title={`${featureName} Sub-Features Distribution`}
          chartRef={chartRef}
          data={chartData}
          filename="subfeatures_distribution"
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
          {featureName} Sub-Features Distribution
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
            <span>Data Points</span>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.7, duration: 0.4, type: "spring" }}
            className="flex items-center gap-2"
          >
            <div className="w-3 h-3 rounded-sm bg-green-500" />
            <span>Contextual Usage</span>
          </motion.div>
        </motion.div>

        {/* Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.8, ease: "easeOut" }}
        >
          <ResponsiveContainer width="100%" height={400}>
            <ComposedChart data={animatedData} margin={{ top: 20, right: 30, left: 20, bottom: 80 }}>
              <defs>
                <linearGradient id="subDataPointsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.6}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="subContextualBarGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.3}/>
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
                height={80}
                interval={0}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: '#ffffff', fontSize: 12 }}
                label={{
                  value: 'Data Points',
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
                domain={[0, 100]}
                tick={{ fill: '#ffffff', fontSize: 12 }}
                label={{
                  value: 'Contextual %',
                  angle: 90,
                  position: 'insideRight',
                  fill: '#ffffff'
                }}
                axisLine={{ stroke: '#52525b' }}
                tickLine={{ stroke: '#52525b' }}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />

              {/* Area for data points */}
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="dataPoints"
                stroke="#3b82f6"
                strokeWidth={2}
                fill="url(#subDataPointsGradient)"
                dot={{
                  fill: '#3b82f6',
                  strokeWidth: 2,
                  r: 4,
                  cursor: 'pointer',
                  onClick: handlePointClick
                }}
                isAnimationActive={true}
                animationDuration={1500}
                animationEasing="ease-out"
              />

              {/* Bars for contextual percentage */}
              <Bar
                yAxisId="right"
                dataKey="contextual"
                fill="url(#subContextualBarGradient)"
                isAnimationActive={true}
                animationDuration={1000}
                radius={[2, 2, 0, 0]}
                opacity={0.7}
                onClick={handlePointClick}
                cursor="pointer"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </motion.div>
      </div>
    </motion.div>
  );
}