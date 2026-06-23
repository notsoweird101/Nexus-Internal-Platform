// app/reports/layout.tsx
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Reports',
  description: 'Generate and view Performance',
  icons: {
    icon: '/vector.png',
  },
}

export default function ReportsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="bg-zinc-950/50 text-white w-[100vw] h-[92vh] overflow-auto">
      {children}
    </div>
  )
}
