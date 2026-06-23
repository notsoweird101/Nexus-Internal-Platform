// app/boards/layout.tsx (server component)
import type { Metadata } from 'next'
import BoardsClientLayout from './BoardsClientLayout'

export const metadata: Metadata = {
  title: 'Boards',
  description: 'Training project boards and task management',
  icons: {
    icon: '/vector.png',
  },
}

interface BoardsLayoutProps {
  children: React.ReactNode;
}

export default function BoardsLayout({ children }: BoardsLayoutProps) {
  return <BoardsClientLayout>{children}</BoardsClientLayout>
}
