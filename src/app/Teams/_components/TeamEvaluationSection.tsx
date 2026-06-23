'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Plus,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Activity,
  Clock,
  Target,
  Settings,
  Trash2
} from 'lucide-react';
import { Team, EvalConfig } from '../_types/team.types';
import { useTeamEvalContext } from '../_context/TeamEvalContext';
import { CreateTeamEvalModal } from './CreateTeamEvalModal';
import { Button } from '../../components/ui/Button';

interface TeamEvaluationSectionProps {
  team: Team;
  canManage: boolean;
}

export function TeamEvaluationSection({ team, canManage }: TeamEvaluationSectionProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [runningEval, setRunningEval] = useState<string | null>(null);

  const {
    teamEvals,
    loading,
    error,
    createTeamEval,
    runEvaluation,
    getTeamEvalStats
  } = useTeamEvalContext();

  const evaluations = teamEvals[team.id] || [];
  const stats = getTeamEvalStats(team.id);

  const handleCreateEvaluation = async (config: EvalConfig) => {
    try {
      await createTeamEval(team.id, config);
      setShowCreateModal(false);
    } catch (error) {
      console.error('Failed to create evaluation:', error);
    }
  };

  const handleRunEvaluation = async (evalType: string, evalCategory?: string) => {
    try {
      setRunningEval(evalType);
      await runEvaluation(team.id, evalType, evalCategory);
    } catch (error) {
      console.error('Failed to run evaluation:', error);
    } finally {
      setRunningEval(null);
    }
  };

  if (!team.allowedTeamEvaluation && !canManage) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="bg-zinc-900/30 backdrop-blur-2xl border border-white/10 rounded-2xl p-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-600/20 rounded-lg">
            <BarChart3 className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">Team Evaluations</h3>
            <p className="text-sm text-zinc-400">
              Performance tracking and analytics
            </p>
          </div>
        </div>

        {canManage && (
          <Button
            onClick={() => setShowCreateModal(true)}
            variant="primary"
            className="bg-purple-600 hover:bg-purple-700 border-purple-600"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Evaluation
          </Button>
        )}
      </div>

      {/* Overview Stats */}
      {stats.totalEvals > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-zinc-800/30 border border-white/5 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Target className="w-4 h-4 text-green-400" />
              <span className="text-xs text-zinc-400">Success Rate</span>
            </div>
            <div className="text-xl font-bold text-white">
              {stats.averageSuccess.toFixed(1)}%
            </div>
          </div>

          <div className="bg-zinc-800/30 border border-white/5 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-blue-400" />
              <span className="text-xs text-zinc-400">Total Evaluations</span>
            </div>
            <div className="text-xl font-bold text-white">
              {stats.totalEvals}
            </div>
          </div>

          <div className="bg-zinc-800/30 border border-white/5 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="w-4 h-4 text-purple-400" />
              <span className="text-xs text-zinc-400">Total Prompts</span>
            </div>
            <div className="text-xl font-bold text-white">
              {stats.totalPrompts.toLocaleString()}
            </div>
          </div>

          <div className="bg-zinc-800/30 border border-white/5 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4 text-orange-400" />
              <span className="text-xs text-zinc-400">Last Run</span>
            </div>
            <div className="text-sm font-medium text-white">
              {stats.lastEvaluation
                ? stats.lastEvaluation.toLocaleDateString()
                : 'Never'}
            </div>
          </div>
        </div>
      )}

      {/* Evaluations List */}
      {evaluations.length > 0 ? (
        <div className="space-y-4">
          <h4 className="text-sm font-medium text-zinc-300">Active Evaluations</h4>

          {evaluations.map((evaluation: any, index) => {
            const latestCycle = evaluation.recentCycles?.[0];
            const isRunning = runningEval === evaluation.evalType;

            return (
              <motion.div
                key={evaluation.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-zinc-800/20 border border-white/5 rounded-lg p-4"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-600/20 rounded">
                      <Settings className="w-4 h-4 text-purple-400" />
                    </div>
                    <div>
                      <h5 className="font-medium text-white">
                        {evaluation.evalType}
                      </h5>
                      <p className="text-xs text-zinc-400">
                        {evaluation.evalCategory} • {evaluation.evalProvider}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRunEvaluation(evaluation.evalType, evaluation.evalCategory)}
                      disabled={isRunning || loading}
                      className="flex items-center gap-2 px-3 py-1.5 bg-green-600/20 hover:bg-green-600/30 border border-green-500/20 rounded text-green-300 text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      {isRunning ? (
                        <>
                          <div className="w-3 h-3 border border-green-300/30 border-t-green-300 rounded-full animate-spin" />
                          Running...
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" />
                          Run
                        </>
                      )}
                    </button>

                    {canManage && (
                      <button className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-red-600/10 rounded transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Latest Results */}
                {latestCycle && (
                  <div className="grid grid-cols-3 gap-4 pt-3 border-t border-white/5">
                    <div className="text-center">
                      <div className="text-lg font-semibold text-green-400">
                        {latestCycle.success}%
                      </div>
                      <div className="text-xs text-zinc-500">Success</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg font-semibold text-white">
                        {latestCycle.promptCount}
                      </div>
                      <div className="text-xs text-zinc-500">Prompts</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg font-semibold text-blue-400">
                        {latestCycle.metrics?.efficiency || 0}%
                      </div>
                      <div className="text-xs text-zinc-500">Efficiency</div>
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-8">
          <div className="p-4 bg-zinc-800/20 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
            <BarChart3 className="w-8 h-8 text-zinc-500" />
          </div>
          <h4 className="text-lg font-medium text-zinc-300 mb-2">
            No Evaluations Yet
          </h4>
          <p className="text-sm text-zinc-500 mb-4">
            Set up team evaluations to track performance and improvement over time.
          </p>
          {canManage && (
            <Button
              onClick={() => setShowCreateModal(true)}
              variant="primary"
              className="bg-purple-600 hover:bg-purple-700 border-purple-600"
            >
              Create First Evaluation
            </Button>
          )}
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-600/10 border border-red-500/20 rounded-lg p-4 text-red-300">
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Create Modal */}
      <CreateTeamEvalModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateEvaluation}
        teamId={team.id}
        teamName={team.teamName}
        isLoading={loading}
      />
    </motion.div>
  );
}