'use client';

import React from 'react';
import { Team, TeamWithDetails } from '../_types/team.types';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import {
  UserGroupIcon,
  UserIcon,
  PlusIcon,
  EllipsisVerticalIcon
} from '@heroicons/react/24/outline';

interface TeamMembersSectionProps {
  team: Team;
  teamWithDetails: TeamWithDetails | null;
  canManage: boolean;
  userRole: 'representative' | 'member' | null;
}

export function TeamMembersSection({
  team,
  teamWithDetails,
  canManage,
  userRole
}: TeamMembersSectionProps) {
  const { getUser } = useGlobalUserData();

  const representative = getUser(team.teamRepresentative);
  const members = team.teamMembers.map(id => getUser(id)).filter((user): user is NonNullable<typeof user> => Boolean(user));
  const totalMembers = members.length + 1; // +1 for representative
  const onlineMembers = teamWithDetails?.onlineMembersCount || 0;

  return (
    <div className="bg-gradient-to-br from-gray-800/80 to-gray-900/80 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <UserGroupIcon className="w-6 h-6 text-blue-400" />
          <h2 className="text-xl font-bold text-white">Team Members</h2>
          <span className="px-2 py-1 bg-gray-700/50 text-gray-300 rounded-full text-sm">
            {totalMembers}
          </span>
        </div>
        {canManage && (
          <button className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors">
            <PlusIcon className="w-5 h-5 text-gray-400" />
          </button>
        )}
      </div>

      {/* Online Status */}
      <div className="flex items-center gap-2 mb-6 p-3 bg-green-600/10 border border-green-600/20 rounded-lg">
        <div className="w-2 h-2 bg-green-500 rounded-full" />
        <span className="text-green-300 text-sm">
          {onlineMembers} of {totalMembers} members online
        </span>
      </div>

      {/* Representative */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-gray-400 mb-3 flex items-center gap-2">
          <UserIcon className="w-4 h-4" />
          Representative
        </h3>
        {representative && (
          <div className="flex items-center gap-3 p-3 bg-blue-600/10 border border-blue-600/20 rounded-lg">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
              <span className="text-white font-semibold text-sm">
                {representative.name.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1">
              <p className="font-medium text-white">{representative.name}</p>
              <p className="text-sm text-gray-400">{representative.type}</p>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${representative.isOnline ? 'bg-green-500' : 'bg-gray-500'}`} />
              {canManage && (
                <button className="p-1 hover:bg-gray-700/50 rounded">
                  <EllipsisVerticalIcon className="w-4 h-4 text-gray-400" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Members */}
      <div>
        <h3 className="text-sm font-medium text-gray-400 mb-3 flex items-center gap-2">
          <UserGroupIcon className="w-4 h-4" />
          Members ({members.length})
        </h3>
        {members.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <UserGroupIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>No team members yet</p>
            {canManage && (
              <p className="text-sm mt-1">Add members to get started</p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center gap-3 p-3 bg-gray-700/30 hover:bg-gray-700/50 rounded-lg transition-colors"
              >
                <div className="w-8 h-8 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center">
                  <span className="text-white font-semibold text-xs">
                    {member.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1">
                  <p className="font-medium text-white text-sm">{member.name}</p>
                  <p className="text-xs text-gray-400">{member.type}</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${member.isOnline ? 'bg-green-500' : 'bg-gray-500'}`} />
                  {canManage && (
                    <button className="p-1 hover:bg-gray-700/50 rounded">
                      <EllipsisVerticalIcon className="w-4 h-4 text-gray-400" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}