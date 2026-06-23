'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Team } from '../_types/team.types';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { useTeamWithDetails } from '../_hooks/useTeams';
import {
  UserGroupIcon,
  UserIcon,
  ClockIcon,
  ChartBarIcon,
  CheckBadgeIcon
} from '@heroicons/react/24/outline';
import { Badge } from '@/app/components/ui/Badge';

interface TeamCardProps {
  team: Team;
}

export function TeamCard({ team }: TeamCardProps) {
  const { userProfiles } = useGlobalUserData();
  const { data: teamWithDetails } = useTeamWithDetails(team.id);

  const representative = userProfiles[team.teamRepresentative];
  const totalMembers = team.teamMembers.length + 1; // +1 for representative
  const onlineMembers = teamWithDetails?.onlineMembersCount || 0;

  return (
    <motion.div
      whileHover={{
        scale: 1.02,
        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(59, 130, 246, 0.1)"
      }}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 20
      }}
    >
      <Link href={`/teams/${team.id}`}>
        <div className="group relative bg-zinc-900/30 backdrop-blur-2xl border border-white/10 rounded-xl p-6 cursor-pointer transition-all duration-300 hover:bg-zinc-800/40 hover:border-blue-500/20 transform-gpu">

        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-white group-hover:text-blue-400 transition-colors line-clamp-2">
              {team.teamName}
            </h3>
            <p className="text-sm text-zinc-400 mt-1 line-clamp-2">
              {team.teamDescription}
            </p>
          </div>

          {/* Status indicator with icon */}
          <div className="flex items-center">
            <Badge
              variant={team.isActive ? "success" : "error"}
              size="sm"
              className="flex items-center gap-1"
            >
              {team.isActive && <CheckBadgeIcon className="w-3 h-3" />}
              {team.isActive ? "Active" : "Inactive"}
            </Badge>
          </div>
        </div>

        {/* Representative */}
        <div className="flex items-center gap-2 mb-4">
          <UserIcon className="w-4 h-4 text-zinc-500" />
          <span className="text-sm text-zinc-300">
            {representative?.name || 'Unknown Representative'}
          </span>
          <span className="text-xs text-zinc-500 ml-auto">
            {representative?.type}
          </span>
        </div>

        {/* Stats Row */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <UserGroupIcon className="w-4 h-4 text-blue-400" />
            <span className="text-sm text-zinc-300">
              {totalMembers} member{totalMembers !== 1 ? 's' : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-xs text-zinc-400">
                {onlineMembers} online
              </span>
            </div>
          </div>
        </div>

        {/* Production Stats (if available) */}
        {(team.dailyAverageProduction !== undefined || team.todayCurrentProduction !== undefined) && (
          <div className="border-t border-white/10 pt-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              {team.dailyAverageProduction !== undefined && (
                <div className="flex items-center gap-2">
                  <ChartBarIcon className="w-4 h-4 text-green-400" />
                  <div>
                    <p className="text-xs text-zinc-500">Avg Daily</p>
                    <p className="text-sm font-medium text-white">{team.dailyAverageProduction}</p>
                  </div>
                </div>
              )}

              {team.todayCurrentProduction !== undefined && (
                <div className="flex items-center gap-2">
                  <ClockIcon className="w-4 h-4 text-blue-400" />
                  <div>
                    <p className="text-xs text-zinc-500">Today</p>
                    <p className="text-sm font-medium text-white">{team.todayCurrentProduction}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tags/Boards */}
        {team.boards && team.boards.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-4">
            {team.boards.slice(0, 3).map((board, index) => (
              <Badge
                key={index}
                variant="info"
                size="sm"
              >
                {board}
              </Badge>
            ))}
            {team.boards.length > 3 && (
              <Badge
                variant="default"
                size="sm"
              >
                +{team.boards.length - 3} more
              </Badge>
            )}
          </div>
        )}

        {/* Subtle gradient overlay on hover */}
        <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-blue-500/0 via-transparent to-purple-500/0 group-hover:from-blue-500/5 group-hover:to-purple-500/5 transition-all duration-500 pointer-events-none" />
        </div>
      </Link>
    </motion.div>
  );
}