import type { SessionOptions } from 'iron-session';

export const SESSION_TTL_SECONDS = 24 * 60 * 60;
export interface SessionData {
  firebaseUid?: string;
  userId: string;
  userType: string;
  email: string;
  name: string;
  photoURL: string;
  access: string;
  isLoggedIn: boolean;
  expiresAt: number;
}

export function sessionPassword(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32 || secret === 'GENERATE_WITH_SETUP_LOCAL') {
    throw new Error('SESSION_SECRET must contain at least 32 random characters. Run npm run setup:local.');
  }
  return secret;
}

export const sessionOptions: SessionOptions = {
  get password() { return sessionPassword(); },
  cookieName: 'user-session',
  ttl: SESSION_TTL_SECONDS,
  cookieOptions: {
    // Local production-build tests also run over loopback HTTP. The explicit
    // demo-project configuration is never an instruction to deploy publicly.
    secure: process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS !== 'true',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: SESSION_TTL_SECONDS,
    path: '/',
  },
};

export const defaultSession: SessionData = {
  userId: '', userType: '', email: '', name: '', photoURL: '', access: '',
  isLoggedIn: false, expiresAt: 0,
};
