'use client';

import React from 'react';

export function TeamsLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 text-white">
      <div className="container mx-auto px-6 py-8">
        {/* Header Skeleton */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="h-10 w-32 bg-gray-700/50 rounded-lg mb-2 animate-pulse" />
              <div className="h-4 w-48 bg-gray-700/50 rounded animate-pulse" />
            </div>
            <div className="h-12 w-32 bg-gray-700/50 rounded-lg animate-pulse" />
          </div>

          {/* Stats Cards Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, index) => (
              <div
                key={index}
                className="bg-gray-800/30 backdrop-blur-sm border border-gray-700/50 rounded-lg p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gray-700/30 rounded-lg animate-pulse">
                    <div className="w-6 h-6 bg-gray-600/50 rounded animate-pulse" />
                  </div>
                  <div>
                    <div className="h-3 w-16 bg-gray-700/50 rounded mb-2 animate-pulse" />
                    <div className="h-6 w-8 bg-gray-700/50 rounded animate-pulse" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Search Skeleton */}
        <div className="mb-8">
          <div className="h-14 w-full bg-gray-800/60 backdrop-blur-sm border border-gray-700/50 rounded-xl animate-pulse" />
        </div>

        {/* Teams Grid Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[...Array(8)].map((_, index) => (
            <TeamCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}

function TeamCardSkeleton() {
  return (
    <div className="bg-gradient-to-br from-gray-800/80 to-gray-900/80 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="h-5 w-32 bg-gray-700/50 rounded mb-2 animate-pulse" />
          <div className="h-3 w-full bg-gray-700/50 rounded animate-pulse" />
          <div className="h-3 w-3/4 bg-gray-700/50 rounded mt-1 animate-pulse" />
        </div>
        <div className="w-3 h-3 bg-gray-700/50 rounded-full animate-pulse" />
      </div>

      {/* Representative */}
      <div className="flex items-center gap-2 mb-4">
        <div className="w-4 h-4 bg-gray-700/50 rounded animate-pulse" />
        <div className="h-3 w-24 bg-gray-700/50 rounded animate-pulse" />
        <div className="h-3 w-16 bg-gray-700/50 rounded ml-auto animate-pulse" />
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-gray-700/50 rounded animate-pulse" />
          <div className="h-3 w-16 bg-gray-700/50 rounded animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-gray-700/50 rounded-full animate-pulse" />
          <div className="h-3 w-12 bg-gray-700/50 rounded animate-pulse" />
        </div>
      </div>

      {/* Production Stats */}
      <div className="border-t border-gray-700/50 pt-4 mt-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-gray-700/50 rounded animate-pulse" />
            <div>
              <div className="h-2 w-12 bg-gray-700/50 rounded mb-1 animate-pulse" />
              <div className="h-3 w-8 bg-gray-700/50 rounded animate-pulse" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-gray-700/50 rounded animate-pulse" />
            <div>
              <div className="h-2 w-10 bg-gray-700/50 rounded mb-1 animate-pulse" />
              <div className="h-3 w-6 bg-gray-700/50 rounded animate-pulse" />
            </div>
          </div>
        </div>
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-1 mt-4">
        <div className="h-6 w-16 bg-gray-700/50 rounded-full animate-pulse" />
        <div className="h-6 w-12 bg-gray-700/50 rounded-full animate-pulse" />
        <div className="h-6 w-14 bg-gray-700/50 rounded-full animate-pulse" />
      </div>
    </div>
  );
}