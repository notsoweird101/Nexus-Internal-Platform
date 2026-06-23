'use client';

import React, { ReactNode } from 'react';
import { EvalProvider } from './EvalContext';

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  return (
    <EvalProvider>
      {children}
    </EvalProvider>
  );
}