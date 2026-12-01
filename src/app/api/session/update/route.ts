import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { SessionData, sessionOptions } from '@/app/lib/session-config';
import { refreshIdentity } from '@/app/lib/session-identity';
import { sameOrigin } from '@/app/lib/auth-policy';

export const dynamic = 'force-dynamic';
export async function POST(request: NextRequest) {
  if (!sameOrigin(request.headers.get('origin'), process.env.APP_ORIGIN || request.nextUrl.origin, request.headers.get('sec-fetch-site'))) {
    return NextResponse.json({ error: 'A same-origin request is required.' }, { status: 403 });
  }
  try {
    const session = await getIronSession<SessionData>(await cookies(), sessionOptions);
    // The legacy caller may send userId/updates; they confer NO authority.
    // Refresh only from the live invitation bound to the authenticated cookie.
    const identity = await refreshIdentity(session);
    if (!identity) {
      session.destroy();
      return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
    }
    Object.assign(session, identity);
    await session.save();
    return NextResponse.json({ success: true, user: identity }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Session refresh is unavailable.' }, { status: 503 });
  }
}
