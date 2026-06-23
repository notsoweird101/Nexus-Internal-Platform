// app/Data-Progression/layout.tsx (server component)
import type { Metadata } from 'next'
import DataProgressionClientLayout from './DataProgressionClientLayout'

export const metadata: Metadata = {
  title: 'Data Progression',
  description: "View detailed data progression analytics and insights on Fusion 360 features",
  icons: {
    icon: '/vector.png',
  },
}

export default function DataProgressionLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <DataProgressionClientLayout>{children}</DataProgressionClientLayout>
}