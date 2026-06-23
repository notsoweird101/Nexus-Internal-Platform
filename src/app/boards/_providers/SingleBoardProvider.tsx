// /boards/_providers/SingleBoardProvider.tsx
/**
 * PURPOSE: Provider for single board pages with stable references
 * STRATEGY: Provides React Query client and error boundary for board-specific operations
 * FIXED: Eliminated infinite loops with stable references and proper naming
 */

'use client';

import React, { ReactNode, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../_utils/query-client';

interface SingleBoardProviderProps {
  children: ReactNode;
  boardId: string;
}

// ✅ FIXED: Board-specific error boundary
class SingleBoardErrorBoundary extends React.Component<
  { children: ReactNode; boardId: string },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { children: ReactNode; boardId: string }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Single Board Error Boundary:', error, errorInfo);
    console.error('Board ID:', this.props.boardId);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-zinc-900">
          <div className="text-center p-6">
            <div className="text-red-400 text-6xl mb-4">⚠️</div>
            <h2 className="text-xl font-bold text-zinc-100 mb-2">Board Error</h2>
            <p className="text-zinc-400 mb-2">
              Failed to load board: {this.props.boardId}
            </p>
            <p className="text-zinc-500 text-sm mb-4">
              {this.state.error?.message || 'An unexpected error occurred'}
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => window.location.reload()}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
              >
                Reload Page
              </button>
              <button
                onClick={() => window.history.back()}
                className="px-6 py-3 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg"
              >
                Go Back
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// ✅ FIXED: Single board query provider wrapper
const SingleBoardQueryProvider = React.memo(({ 
  children, 
  boardId 
}: { 
  children: ReactNode; 
  boardId: string; 
}) => (
  <QueryClientProvider client={queryClient}>
    <SingleBoardErrorBoundary boardId={boardId}>
      {children}
    </SingleBoardErrorBoundary>
  </QueryClientProvider>
));

SingleBoardQueryProvider.displayName = 'SingleBoardQueryProvider';

// ✅ FIXED: Main single board provider with stable references
export function SingleBoardProvider({ children, boardId }: SingleBoardProviderProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // ✅ FIXED: Board-specific loading state
  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto mb-4"></div>
          <p className="text-zinc-400 text-sm">Loading board...</p>
        </div>
      </div>
    );
  }

  // ✅ FIXED: Validate boardId
  if (!boardId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-900">
        <div className="text-center p-6">
          <div className="text-yellow-400 text-6xl mb-4">⚠️</div>
          <h2 className="text-xl font-bold text-zinc-100 mb-2">Invalid Board</h2>
          <p className="text-zinc-400 mb-4">No board ID provided</p>
          <button
            onClick={() => window.history.back()}
            className="px-6 py-3 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <SingleBoardQueryProvider boardId={boardId}>
      {children}
    </SingleBoardQueryProvider>
  );
}

export default SingleBoardProvider;
