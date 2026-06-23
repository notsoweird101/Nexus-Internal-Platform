// app/boards/BoardsClientLayout.tsx (client component)
"use client";

import React, { memo } from 'react';
import { BoardsClientProvider } from './_components/BoardsClientProvider';
import { BoardsSidebar } from './_components/BoardsSidebar';

// Memoized BoardsSidebar that won't re-render
const PersistentBoardsSidebar = memo(function PersistentBoardsSidebar() {
  return <BoardsSidebar />;
});

interface BoardsClientLayoutProps {
  children: React.ReactNode;
}

export default function BoardsClientLayout({ children }: BoardsClientLayoutProps) {
  return (
    <BoardsClientProvider>
      <div className="flex bg-zinc-950/50 text-white w-[100vw] relative h-[92vh]">
        {/* Persistent sidebar - won't re-render on route changes */}
        <PersistentBoardsSidebar />
        
        <main className="flex-1 overflow-auto scrollbar-hide">
          {children}
        </main>
      </div>
    </BoardsClientProvider>
  );
}
