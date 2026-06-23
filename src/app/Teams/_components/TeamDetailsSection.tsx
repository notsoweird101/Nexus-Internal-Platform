'use client';

import React from 'react';
import { Team } from '../_types/team.types';
import {
  InformationCircleIcon,
  TagIcon,
  CalendarIcon,
  CheckCircleIcon,
  XCircleIcon
} from '@heroicons/react/24/outline';

interface TeamDetailsSectionProps {
  team: Team;
}

export function TeamDetailsSection({ team }: TeamDetailsSectionProps) {
  return (
    <div className="bg-gradient-to-br from-gray-800/80 to-gray-900/80 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
      <div className="flex items-center gap-3 mb-6">
        <InformationCircleIcon className="w-6 h-6 text-blue-400" />
        <h2 className="text-xl font-bold text-white">Team Details</h2>
      </div>

      <div className="space-y-6">
        {/* Description */}
        <div>
          <h3 className="text-sm font-medium text-gray-400 mb-2">Description</h3>
          <p className="text-gray-300 leading-relaxed">{team.teamDescription}</p>
        </div>

        {/* Team Settings */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-medium text-gray-400 mb-3">Settings</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {team.allowedTeamEvaluation ? (
                  <CheckCircleIcon className="w-5 h-5 text-green-500" />
                ) : (
                  <XCircleIcon className="w-5 h-5 text-red-500" />
                )}
                <span className="text-gray-300">Team Evaluation</span>
              </div>

              <div className="flex items-center gap-3">
                {team.isActive ? (
                  <CheckCircleIcon className="w-5 h-5 text-green-500" />
                ) : (
                  <XCircleIcon className="w-5 h-5 text-red-500" />
                )}
                <span className="text-gray-300">Active Status</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium text-gray-400 mb-3">Timeline</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <CalendarIcon className="w-5 h-5 text-blue-400" />
                <div>
                  <p className="text-sm text-gray-400">Created</p>
                  <p className="text-gray-300">
                    {team.createdAt instanceof Date
                      ? team.createdAt.toLocaleDateString()
                      : 'Unknown'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <CalendarIcon className="w-5 h-5 text-green-400" />
                <div>
                  <p className="text-sm text-gray-400">Last Updated</p>
                  <p className="text-gray-300">
                    {team.updatedAt instanceof Date
                      ? team.updatedAt.toLocaleDateString()
                      : 'Unknown'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Boards/Projects */}
        {team.boards && team.boards.length > 0 && (
          <div>
            <h3 className="text-sm font-medium text-gray-400 mb-3 flex items-center gap-2">
              <TagIcon className="w-4 h-4" />
              Associated Boards ({team.boards.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {team.boards.map((board, index) => (
                <span
                  key={index}
                  className="px-3 py-1.5 bg-blue-600/20 text-blue-300 rounded-full text-sm border border-blue-600/30"
                >
                  {board}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Metadata */}
        {team.metadata && (
          <div>
            <h3 className="text-sm font-medium text-gray-400 mb-3">Additional Info</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {team.metadata.priority && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-400">Priority:</span>
                  <span
                    className={`px-2 py-1 rounded-full text-xs ${
                      team.metadata.priority === 'high'
                        ? 'bg-red-600/20 text-red-300'
                        : team.metadata.priority === 'medium'
                        ? 'bg-yellow-600/20 text-yellow-300'
                        : 'bg-green-600/20 text-green-300'
                    }`}
                  >
                    {team.metadata.priority.charAt(0).toUpperCase() + team.metadata.priority.slice(1)}
                  </span>
                </div>
              )}

              {team.metadata.tags && team.metadata.tags.length > 0 && (
                <div className="md:col-span-2">
                  <span className="text-sm text-gray-400 mr-2">Tags:</span>
                  <div className="inline-flex flex-wrap gap-1">
                    {team.metadata.tags.map((tag, index) => (
                      <span
                        key={index}
                        className="px-2 py-0.5 bg-gray-600/30 text-gray-300 rounded text-xs"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}