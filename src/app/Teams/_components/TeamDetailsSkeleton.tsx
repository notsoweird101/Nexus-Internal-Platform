'use client';

import React from 'react';

export function TeamDetailsSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 text-white">
      <div className="container mx-auto px-6 py-8">
        {/* Navigation */}
        <div className="flex items-center justify-between mb-6">
          <div className="h-10 w-20 bg-gray-700/50 rounded-lg animate-pulse" />
          <div className="h-10 w-10 bg-gray-700/50 rounded-lg animate-pulse" />
        </div>

        {/* Team Header Skeleton */}
        <div className="bg-gradient-to-br from-gray-800/80 to-gray-900/80 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-8 mb-8">
          <div className="flex items-start justify-between mb-6">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-8 w-64 bg-gray-700/50 rounded animate-pulse" />
                <div className="h-6 w-16 bg-gray-700/50 rounded-full animate-pulse" />
                <div className="h-6 w-20 bg-gray-700/50 rounded-full animate-pulse" />
              </div>
              <div className="h-5 w-full bg-gray-700/50 rounded animate-pulse mb-2" />
              <div className="h-5 w-3/4 bg-gray-700/50 rounded animate-pulse" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="h-4 w-32 bg-gray-700/50 rounded mb-2 animate-pulse" />
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gray-700/50 rounded-full animate-pulse" />
                <div>
                  <div className="h-4 w-24 bg-gray-700/50 rounded mb-1 animate-pulse" />
                  <div className="h-3 w-20 bg-gray-700/50 rounded animate-pulse" />
                </div>
                <div className="w-2 h-2 bg-gray-700/50 rounded-full animate-pulse" />
              </div>
            </div>

            <div>
              <div className="h-4 w-20 bg-gray-700/50 rounded mb-2 animate-pulse" />
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 bg-gray-700/50 rounded animate-pulse" />
                <div className="h-4 w-32 bg-gray-700/50 rounded animate-pulse" />
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Team Details and Stats */}
          <div className="lg:col-span-2 space-y-8">
            {/* Team Details Skeleton */}
            <div className="bg-gradient-to-br from-gray-800/80 to-gray-900/80 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-6 h-6 bg-gray-700/50 rounded animate-pulse" />
                <div className="h-6 w-32 bg-gray-700/50 rounded animate-pulse" />
              </div>

              <div className="space-y-6">
                <div>
                  <div className="h-4 w-20 bg-gray-700/50 rounded mb-2 animate-pulse" />
                  <div className="h-4 w-full bg-gray-700/50 rounded mb-2 animate-pulse" />
                  <div className="h-4 w-3/4 bg-gray-700/50 rounded animate-pulse" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <div className="h-4 w-16 bg-gray-700/50 rounded mb-3 animate-pulse" />
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-5 h-5 bg-gray-700/50 rounded animate-pulse" />
                        <div className="h-4 w-32 bg-gray-700/50 rounded animate-pulse" />
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-5 h-5 bg-gray-700/50 rounded animate-pulse" />
                        <div className="h-4 w-28 bg-gray-700/50 rounded animate-pulse" />
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="h-4 w-16 bg-gray-700/50 rounded mb-3 animate-pulse" />
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-5 h-5 bg-gray-700/50 rounded animate-pulse" />
                        <div>
                          <div className="h-3 w-12 bg-gray-700/50 rounded mb-1 animate-pulse" />
                          <div className="h-4 w-24 bg-gray-700/50 rounded animate-pulse" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Team Stats Skeleton */}
            <div className="bg-gradient-to-br from-gray-800/80 to-gray-900/80 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-6 h-6 bg-gray-700/50 rounded animate-pulse" />
                <div className="h-6 w-32 bg-gray-700/50 rounded animate-pulse" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[...Array(6)].map((_, index) => (
                  <div key={index} className="bg-gray-600/10 border border-gray-600/20 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-5 h-5 bg-gray-700/50 rounded animate-pulse" />
                      <div className="h-4 w-16 bg-gray-700/50 rounded animate-pulse" />
                    </div>
                    <div className="h-8 w-12 bg-gray-700/50 rounded animate-pulse mb-1" />
                    <div className="h-3 w-20 bg-gray-700/50 rounded animate-pulse" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column - Team Members */}
          <div className="lg:col-span-1">
            <div className="bg-gradient-to-br from-gray-800/80 to-gray-900/80 backdrop-blur-sm border border-gray-700/50 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 bg-gray-700/50 rounded animate-pulse" />
                  <div className="h-6 w-32 bg-gray-700/50 rounded animate-pulse" />
                  <div className="h-6 w-8 bg-gray-700/50 rounded-full animate-pulse" />
                </div>
                <div className="w-8 h-8 bg-gray-700/50 rounded-lg animate-pulse" />
              </div>

              {/* Online Status */}
              <div className="h-12 w-full bg-gray-700/20 rounded-lg mb-6 animate-pulse" />

              {/* Representative */}
              <div className="mb-6">
                <div className="h-4 w-24 bg-gray-700/50 rounded mb-3 animate-pulse" />
                <div className="h-16 w-full bg-gray-700/20 rounded-lg animate-pulse" />
              </div>

              {/* Members */}
              <div>
                <div className="h-4 w-20 bg-gray-700/50 rounded mb-3 animate-pulse" />
                <div className="space-y-2">
                  {[...Array(3)].map((_, index) => (
                    <div key={index} className="h-14 w-full bg-gray-700/20 rounded-lg animate-pulse" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}