import { NextRequest, NextResponse } from 'next/server';
import { unsealData } from 'iron-session';
import { SessionData, SESSION_TTL_SECONDS, sessionPassword } from './app/lib/session-config';

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === '/debug-session') return new NextResponse('Not found', { status: 404 });
  // APIs perform live authorization themselves and return JSON, not redirects.
  if (request.nextUrl.pathname.includes('/api/')) return NextResponse.next();
  try {
    const cookie = request.cookies.get('user-session')?.value;
    const session = cookie ? await unsealData<SessionData>(cookie, { password: sessionPassword(), ttl: SESSION_TTL_SECONDS }) : null;
    if (session?.isLoggedIn && session.firebaseUid && session.expiresAt > Date.now()) return NextResponse.next();
  } catch { /* malformed, expired or unconfigured sessions fail closed */ }
  return NextResponse.redirect(new URL('/login', request.url));
}

// Next.js 16 calls this entry point proxy.ts. Unlike the upstream file under
// src/app, it is actually registered. This is an early UX gate, not data ACLs.
export const config = {
  matcher: ['/debug-session', '/home/:path*', '/forums/:path*', '/forumshift1/:path*', '/boards/:path*', '/Evals/:path*', '/training/:path*', '/report/:path*', '/Attendance/:path*', '/Users/:path*', '/Teams/:path*', '/Data-Progression/:path*'],
};
