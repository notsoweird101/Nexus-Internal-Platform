'use client';

import React, { useState, useMemo } from 'react';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { TeamSearchFilters, TEAM_REPRESENTATIVE_TYPES } from '../_types/team.types';
import {
  MagnifyingGlassIcon,
  FunnelIcon,
  XMarkIcon,
  UserIcon,
  AdjustmentsHorizontalIcon
} from '@heroicons/react/24/outline';

interface TeamsSearchProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  filters: TeamSearchFilters;
  onFiltersChange: (filters: TeamSearchFilters) => void;
}

export function TeamsSearch({
  searchQuery,
  onSearchChange,
  filters,
  onFiltersChange
}: TeamsSearchProps) {
  const [showFilters, setShowFilters] = useState(false);
  const { getAllUsers } = useGlobalUserData();

  // Get potential team representatives
  const teamRepresentatives = useMemo(() => {
    const allUsers = getAllUsers();
    return allUsers.filter(user => TEAM_REPRESENTATIVE_TYPES.includes(user.type));
  }, [getAllUsers]);

  const activeFiltersCount = Object.keys(filters).filter(key =>
    filters[key as keyof TeamSearchFilters] !== undefined &&
    filters[key as keyof TeamSearchFilters] !== null
  ).length;

  const handleFilterChange = (key: keyof TeamSearchFilters, value: any) => {
    onFiltersChange({
      ...filters,
      [key]: value === '' ? undefined : value
    });
  };

  const clearFilters = () => {
    onFiltersChange({});
    setShowFilters(false);
  };

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="relative">
        <MagnifyingGlassIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Search teams by name, description, representative, or members..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-12 pr-12 py-4 bg-gray-800/60 backdrop-blur-sm border border-gray-700/50 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-transparent transition-all"
        />

        {/* Filter Toggle Button */}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`absolute right-4 top-1/2 transform -translate-y-1/2 p-2 rounded-lg transition-all ${
            showFilters || activeFiltersCount > 0
              ? 'bg-blue-600 text-white'
              : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
          }`}
        >
          <div className="relative">
            <FunnelIcon className="w-5 h-5" />
            {activeFiltersCount > 0 && (
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full text-xs flex items-center justify-center text-white">
                {activeFiltersCount}
              </span>
            )}
          </div>
        </button>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="bg-gray-800/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <AdjustmentsHorizontalIcon className="w-5 h-5" />
              Filters
            </h3>
            {activeFiltersCount > 0 && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 px-3 py-1.5 bg-red-600/20 text-red-400 rounded-lg text-sm hover:bg-red-600/30 transition-colors"
              >
                <XMarkIcon className="w-4 h-4" />
                Clear All
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Team Representative Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                <UserIcon className="w-4 h-4 inline mr-1" />
                Team Representative
              </label>
              <select
                value={filters.representativeId || ''}
                onChange={(e) => handleFilterChange('representativeId', e.target.value)}
                className="w-full px-3 py-2 bg-gray-700/60 border border-gray-600/50 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-transparent"
              >
                <option value="">All Representatives</option>
                {teamRepresentatives.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} ({user.type})
                  </option>
                ))}
              </select>
            </div>

            {/* Active Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Status
              </label>
              <select
                value={filters.isActive === undefined ? '' : filters.isActive.toString()}
                onChange={(e) => handleFilterChange('isActive', e.target.value === '' ? undefined : e.target.value === 'true')}
                className="w-full px-3 py-2 bg-gray-700/60 border border-gray-600/50 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-transparent"
              >
                <option value="">All Teams</option>
                <option value="true">Active Teams</option>
                <option value="false">Inactive Teams</option>
              </select>
            </div>

            {/* Team Size Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Team Size
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Min"
                  min="1"
                  value={filters.minMembers || ''}
                  onChange={(e) => handleFilterChange('minMembers', e.target.value ? parseInt(e.target.value) : undefined)}
                  className="px-3 py-2 bg-gray-700/60 border border-gray-600/50 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-transparent"
                />
                <input
                  type="number"
                  placeholder="Max"
                  min="1"
                  value={filters.maxMembers || ''}
                  onChange={(e) => handleFilterChange('maxMembers', e.target.value ? parseInt(e.target.value) : undefined)}
                  className="px-3 py-2 bg-gray-700/60 border border-gray-600/50 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-transparent"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Filters Display */}
      {activeFiltersCount > 0 && !showFilters && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-gray-400">Active filters:</span>

          {filters.representativeId && (
            <span className="flex items-center gap-1 px-3 py-1 bg-blue-600/20 text-blue-300 rounded-full text-sm">
              Representative: {teamRepresentatives.find(u => u.id === filters.representativeId)?.name}
              <button
                onClick={() => handleFilterChange('representativeId', undefined)}
                className="ml-1 hover:bg-blue-600/30 rounded-full p-0.5"
              >
                <XMarkIcon className="w-3 h-3" />
              </button>
            </span>
          )}

          {filters.isActive !== undefined && (
            <span className="flex items-center gap-1 px-3 py-1 bg-green-600/20 text-green-300 rounded-full text-sm">
              {filters.isActive ? 'Active' : 'Inactive'}
              <button
                onClick={() => handleFilterChange('isActive', undefined)}
                className="ml-1 hover:bg-green-600/30 rounded-full p-0.5"
              >
                <XMarkIcon className="w-3 h-3" />
              </button>
            </span>
          )}

          {(filters.minMembers || filters.maxMembers) && (
            <span className="flex items-center gap-1 px-3 py-1 bg-purple-600/20 text-purple-300 rounded-full text-sm">
              Size: {filters.minMembers || 0}-{filters.maxMembers || '∞'}
              <button
                onClick={() => {
                  handleFilterChange('minMembers', undefined);
                  handleFilterChange('maxMembers', undefined);
                }}
                className="ml-1 hover:bg-purple-600/30 rounded-full p-0.5"
              >
                <XMarkIcon className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}