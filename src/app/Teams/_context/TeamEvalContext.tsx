'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Team, EvalConfig } from '../_types/team.types';
import { useTeamsStore } from '../_stores/teams-store';
import { TeamService } from '../_services/team-service';

interface TeamEvalCycle {
  cycleId: string;
  success: number;
  failure: number;
  promptCount: number;
  timestamp: Date;
  teamId: string;
  evaluationType: string;
  evaluationCategory?: string;
  metrics?: {
    averageResponseTime?: number;
    accuracy?: number;
    efficiency?: number;
    customMetrics?: Record<string, number>;
  };
}

interface TeamEvalData {
  teamId: string;
  evalType: string;
  evalCategory?: string;
  evalProvider?: string;
  recentCycles: TeamEvalCycle[];
  totalCycles: number;
  averageSuccess: number;
  averageFailure: number;
  totalPrompts: number;
  lastUpdated: Date;
}

interface TeamEvalContextType {
  teamEvals: Record<string, TeamEvalData[]>; // teamId -> evaluations
  loading: boolean;
  error: string | null;
  selectedTeamId: string | null;
  selectedEvalType: string | null;
  selectedCategory: string | null;
  selectedCycle: string | null;

  // Actions
  setSelectedTeam: (teamId: string | null) => void;
  setSelectedEvalType: (evalType: string | null) => void;
  setSelectedCategory: (category: string | null) => void;
  setSelectedCycle: (cycle: string | null) => void;

  // Data operations
  fetchTeamEvals: (teamId: string) => Promise<void>;
  createTeamEval: (teamId: string, config: EvalConfig) => Promise<void>;
  updateTeamEval: (teamId: string, evalType: string, data: Partial<TeamEvalData>) => Promise<void>;
  runEvaluation: (teamId: string, evalType: string, evalCategory?: string) => Promise<TeamEvalCycle>;

  // Analytics
  getTeamEvalStats: (teamId: string) => {
    totalEvals: number;
    averageSuccess: number;
    totalPrompts: number;
    lastEvaluation: Date | null;
  };

  getTeamEvalComparison: (teamIds: string[], evalType?: string) => Array<{
    teamId: string;
    teamName: string;
    averageSuccess: number;
    totalPrompts: number;
    totalEvals: number;
  }>;

  refreshData: () => Promise<void>;
}

const TeamEvalContext = createContext<TeamEvalContextType | undefined>(undefined);

interface TeamEvalProviderProps {
  children: ReactNode;
}

export function TeamEvalProvider({ children }: TeamEvalProviderProps) {
  const [teamEvals, setTeamEvals] = useState<Record<string, TeamEvalData[]>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [selectedEvalType, setSelectedEvalType] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedCycle, setSelectedCycle] = useState<string | null>(null);

  const { teams } = useTeamsStore();

  // Fetch team evaluations
  const fetchTeamEvals = async (teamId: string) => {
    try {
      setLoading(true);
      setError(null);

      // This would be implemented in TeamService
      const evaluations = await TeamService.getTeamEvaluations(teamId);

      setTeamEvals(prev => ({
        ...prev,
        [teamId]: evaluations
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch team evaluations');
    } finally {
      setLoading(false);
    }
  };

  // Create a new evaluation configuration for a team
  const createTeamEval = async (teamId: string, config: EvalConfig) => {
    try {
      setLoading(true);
      setError(null);

      await TeamService.createTeamEvaluation(teamId, config);

      // Refresh the team's evaluations
      await fetchTeamEvals(teamId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create team evaluation');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Update evaluation data
  const updateTeamEval = async (teamId: string, evalType: string, data: Partial<TeamEvalData>) => {
    try {
      await TeamService.updateTeamEvaluation(teamId, evalType, data);

      // Update local state
      setTeamEvals(prev => ({
        ...prev,
        [teamId]: prev[teamId]?.map(evaluation =>
          evaluation.evalType === evalType
            ? { ...evaluation, ...data }
            : evaluation
        ) || []
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update team evaluation');
      throw err;
    }
  };

  // Run an evaluation cycle
  const runEvaluation = async (teamId: string, evalType: string, evalCategory?: string): Promise<TeamEvalCycle> => {
    try {
      setLoading(true);
      setError(null);

      const result = await TeamService.runTeamEvaluation(teamId, evalType, evalCategory);

      // Update local state with new cycle
      setTeamEvals(prev => ({
        ...prev,
        [teamId]: prev[teamId]?.map(evaluation =>
          evaluation.evalType === evalType
            ? {
                ...evaluation,
                recentCycles: [result, ...evaluation.recentCycles.slice(0, 9)], // Keep last 10
                totalCycles: evaluation.totalCycles + 1,
                lastUpdated: new Date()
              }
            : evaluation
        ) || []
      }));

      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run evaluation');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Get evaluation statistics for a team
  const getTeamEvalStats = (teamId: string) => {
    const evaluations = teamEvals[teamId] || [];

    const totalEvals = evaluations.length;
    const totalSuccesses = evaluations.reduce((sum, ev) => sum + ev.averageSuccess, 0);
    const averageSuccess = totalEvals > 0 ? totalSuccesses / totalEvals : 0;
    const totalPrompts = evaluations.reduce((sum, ev) => sum + ev.totalPrompts, 0);

    const lastEvaluation = evaluations.reduce((latest, ev) => {
      return !latest || ev.lastUpdated > latest ? ev.lastUpdated : latest;
    }, null as Date | null);

    return {
      totalEvals,
      averageSuccess,
      totalPrompts,
      lastEvaluation
    };
  };

  // Compare evaluations across teams
  const getTeamEvalComparison = (teamIds: string[], evalType?: string) => {
    return teamIds.map(teamId => {
      const team = teams.find(t => t.id === teamId);
      const evaluations = teamEvals[teamId] || [];
      const filteredEvals = evalType
        ? evaluations.filter(e => e.evalType === evalType)
        : evaluations;

      const totalEvals = filteredEvals.length;
      const averageSuccess = totalEvals > 0
        ? filteredEvals.reduce((sum, e) => sum + e.averageSuccess, 0) / totalEvals
        : 0;
      const totalPrompts = filteredEvals.reduce((sum, e) => sum + e.totalPrompts, 0);

      return {
        teamId,
        teamName: team?.teamName || 'Unknown Team',
        averageSuccess,
        totalPrompts,
        totalEvals
      };
    }).sort((a, b) => b.averageSuccess - a.averageSuccess);
  };

  // Refresh all data
  const refreshData = async () => {
    if (selectedTeamId) {
      await fetchTeamEvals(selectedTeamId);
    }
  };

  // Auto-fetch when team selection changes
  useEffect(() => {
    if (selectedTeamId) {
      fetchTeamEvals(selectedTeamId);
    }
  }, [selectedTeamId]);

  const value: TeamEvalContextType = {
    teamEvals,
    loading,
    error,
    selectedTeamId,
    selectedEvalType,
    selectedCategory,
    selectedCycle,

    setSelectedTeam: setSelectedTeamId,
    setSelectedEvalType,
    setSelectedCategory,
    setSelectedCycle,

    fetchTeamEvals,
    createTeamEval,
    updateTeamEval,
    runEvaluation,

    getTeamEvalStats,
    getTeamEvalComparison,

    refreshData
  };

  return (
    <TeamEvalContext.Provider value={value}>
      {children}
    </TeamEvalContext.Provider>
  );
}

export function useTeamEvalContext(): TeamEvalContextType {
  const context = useContext(TeamEvalContext);
  if (context === undefined) {
    throw new Error('useTeamEvalContext must be used within a TeamEvalProvider');
  }
  return context;
}