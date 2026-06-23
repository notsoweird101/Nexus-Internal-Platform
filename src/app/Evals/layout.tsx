// app/analytics/layout.tsx (server component)
import type { Metadata } from 'next'
import AnalyticsClientLayout from './AnalyticsClientLayout'

export const metadata: Metadata = {
  title: 'Analytics',
  description: "View detailed analytics and insights on model's performance",
  icons: {
    icon: '/vector.png',
  },
}

export default function AnalyticsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AnalyticsClientLayout>{children}</AnalyticsClientLayout>
}
