// _components/LoadingState.tsx
"use client";

import { motion } from 'framer-motion';
import PageHeader from './PageHeader';

export default function LoadingState() {
  return (
    <>
      <PageHeader title="Data Progression Overview" />
      <div className="p-6 space-y-8 relative top-[8vh]">
        {/* Statistics Cards Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((index) => (
            <div
              key={index}
              className="bg-gradient-to-br from-zinc-700/20 to-zinc-800/20 border border-white/10 rounded-xl p-6 animate-pulse"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="p-2 bg-zinc-600/20 rounded-lg w-10 h-10"></div>
                <div className="w-12 h-8 bg-zinc-600/20 rounded"></div>
              </div>
              <div className="w-24 h-5 bg-zinc-600/20 rounded mb-1"></div>
              <div className="w-32 h-4 bg-zinc-600/20 rounded"></div>
            </div>
          ))}
        </div>

        {/* Categories Section Skeleton */}
        <div className="bg-zinc-800/30 border border-white/10 rounded-xl p-6">
          <div className="flex items-center mb-6">
            <div className="w-6 h-6 bg-zinc-600/20 rounded mr-2"></div>
            <div className="w-48 h-7 bg-zinc-600/20 rounded"></div>
          </div>
          <div className="w-80 h-5 bg-zinc-600/20 rounded mb-6"></div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((index) => (
              <div
                key={index}
                className="p-6 bg-gradient-to-br from-zinc-700/20 to-zinc-800/20 border border-white/10 rounded-xl animate-pulse"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="p-2 bg-zinc-600/20 rounded-lg w-10 h-10"></div>
                  <div className="w-5 h-5 bg-zinc-600/20 rounded"></div>
                </div>
                <div className="w-32 h-6 bg-zinc-600/20 rounded mb-2"></div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <div className="w-16 h-4 bg-zinc-600/20 rounded"></div>
                    <div className="w-8 h-4 bg-zinc-600/20 rounded"></div>
                  </div>
                  <div className="flex justify-between">
                    <div className="w-20 h-4 bg-zinc-600/20 rounded"></div>
                    <div className="w-12 h-4 bg-zinc-600/20 rounded"></div>
                  </div>
                  <div className="flex justify-between">
                    <div className="w-18 h-4 bg-zinc-600/20 rounded"></div>
                    <div className="w-10 h-4 bg-zinc-600/20 rounded"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}