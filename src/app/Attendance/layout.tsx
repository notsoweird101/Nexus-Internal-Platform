// app/attendance/layout.tsx
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Attendance',
  description: 'Track and manage training attendance records',
  icons: {
    icon: '/vector.png',
  },
}

export default function AttendanceLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <div className=" text-zinc-100 w-[100vw]">
        <main className="overflow-y-scroll">{children}</main>
      </div>
    </>
  )
}
