'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTeamWithUserContext, useTeamWithDetails } from '../_hooks/useTeams';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { useTeamsStore } from '../_stores/teams-store';
import { TeamHeader } from '../_components/TeamHeader';
import { TeamMembersSection } from '../_components/TeamMembersSection';
import { TeamStatsSection } from '../_components/TeamStatsSection';
import { TeamDetailsSection } from '../_components/TeamDetailsSection';
import { EditTeamModal } from '../_components/EditTeamModal';
import { TeamDetailsSkeleton } from '../_components/TeamDetailsSkeleton';
import {
  ArrowLeftIcon,
  PencilIcon,
  TrashIcon,
  EllipsisVerticalIcon
} from '@heroicons/react/24/outline';

export default function TeamDetailPage() {
  const params = useParams();
  const router = useRouter();
  const teamId = params.teamId as string;

  const [showEditModal, setShowEditModal] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);

  const { userProfiles } = useGlobalUserData();
  const { subscribeToTeam, unsubscribeFromTeam } = useTeamsStore();

  const {
    team,
    isLoading,
    error,
    userRole,
    canEdit,
    canManage,
    canDelete
  } = useTeamWithUserContext(teamId);

  const { data: teamWithDetails } = useTeamWithDetails(teamId);

  // Set up real-time subscription
  useEffect(() => {
    if (teamId) {
      subscribeToTeam(teamId);
    }

    return () => {
      if (teamId) {
        unsubscribeFromTeam(teamId);
      }
    };
  }, [teamId, subscribeToTeam, unsubscribeFromTeam]);

  if (isLoading) {
    return <TeamDetailsSkeleton />;
  }

  if (error || !team) {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="container mx-auto px-6 py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="text-red-500 text-6xl mb-4">❌</div>
              <h2 className="text-2xl font-bold mb-2">Team Not Found</h2>
              <p className="text-zinc-400 mb-4">
                {error?.message || 'The team you are looking for does not exist or you do not have permission to view it.'}
              </p>
              <div className="flex gap-4 justify-center">
                <button
                  onClick={() => router.back()}
                  className="flex items-center gap-2 px-6 py-3 bg-zinc-800/60 hover:bg-zinc-700/60 rounded-lg font-medium transition-colors"
                >
                  <ArrowLeftIcon className="w-5 h-5" />
                  Go Back
                </button>
                <button
                  onClick={() => router.push('/teams')}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors"
                >
                  View All Teams
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto px-6 py-8">
        {/* Navigation */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-800/60 hover:bg-zinc-700/60 rounded-lg font-medium transition-colors"
          >
            <ArrowLeftIcon className="w-5 h-5" />
            Back
          </button>

          {/* Actions Menu */}
          {(canEdit || canDelete) && (
            <div className="relative">
              <button
                onClick={() => setShowOptionsMenu(!showOptionsMenu)}
                className="p-2 bg-zinc-800/60 hover:bg-zinc-700/60 rounded-lg transition-colors"
              >
                <EllipsisVerticalIcon className="w-6 h-6" />
              </button>

              {showOptionsMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 bg-zinc-800/90 backdrop-blur-xl border border-white/10 rounded-lg shadow-xl z-10">
                  {canEdit && (
                    <button
                      onClick={() => {
                        setShowEditModal(true);
                        setShowOptionsMenu(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-zinc-700/50 text-white flex items-center gap-2 transition-colors"
                    >
                      <PencilIcon className="w-4 h-4" />
                      Edit Team
                    </button>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => {
                        // TODO: Implement delete confirmation
                        setShowOptionsMenu(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-zinc-700/50 text-red-400 flex items-center gap-2 transition-colors"
                    >
                      <TrashIcon className="w-4 h-4" />
                      Delete Team
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Team Header */}
        <TeamHeader team={team} userRole={userRole} />

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-8">
          {/* Left Column - Team Details */}
          <div className="lg:col-span-2 space-y-8">
            <TeamDetailsSection team={team} />

            {/* Team Stats */}
            {teamWithDetails?.stats && (
              <TeamStatsSection
                team={team}
                stats={teamWithDetails.stats}
                canManage={canManage}
              />
            )}
          </div>

          {/* Right Column - Team Members */}
          <div className="lg:col-span-1">
            <TeamMembersSection
              team={team}
              teamWithDetails={teamWithDetails}
              canManage={canManage}
              userRole={userRole}
            />
          </div>
        </div>

        {/* Edit Team Modal */}
        {showEditModal && canEdit && (
          <EditTeamModal
            isOpen={showEditModal}
            onClose={() => setShowEditModal(false)}
            team={team}
          />
        )}
      </div>
    </div>
  );
}