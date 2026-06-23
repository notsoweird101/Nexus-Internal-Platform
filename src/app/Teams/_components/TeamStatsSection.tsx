'use client';

import React from 'react';
import { Team, TeamStats } from '../_types/team.types';
import {
  ChartBarIcon,
  ClockIcon,
  TrophyIcon,
  ArrowTrendingUpIcon,
  CalendarDaysIcon
} from '@heroicons/react/24/outline';

interface TeamStatsSectionProps {
  team: Team;
  stats: TeamStats;
  canManage: boolean;
}

export function TeamStatsSection({ team, stats, canManage }: TeamStatsSectionProps) {
  return (
    <div className="bg-gradient-to-br from-gray-800/80 to-gray-900/80 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <ChartBarIcon className="w-6 h-6 text-green-400" />
          <h2 className="text-xl font-bold text-white">Team Statistics</h2>
        </div>
        {canManage && (
          <span className="text-xs text-gray-400">
            Last updated: {stats.lastUpdated ? 'Recently' : 'Never'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Daily Production */}
        <div className="bg-green-600/10 border border-green-600/20 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <CalendarDaysIcon className="w-5 h-5 text-green-400" />
            <span className="text-sm text-green-400 font-medium">Today</span>
          </div>
          <p className="text-2xl font-bold text-white">{team.todayCurrentProduction || 0}</p>
          <p className="text-xs text-gray-400 mt-1">Current Production</p>
        </div>

        {/* Daily Average */}
        <div className="bg-blue-600/10 border border-blue-600/20 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <ArrowTrendingUpIcon className="w-5 h-5 text-blue-400" />
            <span className="text-sm text-blue-400 font-medium">Average</span>
          </div>
          <p className="text-2xl font-bold text-white">{team.dailyAverageProduction || 0}</p>
          <p className="text-xs text-gray-400 mt-1">Daily Production</p>
        </div>

        {/* Production Time */}
        <div className="bg-purple-600/10 border border-purple-600/20 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <ClockIcon className="w-5 h-5 text-purple-400" />
            <span className="text-sm text-purple-400 font-medium">Time</span>
          </div>
          <p className="text-2xl font-bold text-white">
            {team.dailyAverageProductionTime || 0}h
          </p>
          <p className="text-xs text-gray-400 mt-1">Avg Daily Time</p>
        </div>

        {/* Weekly Production */}
        <div className="bg-orange-600/10 border border-orange-600/20 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <ChartBarIcon className="w-5 h-5 text-orange-400" />
            <span className="text-sm text-orange-400 font-medium">Weekly</span>
          </div>
          <p className="text-2xl font-bold text-white">{stats.weeklyProduction || 0}</p>
          <p className="text-xs text-gray-400 mt-1">Production</p>
        </div>

        {/* Monthly Production */}
        <div className="bg-pink-600/10 border border-pink-600/20 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrophyIcon className="w-5 h-5 text-pink-400" />
            <span className="text-sm text-pink-400 font-medium">Monthly</span>
          </div>
          <p className="text-2xl font-bold text-white">{stats.monthlyProduction || 0}</p>
          <p className="text-xs text-gray-400 mt-1">Production</p>
        </div>

        {/* Team Members */}
        <div className="bg-gray-600/10 border border-gray-600/20 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm text-gray-400 font-medium">Members</span>
          </div>
          <p className="text-2xl font-bold text-white">{stats.totalMembers}</p>
          <p className="text-xs text-green-400 mt-1">
            {stats.activeMembers} active
          </p>
        </div>
      </div>

      {/* Performance Leaders */}
      {(team.mostProductiveMember || team.leastProductiveMember) && (
        <div className="mt-6 pt-6 border-t border-gray-700/50">
          <h3 className="text-lg font-semibold text-white mb-4">Performance</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {team.mostProductiveMember && (
              <div className="flex items-center gap-3 p-3 bg-green-600/10 border border-green-600/20 rounded-lg">
                <TrophyIcon className="w-6 h-6 text-green-400" />
                <div>
                  <p className="text-sm text-green-400">Most Productive</p>
                  <p className="font-medium text-white">Member #{team.mostProductiveMember.slice(-4)}</p>
                </div>
              </div>
            )}
            {team.leastProductiveMember && (
              <div className="flex items-center gap-3 p-3 bg-orange-600/10 border border-orange-600/20 rounded-lg">
                <ArrowTrendingUpIcon className="w-6 h-6 text-orange-400" />
                <div>
                  <p className="text-sm text-orange-400">Needs Support</p>
                  <p className="font-medium text-white">Member #{team.leastProductiveMember.slice(-4)}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}