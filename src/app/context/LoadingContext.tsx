// app/context/LoadingContext.tsx - KEEP AS IS
'use client';

import { createContext, useContext, useState, ReactNode } from 'react';

interface LoadingContextType {
  authLoading: boolean;
  setAuthLoading: (loading: boolean) => void;
  routeLoading: boolean;
  setRouteLoading: (loading: boolean) => void;
  isGlobalLoading: boolean; // Combined loading state
}

const LoadingContext = createContext<LoadingContextType>({
  authLoading: true,
  setAuthLoading: () => {},
  routeLoading: true,
  setRouteLoading: () => {},
  isGlobalLoading: true,
});

export const useLoading = () => useContext(LoadingContext);

export function LoadingProvider({ children }: { children: ReactNode }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [routeLoading, setRouteLoading] = useState(true);

  // Combined loading state
  const isGlobalLoading = authLoading || routeLoading;

  return (
    <LoadingContext.Provider value={{ 
      authLoading, 
      setAuthLoading, 
      routeLoading, 
      setRouteLoading,
      isGlobalLoading 
    }}>
      {children}
    </LoadingContext.Provider>
  );
}
