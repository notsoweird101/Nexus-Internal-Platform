'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import TeamAllocationDashboard from '../../Teams/_components/TeamAllocationDashboard';

function AllocationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const taskId = searchParams.get('TaskId');

  return (
    <div className="flex h-full floating-particles">
      <TeamAllocationDashboard
        activeTaskId={taskId}
        onTaskSelect={(id) =>
          router.push(id ? `/Teams/TeamsAllocation?TaskId=${id}` : '/Teams/TeamsAllocation')
        }
        onTeamSelect={(id) => router.push(`/Teams?Teams_id=${id}`)}
        onBack={() => router.push('/Teams')}
      />
    </div>
  );
}

export default function TeamsAllocationPage() {
  return (
    <Suspense>
      <AllocationContent />
    </Suspense>
  );
}
