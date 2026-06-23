'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useUserMeta } from '../hooks/usePermissions';
import TeamsSection from '../Users/TeamsSection';
import TeamDetailView from '../Teams/_components/TeamDetailView';

function TeamsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAdmin, isTeamLead } = useUserMeta();
  const readOnly = !isAdmin;

  const teamsId = searchParams.get('Teams_id');
  const taskId = searchParams.get('Task_id');

  if (teamsId) {
    return (
      <div className="px-12 pt-6 pb-4 flex flex-col h-full floating-particles">
        <TeamDetailView
          teamId={teamsId}
          taskId={taskId}
          onBack={() => router.push('/Teams')}
          onTaskSelect={(tid) =>
            router.push(tid ? `/Teams?Teams_id=${teamsId}&Task_id=${tid}` : `/Teams?Teams_id=${teamsId}`)
          }
        />
      </div>
    );
  }

  return (
    <div className="px-12 pt-6 pb-4 flex flex-col h-full floating-particles">
      <div className="flex-shrink-0 flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Teams</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {readOnly
              ? 'View your team information'
              : 'Manage teams and members across your organization'}
          </p>
        </div>
        {(isAdmin || isTeamLead) && (
          <button
            onClick={() => router.push('/Teams/TeamsAllocation')}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800/60 border border-zinc-700/40 hover:border-zinc-600/60 text-zinc-300 hover:text-zinc-100 text-xs font-medium rounded-lg transition-all"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7"
              />
            </svg>
            Team Task Allocation
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0">
        <TeamsSection readOnly={readOnly} containerHeight="100%" />
      </div>
    </div>
  );
}

export default function TeamsPage() {
  return (
    <Suspense>
      <TeamsContent />
    </Suspense>
  );
}
