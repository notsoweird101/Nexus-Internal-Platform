// /boards/_providers/QueryProvider.tsx
/**
 * PURPOSE: TanStack Query provider setup with performance optimization
 * REPLACES: Your existing BoardsProvider context
 * USAGE: Wrap your app root with this provider
 */

'use client';

import React, { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { queryClient } from '../_utils/query-client';

interface QueryProviderProps {
  children: ReactNode;
}

export function QueryProvider({ children }: QueryProviderProps) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}

// ========================================================================
// COMPATIBILITY PROVIDER (Optional - for easier migration)
// ========================================================================

/**
 * Drop-in replacement for your existing BoardsProvider
 * Provides the same context pattern if you prefer gradual migration
 */
export function BoardsProvider({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      {children}
    </QueryProvider>
  );
}

// ========================================================================
// EXPORTS
// ========================================================================

export default QueryProvider;