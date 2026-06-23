// app/training/layout.tsx
import type { Metadata } from 'next'
import TrainingClientLayout from './TrainingClientLayout'

export const metadata: Metadata = {
  title: 'Training Documentation',
  description: 'Training documentation — Nexus',
  icons: {
    icon: '/vector.png',
  },
}

export default function TrainingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <TrainingClientLayout>{children}</TrainingClientLayout>
}
