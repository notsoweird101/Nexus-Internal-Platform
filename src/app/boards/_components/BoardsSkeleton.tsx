// /boards/_components/BoardsSkeleton.tsx
'use client';

import React from 'react';
import { motion } from 'framer-motion';

const shimmerVariants = {
  initial: { x: '-100%' },
  animate: { 
    x: '100%',
    transition: {
      duration: 1.5,
      repeat: Infinity,
      ease: "easeInOut"
    }
  }
};

const skeletonVariants = {
  initial: { opacity: 0 },
  animate: { 
    opacity: 1,
    transition: {
      duration: 0.3,
      staggerChildren: 0.1
    }
  }
};

const cardSkeletonVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { 
    opacity: 1, 
    y: 0,
    transition: { duration: 0.4 }
  }
};

export function BoardsSkeleton() {
  return (
    <motion.div 
      className="min-h-screen w-[100vw] bg-zinc-900/50 relative top-[8vh] h-[92vh] overflow-x-hidden"
      variants={skeletonVariants}
      initial="initial"
      animate="animate"
    >
      <div className="w-[100vw] px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Header Skeleton */}
        <motion.div 
          className="max-w-7xl mx-auto"
          variants={cardSkeletonVariants}
        >
          <div className="flex flex-col gap-6">
            {/* Title Section */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-8 h-8 bg-zinc-700/50 rounded-lg animate-pulse"></div>
                  <div className="w-48 h-8 bg-zinc-700/50 rounded-lg animate-pulse"></div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-32 h-5 bg-zinc-700/50 rounded animate-pulse"></div>
                  <div className="w-20 h-5 bg-zinc-700/50 rounded animate-pulse"></div>
                </div>
              </div>
            </div>

            {/* Search and Button Row Skeleton */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <div className="flex-1 relative">
                <div className="w-[100%] h-16 bg-zinc-800/50 border border-zinc-700/50 rounded-xl overflow-hidden">
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-zinc-600/20 to-transparent"
                    variants={shimmerVariants}
                    initial="initial"
                    animate="animate"
                  />
                </div>
              </div>
              <div className="w-32 h-16 bg-zinc-700/50 rounded-xl animate-pulse"></div>
            </div>
          </div>
        </motion.div>

        {/* Boards Grid Skeleton */}
        <motion.div 
          className="max-w-7xl mx-auto"
          variants={cardSkeletonVariants}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
            {Array(8).fill(0).map((_, index) => (
              <motion.div
                key={index}
                className="p-6 bg-zinc-800/30 border border-zinc-700/50 rounded-xl overflow-hidden relative"
                variants={cardSkeletonVariants}
                custom={index}
              >
                {/* Card Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="w-3/4 h-6 bg-zinc-700/50 rounded mb-2 animate-pulse"></div>
                    <div className="w-[100%] h-4 bg-zinc-700/50 rounded animate-pulse"></div>
                  </div>
                  <div className="w-5 h-5 bg-zinc-700/50 rounded animate-pulse"></div>
                </div>
                
                {/* Card Footer */}
                <div className="mt-auto pt-4 border-t border-zinc-700/40">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-zinc-700/50 rounded animate-pulse"></div>
                      <div className="w-16 h-4 bg-zinc-700/50 rounded animate-pulse"></div>
                    </div>
                    <div className="w-12 h-4 bg-zinc-700/50 rounded animate-pulse"></div>
                  </div>
                </div>

                {/* Shimmer Effect */}
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-zinc-600/10 to-transparent"
                  variants={shimmerVariants}
                  initial="initial"
                  animate="animate"
                />
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
