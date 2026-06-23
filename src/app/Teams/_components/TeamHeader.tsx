'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Team } from '../_types/team.types';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import {
  UserIcon,
  StarIcon,
  CalendarIcon,
  CheckBadgeIcon
} from '@heroicons/react/24/outline';
import { Badge } from '@/app/components/ui/Badge';

interface TeamHeaderProps {
  team: Team;
  userRole: 'representative' | 'member' | null;
}

export function TeamHeader({ team, userRole }: TeamHeaderProps) {
  const { getUser } = useGlobalUserData();
  const representative = getUser(team.teamRepresentative);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="bg-zinc-900/30 backdrop-blur-2xl border border-white/10 rounded-2xl p-8"
    >
      <div className="flex items-start justify-between mb-6">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold text-white">{team.teamName}</h1>
            <div className="flex items-center gap-2">
              <Badge
                variant={team.isActive ? "success" : "error"}
                className="flex items-center gap-1"
              >
                {team.isActive && <CheckBadgeIcon className="w-4 h-4" />}
                {team.isActive ? "Active" : "Inactive"}
              </Badge>

              {userRole && (
                <Badge
                  variant="info"
                  className="flex items-center gap-1"
                >
                  {userRole === 'representative' ? (
                    <>
                      <StarIcon className="w-4 h-4" />
                      Representative
                    </>
                  ) : (
                    <>
                      <UserIcon className="w-4 h-4" />
                      Member
                    </>
                  )}
                </Badge>
              )}
            </div>
          </div>
          <p className="text-zinc-400 text-lg mb-4">{team.teamDescription}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h3 className="text-sm font-medium text-zinc-500 mb-2">Team Representative</h3>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
              <UserIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-medium text-white">{representative?.name || 'Unknown'}</p>
              <p className="text-sm text-zinc-400">{representative?.type}</p>
            </div>
            <div className={`w-2 h-2 rounded-full ${representative?.isOnline ? 'bg-green-500' : 'bg-zinc-500'}`} />
          </div>
        </div>

        <div>
          <h3 className="text-sm font-medium text-zinc-500 mb-2">Created</h3>
          <div className="flex items-center gap-2 text-zinc-300">
            <CalendarIcon className="w-5 h-5" />
            <span>
              {team.createdAt instanceof Date
                ? team.createdAt.toLocaleDateString()
                : 'Unknown'}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}