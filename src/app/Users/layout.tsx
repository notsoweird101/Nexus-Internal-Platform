// /app/admin/layout.tsx
import type { Metadata } from 'next'
import { ProtectedRoute } from '../components/ProtectedRoute'

export const metadata: Metadata = {
  title: 'Users',
  description: 'Administration panel — Nexus',
  icons: {
    icon: '/vector.png',
  },
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ProtectedRoute section="users">
      <div className="h-[92vh] w-[100vw] overflow-hidden bg-zinc-950/50">
        {children}
      </div>
    </ProtectedRoute>
  )
}
