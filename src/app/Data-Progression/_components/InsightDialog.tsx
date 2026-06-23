"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lightbulb,
  X,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  Target,
  BarChart3,
  Zap
} from 'lucide-react';

interface Insight {
  type: 'success' | 'warning' | 'info' | 'recommendation';
  title: string;
  description: string;
  metric?: string;
  icon?: React.ReactNode;
}

interface InsightDialogProps {
  insights: Insight[];
  title: string;
  triggerClassName?: string;
}

const getInsightIcon = (type: string, customIcon?: React.ReactNode) => {
  if (customIcon) return customIcon;

  switch (type) {
    case 'success':
      return <CheckCircle className="w-5 h-5 text-green-400" />;
    case 'warning':
      return <AlertTriangle className="w-5 h-5 text-yellow-400" />;
    case 'info':
      return <BarChart3 className="w-5 h-5 text-blue-400" />;
    case 'recommendation':
      return <Target className="w-5 h-5 text-purple-400" />;
    default:
      return <Lightbulb className="w-5 h-5 text-orange-400" />;
  }
};

const getInsightColor = (type: string) => {
  switch (type) {
    case 'success':
      return 'border-green-500/30 bg-green-500/10';
    case 'warning':
      return 'border-yellow-500/30 bg-yellow-500/10';
    case 'info':
      return 'border-blue-500/30 bg-blue-500/10';
    case 'recommendation':
      return 'border-purple-500/30 bg-purple-500/10';
    default:
      return 'border-orange-500/30 bg-orange-500/10';
  }
};

export default function InsightDialog({ insights, title, triggerClassName }: InsightDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Trigger Button */}
      <motion.button
        onClick={() => setIsOpen(true)}
        className={`p-2 bg-gradient-to-r from-purple-500/20 to-blue-500/20 border border-purple-500/30 rounded-lg hover:from-purple-500/30 hover:to-blue-500/30 transition-all duration-300 group ${triggerClassName || ''}`}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        title="View Insights"
      >
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.3 }}
        >
          <Lightbulb className="w-5 h-5 text-purple-400 group-hover:text-purple-300" />
        </motion.div>
      </motion.button>

      {/* Dialog Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
          >
            {/* Dialog Content */}
            <motion.div
              className="bg-zinc-900/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden"
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-white/10">
                <div className="flex items-center space-x-3">
                  <motion.div
                    initial={{ rotate: -90 }}
                    animate={{ rotate: 0 }}
                    transition={{ duration: 0.5, delay: 0.2 }}
                    className="p-2 bg-gradient-to-r from-purple-500/20 to-blue-500/20 rounded-lg"
                  >
                    <Zap className="w-6 h-6 text-purple-400" />
                  </motion.div>
                  <div>
                    <h3 className="text-xl font-semibold text-white">{title}</h3>
                    <p className="text-white/60 text-sm">{insights.length} insights available</p>
                  </div>
                </div>
                <motion.button
                  onClick={() => setIsOpen(false)}
                  className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </div>

              {/* Content */}
              <div className="p-6 space-y-4 max-h-96 overflow-y-auto">
                {insights.map((insight, index) => (
                  <motion.div
                    key={index}
                    className={`p-4 rounded-xl border ${getInsightColor(insight.type)} backdrop-blur-sm`}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                  >
                    <div className="flex items-start space-x-3">
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.3, delay: index * 0.1 + 0.2 }}
                        className="mt-0.5"
                      >
                        {getInsightIcon(insight.type, insight.icon)}
                      </motion.div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="font-semibold text-white">{insight.title}</h4>
                          {insight.metric && (
                            <motion.span
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ duration: 0.3, delay: index * 0.1 + 0.3 }}
                              className="px-2 py-1 bg-white/10 rounded-md text-xs font-medium text-white"
                            >
                              {insight.metric}
                            </motion.span>
                          )}
                        </div>
                        <p className="text-white/80 text-sm leading-relaxed">
                          {insight.description}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Footer */}
              <div className="p-6 border-t border-white/10 bg-zinc-800/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-white/60 text-sm">
                    <TrendingUp className="w-4 h-4" />
                    <span>Insights generated from data analysis</span>
                  </div>
                  <motion.button
                    onClick={() => setIsOpen(false)}
                    className="px-4 py-2 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg hover:from-purple-600 hover:to-blue-600 transition-all duration-300 text-sm font-medium"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    Got it
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}