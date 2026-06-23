'use client';

import React, { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
} from 'recharts';
import { FeatureEvalCycle, ToolEvalCycle } from '../_types/evalTypes';
import ChartExportMenu from "../_components/ChartExportMenu";

type EvalCurveCycle = ToolEvalCycle | FeatureEvalCycle;

interface EvalCurveProps {
  data: EvalCurveCycle[];
  title?: string;
}

export default function EvalCurve({ data, title = "Performance Curve" }: EvalCurveProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [animatedData, setAnimatedData] = useState<any[]>([]);

  const getCycleId = (c: any) => ('cycleId' in c ? c.cycleId : c.id);

  const chartData = data
    .filter(c => getCycleId(c) !== undefined)
    .map(cycle => ({
      cycle: `${getCycleId(cycle)}`,
      'Success Rate': Number(cycle.success ?? 0),
      'Failure Rate': Number(cycle.failure ?? 0),
      prompts: Number(cycle.promptCount ?? 0)
    }))
    .reverse();

  // Animation effect
  useEffect(() => {
    setIsVisible(true);
    
    // Animate data points sequentially
    if (chartData.length > 0) {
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
    }
  }, [chartData.length]);

  if (!chartData.length) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="bg-zinc-800/30 p-6 text-white text-sm border border-white/10 rounded-lg"
      >
        No data available to render curve.
      </motion.div>
    );
  }

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload?.length) {
      const data = payload[0].payload;
      return (
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
          className="bg-zinc-800/20 backdrop-blur-xl p-3 border border-white/10 rounded-lg shadow-md text-sm text-white"
        >
          <p className="font-semibold">{`${label}`}</p>
          <p className="text-[#439e47]">Success: <span className="font-semibold">{data['Success Rate']}%</span></p>
          <p className="text-[#ca3f3f]">Failure: <span className="font-semibold">{data['Failure Rate']}%</span></p>
          <p>Prompts: <span className="font-semibold">{data.prompts.toLocaleString()}</span></p>
        </motion.div>
      );
    }
    return null;
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: "easeOut" }}
      className="relative bg-zinc-800/30 rounded-lg shadow-sm border border-white/10"
    >
      {/* Export button (absolute floating) */}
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
          filename="performance_curve"
        />
      </motion.div>

      {/* Chart body with exportable content */}
      <div ref={chartRef} className="flex flex-col gap-4 p-6" data-chart-content>
        {/* Title */}
        <motion.h3 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="text-lg font-semibold text-white"
        >
          {title}
        </motion.h3>

        {/* Inline Legend */}
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
          className="flex justify-center items-center gap-6 text-sm text-white" 
          data-legend
          style={{ 
            display: 'flex', 
            justifyContent: 'center', 
            alignItems: 'center', 
            gap: '24px',
            minHeight: '24px'
          }}
        >
          <motion.div 
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.6, duration: 0.4, type: "spring" }}
            className="flex items-center gap-2 leading-none"
          >
            <div 
              className="w-3 h-3 rounded-sm" 
              style={{ backgroundColor: '#439e47', width: '12px', height: '12px' }}
            />
            <span>Success Rate</span>
          </motion.div>
          <motion.div 
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.7, duration: 0.4, type: "spring" }}
            className="flex items-center gap-2 leading-none"
          >
            <div 
              className="w-3 h-3 rounded-sm" 
              style={{ backgroundColor: '#ca3f3f', width: '12px', height: '12px' }}
            />
            <span>Failure Rate</span>
          </motion.div>
        </motion.div>

        {/* Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.8, ease: "easeOut" }}
        >
          <ResponsiveContainer width="100%" height={350}>
            <ComposedChart data={animatedData}>
              <defs>
                <linearGradient id="successGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#439e47" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#439e47" stopOpacity={0.05}/>
                </linearGradient>
                <linearGradient id="failureGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ca3f3f" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#ca3f3f" stopOpacity={0.05}/>
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#3f3f46" strokeDasharray="3 3" />
              <XAxis 
                dataKey="cycle" 
                tick={{ fill: '#ffffff', fontSize: 8 }} 
                axisLine={{ stroke: '#52525b' }}
                tickLine={{ stroke: '#52525b' }}
                angle={-8}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: '#ffffff', fontSize: 12 }}
                label={{ 
                  value: 'Percentage', 
                  angle: -90, 
                  position: 'insideLeft', 
                  fill: '#ffffff' 
                }}
                axisLine={{ stroke: '#52525b' }}
                tickLine={{ stroke: '#52525b' }}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />
              
              {/* Area fills */}
              <Area
                type="monotone"
                dataKey="Success Rate"
                stroke="transparent"
                fill="url(#successGradient)"
                strokeWidth={0}
                dot={false}
                isAnimationActive={true}
                animationDuration={1500}
                animationEasing="ease-out"
                fillOpacity={1}
              />
              <Area
                type="monotone"
                dataKey="Failure Rate"
                stroke="transparent"
                fill="url(#failureGradient)"
                strokeWidth={0}
                dot={false}
                isAnimationActive={true}
                animationDuration={1500}
                animationEasing="ease-out"
                fillOpacity={1}
              />
              
              {/* Dotted lines */}
              <Line
                type="monotone"
                dataKey="Success Rate"
                stroke="#439e47"
                strokeWidth={3}
                strokeDasharray="8 4"
                dot={{ fill: '#439e47', strokeWidth: 2, r: 5, stroke: '#439e47' }}
                isAnimationActive={true}
                animationDuration={2000}
                animationEasing="ease-out"
              />
              <Line
                type="monotone"
                dataKey="Failure Rate"
                stroke="#ca3f3f"
                strokeWidth={3}
                strokeDasharray="8 4"
                dot={{ fill: '#ca3f3f', strokeWidth: 2, r: 5, stroke: '#ca3f3f' }}
                isAnimationActive={true}
                animationDuration={2000}
                animationEasing="ease-out"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </motion.div>
      </div>
    </motion.div>
  );
}