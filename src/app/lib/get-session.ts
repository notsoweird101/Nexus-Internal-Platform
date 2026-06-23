import { getIronSession } from 'iron-session';
import { SessionData, sessionOptions, defaultSession } from './session-config';
import { cookies } from 'next/headers';

export async function getSession(): Promise<SessionData> {
  try {
    const session = await getIronSession<SessionData>(await cookies(), sessionOptions);
    
    if (!session.isLoggedIn || !session.expiresAt || Date.now() > session.expiresAt) {
      return defaultSession;
    }
    
    return session;
  } catch (error) {
    console.error('Error getting session:', error);
    return defaultSession;
  }
}

export async function getSessionUser() {
  const session = await getSession();
  
  if (!session.isLoggedIn) {
    return null;
  }
  
  return {
    userId: session.userId,
    userType: session.userType,
    email: session.email,
    name: session.name,
    photoURL: session.photoURL,
    access: session.access,
  };
}
