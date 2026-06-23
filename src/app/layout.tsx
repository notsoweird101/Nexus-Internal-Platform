import type { Metadata } from 'next'
import { Inter } from "next/font/google";
import "./styles/globals.css";
import "./styles/Thread.css";
import ClientLayout from './ClientLayout';
import SessionProvider from './_providers/SessionProvider';

const inter = Inter({ subsets: ["latin"] });

// Force dynamic rendering for all pages since we use cookies in SessionProvider
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    default: 'Nexus',
    template: 'Nexus | %s'
  },
  description: 'Internal operations and training platform',
  icons: {
    icon: [
      { url: '/vector.png', sizes: '32x32', type: 'image/png' },
      { url: '/vector.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: '/vector.png',
    shortcut: '/vector.png'
  },
  openGraph: {
    title: 'Nexus',
    description: 'Internal operations and training platform',
    images: ['/vector.png'],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className ?? ""} bg-black text-white mt-0 pt-0 overflow-auto`}>
        <div className="back"></div>
        {/* Wrap with SessionProvider to provide server session data */}
        <SessionProvider>
          <ClientLayout>{children}</ClientLayout>
        </SessionProvider>
      </body>
    </html>
  );
}
