import type { Metadata } from 'next';
import { TeamsQueryProvider } from './_providers/TeamsQueryProvider';
import { ProtectedRoute } from '../components/ProtectedRoute';

export const metadata: Metadata = {
  title: 'Teams',
  description: 'Teams management — Nexus',
  icons: { icon: '/vector.png' },
};

export default function TeamsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute section="teams">
      <TeamsQueryProvider>
        <div className="h-[92vh] w-[100vw] overflow-hidden bg-zinc-950/50">
          {children}
        </div>
      </TeamsQueryProvider>
    </ProtectedRoute>
  );
}