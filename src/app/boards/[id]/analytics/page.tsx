// /boards/[id]/analytics/page.tsx
/**
 * PURPOSE: Individual board analytics page with role-based access control
 * FEATURES: Board-specific analytics, metrics, and insights for authorized users only
 * SECURITY: Only admin, in-house team tl, and agent trainer tl can access
 */

'use client';

import React, { use, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { notFound } from 'next/navigation';
import { SingleBoardProvider } from '../../_providers/SingleBoardProvider';
import { BoardAnalyticsDashboard } from '../../_components/BoardAnalyticsDashboard';
import { useGlobalUserData } from '@/app/hooks/useGlobalUserData';
import { isAdmin } from '@/app/utils/permission-helpers';
import { useIsAdmin, useIsTeamLead,useBoardPermissions } from '@/app/hooks/usePermissions';


interface BoardAnalyticsPageProps {
  params: Promise<{
    id: string;
  }>;
}

// Access control component
function AnalyticsAccessControl({ children, boardId }: { children: React.ReactNode; boardId: string }) {
  
    const { loading: userDataLoading } = useGlobalUserData();
  const router = useRouter();
  const adminuser = useIsAdmin();
  const teamlead = useIsTeamLead();
  const allowed = adminuser || teamlead;
  const canView = useBoardPermissions().canViewAnalytics;

  // Function to check analytics access


  useEffect(() => {
    if (!userDataLoading && !canView) {
      if (!allowed) {
        console.log('🚫 Analytics access denied');
        notFound(); // This will show the 404 page
      }
    }
  }, [canView, userDataLoading]);

  // Show loading while checking access
  if (userDataLoading) {
    return (
      <div className="h-[92vh] bg-zinc-900 flex items-center justify-center relative w-[100vw]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-zinc-600 border-t-blue-500 rounded-full mx-auto mb-4 animate-spin" />
          <p className="text-zinc-300 text-lg">Checking access permissions...</p>
          <p className="text-zinc-500 text-sm mt-2">Verifying analytics access rights...</p>
        </div>
      </div>
    );
  }

  // Show 404 if access denied
  if (!userDataLoading && !allowed && !canView) {
    notFound();
  }

  // Show content if access granted
  return <>{children}</>;
}

function BoardAnalyticsContent({ boardId }: { boardId: string }) {
  return (
    <motion.div 
      className="h-[92vh] flex flex-col overflow-hidden relative w-[100vw] overflow-y-auto scrollbar-thin scrollbar-track-zinc-900 scrollbar-thumb-zinc-700"
      initial={{ opacity: 1, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
      style={{
        scrollBehavior: 'smooth',
        scrollbarWidth: 'thin',
        scrollbarColor: '#374151 #111827'
      }}
    >
      <BoardAnalyticsDashboard boardId={boardId} />
    </motion.div>
  );
}

export default function BoardAnalyticsPage({ params }: BoardAnalyticsPageProps) {
  const resolvedParams = use(params);
  const boardId = useMemo(() => resolvedParams.id, [resolvedParams.id]);
  
  if (!boardId) {
    return (
      <div className="fixed inset-0 bg-zinc-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-zinc-400 text-6xl mb-4">📊</div>
          <h3 className="text-xl font-semibold text-zinc-100 mb-2">Invalid Board</h3>
          <p className="text-zinc-400">No board ID provided for analytics.</p>
        </div>
      </div>
    );
  }

  return (
    <SingleBoardProvider boardId={boardId}>
      <AnalyticsAccessControl boardId={boardId}>
        <BoardAnalyticsContent boardId={boardId} />
      </AnalyticsAccessControl>
    </SingleBoardProvider>
  );
}
