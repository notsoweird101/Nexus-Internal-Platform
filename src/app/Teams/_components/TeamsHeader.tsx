'use client';

import React from 'react';
import { PlusIcon, UserGroupIcon, StarIcon, UsersIcon } from '@heroicons/react/24/outline';

interface TeamsHeaderProps {
  totalTeams: number;
  userTeamsCount: number;
  teamsAsRepresentative: number;
  teamsAsMember: number;
  canCreateTeam: boolean;
  onCreateTeam: () => void;
}

export function TeamsHeader({
  totalTeams,
  userTeamsCount,
  teamsAsRepresentative,
  teamsAsMember,
  canCreateTeam,
  onCreateTeam
}: TeamsHeaderProps) {
  return (
    <div className="mb-8">
      {/* Title and Create Button */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            Teams
          </h1>
          <p className="text-gray-400 mt-2">
            Manage and collaborate with your teams
          </p>
        </div>

        {canCreateTeam && (
          <button
            onClick={onCreateTeam}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 rounded-lg font-medium transition-all transform hover:scale-105 shadow-lg"
          >
            <PlusIcon className="w-5 h-5" />
            Create Team
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-blue-900/30 to-blue-800/30 backdrop-blur-sm border border-blue-700/50 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600/20 rounded-lg">
              <UserGroupIcon className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Total Teams</p>
              <p className="text-2xl font-bold text-white">{totalTeams}</p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-green-900/30 to-green-800/30 backdrop-blur-sm border border-green-700/50 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-600/20 rounded-lg">
              <UsersIcon className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Your Teams</p>
              <p className="text-2xl font-bold text-white">{userTeamsCount}</p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-900/30 to-purple-800/30 backdrop-blur-sm border border-purple-700/50 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-600/20 rounded-lg">
              <StarIcon className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">As Representative</p>
              <p className="text-2xl font-bold text-white">{teamsAsRepresentative}</p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-orange-900/30 to-orange-800/30 backdrop-blur-sm border border-orange-700/50 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-600/20 rounded-lg">
              <UserGroupIcon className="w-6 h-6 text-orange-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">As Member</p>
              <p className="text-2xl font-bold text-white">{teamsAsMember}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}