import React from 'react';

const PostSkeletonLoading: React.FC = () => (
  <div className="h-full flex flex-col animate-pulse">
    {/* Scrollable content area */}
    <div className="flex-1 overflow-y-auto pr-1">
      <div className="mb-4">
        {/* Post Header Skeleton */}
        <div className="flex items-center justify-between border-b border-white/10 py-2 mt-2 text-sm text-gray-400 px-8">
          <div className="bg-zinc-700 h-4 w-1/3 rounded"></div>
        </div>

        {/* Main Post Skeleton */}
        <div className="bg-zinc-900 flex flex-row py-4 px-8 items-start justify-between gap-8">
          <div className="flex flex-col flex-1">
            <div className="flex items-center justify-between text-sm text-[#f0f0f0]">
              <div className="flex gap-4">
                <div className="w-10 h-10 bg-gray-700 rounded-full"></div>
                <div className="flex w-36 justify-between items-center">
                  <div className="flex flex-col gap-1">
                    <div className="h-5 bg-zinc-700 w-28 rounded"></div>
                    <div className="h-4 bg-zinc-700 w-20 rounded mt-1"></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="h-8 bg-zinc-700 w-3/4 rounded ml-14 mt-3"></div>
            <div className="h-4 bg-zinc-700 w-32 rounded ml-14 mt-2"></div>

            <div className="flex flex-col gap-2 mt-5 ml-14">
              <div className="h-4 bg-zinc-800 w-full rounded"></div>
              <div className="h-4 bg-zinc-800 w-full rounded"></div>
              <div className="h-4 bg-zinc-800 w-5/6 rounded"></div>
              <div className="h-4 bg-zinc-800 w-11/12 rounded"></div>
              <div className="h-4 bg-zinc-800 w-4/5 rounded"></div>
            </div>

            <div className="flex gap-4 mt-4 ml-14 items-center">
              <div className="h-6 bg-zinc-800 w-16 rounded"></div>
              <div className="h-6 bg-zinc-800 w-16 rounded"></div>
            </div>
          </div>
          
          {/* Attachment Section Skeleton */}
          <div className="bg-zinc-800 h-40 w-52 rounded-md"></div>
        </div>

        {/* Comment Filter Skeleton */}
        <div className="px-12 flex justify-between mb-4 mt-8">
          <div className="h-5 bg-zinc-800 w-24 rounded ml-16"></div>
          <div className="h-5 bg-zinc-800 w-32 rounded"></div>
        </div>

        {/* Replies Skeleton */}
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="bg-zinc-900 px-8 text-sm pl-24">
              <div className="pt-2 pb-2 px-4 relative">
                <div className="flex justify-between align-center gap-6">
                  <div className="flex text-[#f0f0f0] text-sm">
                    <div className="flex gap-4">
                      <div className="w-11 h-11 bg-gray-700 rounded-full"></div>
                      <div className="flex flex-col gap-1">
                        <div className="h-5 bg-zinc-700 w-28 rounded"></div>
                        <div className="h-4 bg-zinc-700 w-20 rounded"></div>
                      </div>
                    </div>
                  </div>
                  <div className="h-5 w-5 bg-zinc-700 rounded-full"></div>
                </div>

                <div className="ml-5 border-l border-zinc-600 mt-2">
                  <div className="flex flex-col gap-2 mt-3 pl-10">
                    <div className="h-4 bg-zinc-800 w-full rounded"></div>
                    <div className="h-4 bg-zinc-800 w-11/12 rounded"></div>
                    <div className="h-4 bg-zinc-800 w-10/12 rounded"></div>
                  </div>

                  <div className="flex gap-4 mt-3 pl-10">
                    <div className="h-5 bg-zinc-800 w-16 rounded"></div>
                    <div className="h-5 bg-zinc-800 w-16 rounded"></div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>

    {/* Sticky Form Skeleton */}
    <div className="bg-zinc-900 px-3 py-4 border-t border-white/10 sticky bottom-0 z-10">
      <div className="flex items-center gap-3">
        <div className="w-full h-12 bg-zinc-800 rounded-md border border-zinc-700"></div>
      </div>
      
      {/* Toolbar Skeleton */}
      <div className="flex justify-between items-center mt-2 px-1 gap-3">
        <div className="flex gap-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-5 w-5 bg-zinc-800 rounded"></div>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="h-5 w-5 bg-zinc-800 rounded"></div>
          <div className="h-8 w-8 bg-indigo-600/50 rounded-md"></div>
        </div>
      </div>
    </div>
  </div>
);

export default PostSkeletonLoading;