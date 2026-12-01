
import React from 'react';

// ✅ UNIFIED TASK SKELETON

interface ListSkeletonProps {
  containerHeight: number;
  index?: number;
}
export const TaskSkeleton = ({ index }: { index: number }) => (
  /* 1️⃣  The skeleton’s OUTER wrapper must match TaskCard’s wrapper:
        – full width (`w-full`)
        – NO outer padding (TaskCard has none)                               */
  <div
    className="w-[278px] bg-zinc-800/40 border border-zinc-700/50 rounded-lg animate-pulse"
    style={{               // keep the same height & stagger-delay
      minHeight: '80px',
      animationDelay: `${index * 100}ms`
    }}
  >
    {/* 2️⃣  Internal padding now lives here, mirroring TaskCard’s `p-2` */}
    <div className="p-2">

      {/* Header – identical structure/spacing */}
      <div className="flex items-start justify-between gap-2 mb-1">
        <div className="h-4 bg-zinc-700/50 rounded-md w-16" />
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 bg-zinc-700/50 rounded-full" />
          <div className="h-3 w-3 bg-zinc-700/50 rounded-full" />
        </div>
      </div>

      {/* Title / description lines */}
      <div className="space-y-2">
        <div className="h-3 bg-zinc-700/50 rounded w-3/4" />
        <div className="h-3 bg-zinc-700/50 rounded w-1/2" />
      </div>

      {/* Footer – identical spacing */}
      <div className="flex items-center justify-between mt-2">
        <div className="flex gap-1">
          <div className="h-3 w-8 bg-zinc-700/50 rounded" />
          <div className="h-3 w-6 bg-zinc-700/50 rounded" />
        </div>
        <div className="flex items-center gap-0.5">
          <div className="w-4 h-4 bg-zinc-700/50 rounded-full" />
          <div className="w-4 h-4 bg-zinc-700/50 rounded-full" />
        </div>
      </div>

    </div>
  </div>
);


// ✅ UNIFIED LIST HEADER SKELETON
export const ListHeaderSkeleton = () => (
  <div className="flex-shrink-0 p-3 border-b border-zinc-700/50" style={{ height: '70px' }}>
    <div className="flex items-center justify-between mb-1">
      <div className="h-4 bg-zinc-700/50 rounded-md w-20 animate-pulse"></div>
      <div className="flex items-center gap-1.5">
        <div className="h-5 w-6 bg-zinc-700/50 rounded-full animate-pulse"></div>
        <div className="h-6 w-6 bg-zinc-700/50 rounded-md animate-pulse"></div>
      </div>
    </div>
    <div className="h-3 bg-zinc-700/30 rounded w-16 animate-pulse"></div>
  </div>
);

// ✅ UNIFIED ADD BUTTON SKELETON
export const AddButtonSkeleton = () => (
  <div style={{ height: '60px' }} className="flex-shrink-0 p-2 border-t border-zinc-700/50">
    <div className="w-full py-2 px-3 border rounded-md bg-zinc-700/30 border-zinc-600 animate-pulse">
      <div className="flex items-center justify-center gap-1.5">
        <div className="w-3.5 h-3.5 bg-zinc-600/50 rounded"></div>
        <div className="h-3 bg-zinc-600/50 rounded w-20"></div>
      </div>
    </div>
  </div>
);

// ✅ UNIFIED LIST SKELETON

export const ListSkeleton = React.memo<ListSkeletonProps>(({ 
  containerHeight, 
  index = 0 
}: { 
  containerHeight: number;
  index?: number;
}) => {
  // ✅ Updated calculations WITHOUT add button
  const HEADER_HEIGHT = 70;
  const CONTAINER_PADDING = 16;
  const TASKS_PADDING = 12;
  // ✅ No ADD_BUTTON_HEIGHT anymore
  
  // Calculate exact height like real BoardList does (minus add button)
  const taskHeight = 80;
  const tasksCount = 3;
  const actualTasksHeight = tasksCount * taskHeight;
  const spacingHeight = (tasksCount - 1) * 6; // space-y-1.5 = 6px gaps
  const totalTasksAreaHeight = actualTasksHeight + spacingHeight + TASKS_PADDING;
  const naturalTotalHeight = HEADER_HEIGHT + totalTasksAreaHeight + CONTAINER_PADDING; // ✅ No add button
  
  const finalHeight = Math.min(naturalTotalHeight, containerHeight);
  const maxTasksHeight = finalHeight - HEADER_HEIGHT - CONTAINER_PADDING; // ✅ No add button
  
  return (
    <div 
      className="w-72 bg-zinc-800/50 backdrop-blur-sm rounded-lg border border-zinc-700/50 flex flex-col"
      style={{
        height: `${finalHeight}px`,
        minHeight: '200px',
        maxHeight: `${containerHeight}px`,
        animationDelay: `${index * 150}ms`
      }}
    >
      {/* Header - EXACT same height */}
      <div className="flex-shrink-0 p-3 border-b border-zinc-700/50" style={{ height: '70px' }}>
        <div className="flex items-center justify-between mb-1">
          <div className="h-4 bg-zinc-700/50 rounded-md w-20 animate-pulse"></div>
          <div className="flex items-center gap-1.5">
            <div className="h-5 w-6 bg-zinc-700/50 rounded-full animate-pulse"></div>
            <div className="h-6 w-6 bg-zinc-700/50 rounded-md animate-pulse"></div>
          </div>
        </div>
        <div className="h-3 bg-zinc-700/30 rounded w-16 animate-pulse"></div>
      </div>
      
      {/* Tasks Container - EXACT same spacing, now fills remaining space */}
      <div 
        className="flex-1 p-1.5 space-y-1.5"
        style={{
          height: `${maxTasksHeight}px`,
          minHeight: '150px',
          maxHeight: `${maxTasksHeight}px`,
          overflowY: 'auto'
        }}
      >
        {[0, 1, 2].map((i) => (
          <TaskSkeleton key={i} index={i} />
        ))}
      </div>
      
      {/* ✅ NO ADD BUTTON - removed completely */}
    </div>
  );
});

ListSkeleton.displayName = 'ListSkeleton';

// ✅ UNIFIED BOARD HEADER SKELETON - Zinc colors only
export const BoardHeaderSkeleton: React.FC = () => (
  <div className="bg-zinc-900/30 border-b border-zinc-800/30 backdrop-blur-xl relative z-10">
    <div className="w-full max-w-[80vw] mx-auto pl-4 pr-6 pt-4 pb-3">
      <div className="space-y-2">
        {/* Breadcrumbs skeleton */}
        <nav className="flex items-center text-xs">
          <div className="flex items-center">
            <div className="w-3 h-3 bg-zinc-700/50 rounded mr-1 animate-pulse"></div>
            <div className="h-3 bg-zinc-700/50 rounded w-12 animate-pulse"></div>
          </div>
          <div className="w-2.5 h-2.5 bg-zinc-600/50 rounded mx-1.5 animate-pulse"></div>
          <div className="h-3 bg-zinc-600/50 rounded w-20 animate-pulse"></div>
        </nav>
        
        {/* Separator */}
        <div className="h-px bg-zinc-800/30"></div>
        
        {/* Main header content */}
        <div className="flex items-center justify-between gap-4">
          {/* Left side - Board info */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {/* Board name */}
                <div className="h-6 bg-zinc-700/50 rounded w-48 animate-pulse"></div>
                {/* Optional default badge */}
                <div className="h-5 w-12 bg-zinc-600/30 rounded-full animate-pulse"></div>
              </div>
              {/* Description */}
              <div className="h-3 bg-zinc-700/30 rounded w-32 mt-0.5 animate-pulse"></div>
            </div>
          </div>

          {/* Center - Search (hidden on mobile) */}
          <div className="hidden lg:block">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800/30 border border-zinc-700/50 rounded-lg min-w-[180px]">
              <div className="w-3.5 h-3.5 bg-zinc-600/50 rounded animate-pulse"></div>
              <div className="h-3 bg-zinc-600/50 rounded w-24 animate-pulse"></div>
              <div className="ml-auto flex items-center gap-0.5">
                <div className="w-6 h-4 bg-zinc-700/50 rounded animate-pulse"></div>
                <div className="w-4 h-4 bg-zinc-700/50 rounded animate-pulse"></div>
              </div>
            </div>
          </div>

          {/* Right side - Members and actions */}
          <div className="flex items-center gap-3">
            {/* Mobile search button */}
            <div className="lg:hidden w-6 h-6 bg-zinc-700/50 rounded animate-pulse"></div>
            
            {/* Member avatars */}
            <div className="flex items-center">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="relative w-7 h-7 bg-zinc-700/50 rounded-full ring-2 ring-zinc-900 animate-pulse"
                  style={{ 
                    marginLeft: i > 0 ? '-0.375rem' : '0',
                    zIndex: 10 - i
                  }}
                ></div>
              ))}
              {/* +N indicator */}
              <div 
                className="relative w-8 h-8 bg-zinc-700/50 rounded-full ring-2 ring-zinc-900 animate-pulse"
                style={{ 
                  marginLeft: '-0.375rem',
                  zIndex: 5
                }}
              ></div>
            </div>

            {/* Actions menu button */}
            <div className="w-6 h-6 bg-zinc-700/50 rounded animate-pulse"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
);



// ✅ UNIFIED ADD LIST BUTTON SKELETON
export const AddListButtonSkeleton = ({ containerHeight }: { containerHeight: number }) => (
  <div 
    className="flex-shrink-0"
    style={{ 
      height: `${Math.min(containerHeight, 550)}px`,
      animationDelay: '600ms'
    }}
  >
    <div className="w-72 h-full bg-zinc-800/30 border-2 border-dashed border-zinc-600 rounded-lg flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 bg-zinc-700/50 rounded-full flex items-center justify-center mx-auto mb-3 animate-pulse">
          <div className="w-5 h-5 bg-zinc-600/50 rounded"></div>
        </div>
        <div className="h-4 bg-zinc-700/50 rounded w-16 mx-auto mb-2 animate-pulse"></div>
        <div className="h-3 bg-zinc-700/30 rounded w-24 mx-auto animate-pulse"></div>
      </div>
    </div>
  </div>
);
