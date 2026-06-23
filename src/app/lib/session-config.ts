import { SessionOptions } from 'iron-session';

// Temporary debug line - remove after fixing
console.log('🔐 SESSION_SECRET loaded:', process.env.SESSION_SECRET ? 'YES' : 'NO');
console.log('🔐 SESSION_SECRET length:', process.env.SESSION_SECRET?.length || 0);

export interface SessionData {
  userId: string;
  userType: string;
  email: string;
  name: string;
  photoURL: string;
  access: string;
  isLoggedIn: boolean;
  expiresAt: number;
}

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: 'user-session',
  cookieOptions: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 24 * 60 * 60, // 24 hours in seconds
    path: '/',
  },
};

export const defaultSession: SessionData = {
  userId: '',
  userType: '',
  email: '',
  name: '',
  photoURL: '',
  access: '',
  isLoggedIn: false,
  expiresAt: 0,
};
