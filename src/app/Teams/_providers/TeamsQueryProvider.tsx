'use client';

import React, { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

// Create a query client for teams with appropriate defaults
const createTeamsQueryClient = () => {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // 5 minutes
        gcTime: 10 * 60 * 1000, // 10 minutes
        refetchOnWindowFocus: false,
        retry: (failureCount, error: any) => {
          if (error?.status === 404 || error?.status === 403) {
            return false;
          }
          return failureCount < 3;
        },
      },
      mutations: {
        retry: 1,
      },
    },
  });
};

let teamsQueryClient: QueryClient;

function getTeamsQueryClient() {
  if (typeof window === 'undefined') {
    // Server: always make a new query client
    return createTeamsQueryClient();
  } else {
    // Browser: make a new query client if we don't already have one
    if (!teamsQueryClient) {
      teamsQueryClient = createTeamsQueryClient();
    }
    return teamsQueryClient;
  }
}

interface TeamsQueryProviderProps {
  children: ReactNode;
}

export function TeamsQueryProvider({ children }: TeamsQueryProviderProps) {
  const queryClient = getTeamsQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {process.env.NODE_ENV === 'development' && <ReactQueryDevtools />}
    </QueryClientProvider>
  );
}

export default TeamsQueryProvider;