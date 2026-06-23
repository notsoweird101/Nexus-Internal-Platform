"use client"
import { memo } from 'react';
import TrainingSidebar from './_components/TrainingSidebar';

// Memoized sidebar that won't re-render
const PersistentTrainingSidebar = memo(function PersistentTrainingSidebar() {
  return <TrainingSidebar />;
});

export default function TrainingClientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex bg-zinc-950/50 text-white w-[100vw] relative h-[92vh]">
      {/* Persistent sidebar */}
      <PersistentTrainingSidebar />

      {/* Main content area - children will handle their own scroll */}
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
    </div>
  );
}
