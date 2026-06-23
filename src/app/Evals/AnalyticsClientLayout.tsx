// app/analytics/AnalyticsClientLayout.tsx (client component)
"use client"
import { EvalProvider } from './_context/EvalContext';
import ErrorBoundary from './_components/ErrorBoundary';
import SidebarAna from './_components/SidebarAna';
import { memo } from 'react';

// Memoized SidebarAna that won't re-render
const PersistentSidebarAna = memo(function PersistentSidebarAna() {
  return <SidebarAna />;
});

export default function AnalyticsClientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <div className="flex bg-zinc-950/50 text-white w-[100vw] relative h-[92vh] ">
        {/* This sidebar now won't re-render on route changes */}
        <PersistentSidebarAna />
        
        <EvalProvider>
          <ErrorBoundary>
            <main className="flex-1 overflow-auto scrollbar-hide">
              {children}
            </main>
          </ErrorBoundary>
        </EvalProvider>
      </div>
    </>
  );
}
