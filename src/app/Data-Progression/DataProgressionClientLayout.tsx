// app/Data-Progression/DataProgressionClientLayout.tsx (client component)
"use client"
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DataProgressionProvider } from './_context/DataProgressionContext';
import ErrorBoundary from './_components/ErrorBoundary';
import SidebarDataProgression from './_components/SidebarDataProgression';
import { memo, useRef, useEffect } from 'react';
import { useLenisContainer } from '../hooks/useLenis';

// Create a QueryClient instance
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: false,
      retry: 3,
    },
  },
});

// Memoized SidebarDataProgression that won't re-render
const PersistentSidebarDataProgression = memo(function PersistentSidebarDataProgression() {
  return <SidebarDataProgression />;
});

export default function DataProgressionClientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const scrollContainerRef = useRef<HTMLElement>(null);

  // Initialize Lenis for the main scroll container
  useLenisContainer(scrollContainerRef.current, {
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    wheelMultiplier: 1,
    touchMultiplier: 2,
  });

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex bg-zinc-950/50 text-white w-[100vw] relative h-[92vh] ">
        {/* This sidebar now won't re-render on route changes */}
        <PersistentSidebarDataProgression />

        <DataProgressionProvider>
          <ErrorBoundary>
            <main ref={scrollContainerRef} className="flex-1 overflow-auto scrollbar-hide">
              {children}
            </main>
          </ErrorBoundary>
        </DataProgressionProvider>
      </div>
    </QueryClientProvider>
  );
}