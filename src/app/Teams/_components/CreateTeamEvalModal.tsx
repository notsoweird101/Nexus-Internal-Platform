'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Play, Settings, CheckCircle } from 'lucide-react';
import { EvalConfig } from '../_types/team.types';
import { Button } from '@/app/components/ui/Button';

interface CreateTeamEvalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (config: EvalConfig) => Promise<void>;
  teamId: string;
  teamName: string;
  isLoading?: boolean;
}

export function CreateTeamEvalModal({
  isOpen,
  onClose,
  onSubmit,
  teamId,
  teamName,
  isLoading = false
}: CreateTeamEvalModalProps) {
  const [config, setConfig] = useState<EvalConfig>({
    evalType: '',
    evalCategory: '',
    evalProvider: '',
    includeAllSubItems: false
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const evalTypeSuggestions = [
    'Performance Tests',
    'Quality Assurance',
    'Code Review',
    'Task Completion',
    'Communication Skills',
    'Collaboration Metrics',
    'Response Time Analysis',
    'Accuracy Assessment'
  ];

  const categorySuggestions = [
    'technical-skills',
    'soft-skills',
    'productivity',
    'quality-metrics',
    'team-dynamics',
    'project-delivery',
    'innovation-index',
    'customer-satisfaction'
  ];

  const providerSuggestions = [
    'internal-metrics',
    'peer-review',
    'manager-assessment',
    'client-feedback',
    'automated-tools',
    'performance-data',
    'custom-evaluator'
  ];

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!config.evalType.trim()) {
      newErrors.evalType = 'Evaluation type is required';
    }

    if (!config.evalCategory.trim()) {
      newErrors.evalCategory = 'Category is required';
    }

    if (!config.evalProvider.trim()) {
      newErrors.evalProvider = 'Provider is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      await onSubmit(config);
      // Reset form
      setConfig({
        evalType: '',
        evalCategory: '',
        evalProvider: '',
        includeAllSubItems: false
      });
      setErrors({});
    } catch (error) {
      console.error('Error creating evaluation:', error);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-zinc-900/95 backdrop-blur-xl border border-white/10 rounded-2xl w-full max-w-lg"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-white/10">
            <div>
              <h2 className="text-xl font-semibold text-white">
                Create Team Evaluation
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Set up evaluation tracking for {teamName}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-zinc-800/50 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-zinc-400" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Evaluation Type */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                Evaluation Type *
              </label>
              <input
                type="text"
                value={config.evalType}
                onChange={(e) => setConfig({ ...config, evalType: e.target.value })}
                className={`w-full px-4 py-3 bg-zinc-800/50 border rounded-lg text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-colors ${
                  errors.evalType ? 'border-red-500/50' : 'border-white/10'
                }`}
                placeholder="e.g. Performance Tests"
                list="evalTypes"
              />
              <datalist id="evalTypes">
                {evalTypeSuggestions.map((suggestion, index) => (
                  <option key={index} value={suggestion} />
                ))}
              </datalist>
              {errors.evalType && (
                <p className="text-red-400 text-sm mt-2">{errors.evalType}</p>
              )}
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                Category *
              </label>
              <input
                type="text"
                value={config.evalCategory}
                onChange={(e) => setConfig({ ...config, evalCategory: e.target.value })}
                className={`w-full px-4 py-3 bg-zinc-800/50 border rounded-lg text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-colors ${
                  errors.evalCategory ? 'border-red-500/50' : 'border-white/10'
                }`}
                placeholder="e.g. technical-skills"
                list="categories"
              />
              <datalist id="categories">
                {categorySuggestions.map((suggestion, index) => (
                  <option key={index} value={suggestion} />
                ))}
              </datalist>
              {errors.evalCategory && (
                <p className="text-red-400 text-sm mt-2">{errors.evalCategory}</p>
              )}
            </div>

            {/* Provider */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                Evaluation Provider *
              </label>
              <input
                type="text"
                value={config.evalProvider}
                onChange={(e) => setConfig({ ...config, evalProvider: e.target.value })}
                className={`w-full px-4 py-3 bg-zinc-800/50 border rounded-lg text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-colors ${
                  errors.evalProvider ? 'border-red-500/50' : 'border-white/10'
                }`}
                placeholder="e.g. internal-metrics"
                list="providers"
              />
              <datalist id="providers">
                {providerSuggestions.map((suggestion, index) => (
                  <option key={index} value={suggestion} />
                ))}
              </datalist>
              {errors.evalProvider && (
                <p className="text-red-400 text-sm mt-2">{errors.evalProvider}</p>
              )}
            </div>

            {/* Options */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="includeAllSubItems"
                  checked={config.includeAllSubItems}
                  onChange={(e) => setConfig({ ...config, includeAllSubItems: e.target.checked })}
                  className="w-4 h-4 rounded border-white/20 bg-zinc-800 text-blue-500 focus:ring-blue-500/50 focus:ring-2"
                />
                <label htmlFor="includeAllSubItems" className="text-sm text-zinc-300">
                  Include all sub-categories in evaluation
                </label>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={onClose}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={isLoading}
                disabled={isLoading}
                className="flex-1"
              >
                {!isLoading && <CheckCircle className="w-4 h-4 mr-2" />}
                Create Evaluation
              </Button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}