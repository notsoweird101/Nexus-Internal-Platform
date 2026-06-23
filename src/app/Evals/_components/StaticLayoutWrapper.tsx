'use client';

import { memo } from 'react';
import Header from '../../components/Header/Header';
import SidebarAna from './SidebarAna';
import React from 'react';

// Static components that never re-render
const StaticHeader = memo(function StaticHeader() {
  return <Header />;
});

const StaticSidebarAna = memo(function StaticSidebarAna() {
  return <SidebarAna />;
});

interface StaticLayoutWrapperProps {
  children: React.ReactNode;
}

export default function StaticLayoutWrapper({ children }: StaticLayoutWrapperProps) {
  return (
    <>
      {/* Static elements - these NEVER re-render on route changes */}
      <StaticHeader />

      <div className="flex bg-zinc-900/80 text-white w-[100vw] relative h-[92vh] top-[8vh]">
        <StaticSidebarAna />

        {/* ONLY this children area changes on route navigation */}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </>
  );
}