import 'server-only';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { SessionData, sessionOptions, defaultSession } from './session-config';
import { refreshIdentity } from './session-identity';

export async function getSession(): Promise<SessionData> {
  const cookieStore = await cookies();
  if (!cookieStore.has(sessionOptions.cookieName)) return { ...defaultSession };
  try {
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    // Cookie roles are a render hint, never the authority. Re-read the live
    // invitation and Firebase account on every server authorization decision.
    return await refreshIdentity(session) || { ...defaultSession };
  } catch {
    return { ...defaultSession }; // fail closed, never print identity/secrets
  }
}

export async function getSessionUser() {
  const session = await getSession();
  if (!session.isLoggedIn) return null;
  const { userId, userType, email, name, photoURL, access } = session;
  return { userId, userType, email, name, photoURL, access };
}
