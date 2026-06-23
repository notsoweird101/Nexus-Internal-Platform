// /boards/[id]/_components/MetricCard.tsx
/**
 * PURPOSE: Reusable metric display card
 * FEATURES: Animated counters, trend indicators, and color themes
 */

'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  color: 'blue' | 'green' | 'purple' | 'orange' | 'red';
  description?: string;
  trend?: {
    value: number;
    label: string;
    direction?: 'up' | 'down';
  };
}

const colorClasses = {
  blue: {
    icon: 'text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/20',
    accent: 'text-blue-400'
  },
  green: {
    icon: 'text-green-400',
    bg: 'bg-green-500/10',
    border: 'border-green-500/20',
    accent: 'text-green-400'
  },
  purple: {
    icon: 'text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/20',
    accent: 'text-purple-400'
  },
  orange: {
    icon: 'text-orange-400',
    bg: 'bg-orange-500/10',
    border: 'border-orange-500/20',
    accent: 'text-orange-400'
  },
  red: {
    icon: 'text-red-400',
    bg: 'bg-red-500/10',
    border: 'border-red-500/20',
    accent: 'text-red-400'
  }
};

export function MetricCard({ 
  title, 
  value, 
  icon: Icon, 
  color, 
  description, 
  trend 
}: MetricCardProps) {
  const colors = colorClasses[color];
  
  return (
    <motion.div
      className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6 hover:border-zinc-600/50 transition-all duration-300"
      whileHover={{ scale: 1.02, y: -2 }}
      transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      <div className="flex items-center justify-between mb-4">
        <div className={`p-2 rounded-lg ${colors.bg} ${colors.border} border`}>
          <Icon className={`w-5 h-5 ${colors.icon}`} />
        </div>
        
        {trend && (
          <div className="flex items-center gap-1 text-sm">
            {trend.direction === 'down' ? (
              <TrendingDown className="w-4 h-4 text-red-400" />
            ) : (
              <TrendingUp className="w-4 h-4 text-green-400" />
            )}
            <span className={trend.direction === 'down' ? 'text-red-400' : 'text-green-400'}>
              {Math.abs(trend.value)}
            </span>
          </div>
        )}
      </div>
      
      <div className="space-y-2">
        <motion.div 
          className={`text-3xl font-bold ${colors.accent}`}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.5, ease: "easeOut" }}
        >
          {value}
        </motion.div>
        
        <div>
          <h3 className="font-medium text-zinc-100 text-sm">{title}</h3>
          {description && (
            <p className="text-zinc-500 text-xs mt-1">{description}</p>
          )}
        </div>
        
        {trend && (
          <p className="text-zinc-400 text-xs">{trend.label}</p>
        )}
      </div>
    </motion.div>
  );
}
