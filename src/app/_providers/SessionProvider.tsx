// _providers/SessionProvider.tsx - Prevent unnecessary client fetches
import { cookies } from 'next/headers';
import { getSession } from '@/app/lib/get-session';
import SessionClientProvider from './SessionClientProvider';

interface SessionProviderProps {
  children: React.ReactNode;
}

export default async function SessionProvider({ children }: SessionProviderProps) {
  // ✅ Get server-side session data
  const session = await getSession();
  
  console.log('🔍 SessionProvider (Server): Retrieved session:', {
    hasSession: !!session,
    isLoggedIn: session?.isLoggedIn,
    userId: session?.userId,
    userType: session?.userType
  });
  
  // ✅ Only serialize if user is actually logged in
  const serializedSession = session && session.isLoggedIn && session.userId ? {
    userId: session.userId,
    userType: session.userType,
    email: session.email,
    name: session.name,
    photoURL: session.photoURL,
    access: session.access,
    isLoggedIn: session.isLoggedIn,
    expiresAt: session.expiresAt,
  } : null;
  
  // ✅ Pass a flag to indicate we've checked server-side
  const hasCheckedServer = true;
  
  console.log('🔍 SessionProvider (Server): Serialized session for client:', {
    hasSerializedSession: !!serializedSession,
    serializedUserId: serializedSession?.userId,
    serializedUserType: serializedSession?.userType,
    hasCheckedServer
  });
  
  // ✅ Pass both session and server check flag
  return (
    <SessionClientProvider 
      initialSession={serializedSession}
      hasCheckedServer={hasCheckedServer}
    >
      {children}
    </SessionClientProvider>
  );
}
