import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { SessionData, sessionOptions } from '@/app/lib/session-config';
import { createIdentity, IdentityError } from '@/app/lib/session-identity';
import { getSession } from '@/app/lib/get-session';
import { sameOrigin } from '@/app/lib/auth-policy';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const noStore = { 'Cache-Control': 'no-store' };

export async function POST(request: NextRequest) {
  if (!sameOrigin(request.headers.get('origin'), process.env.APP_ORIGIN || request.nextUrl.origin, request.headers.get('sec-fetch-site'))) {
    return NextResponse.json({ error: 'A same-origin request is required.' }, { status: 403 });
  }
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body.idToken !== 'string' || !body.idToken || body.idToken.length > 16000) {
      return NextResponse.json({ error: 'A Firebase ID token is required.' }, { status: 400 });
    }
    const identity = await createIdentity(body.idToken);
    const session = await getIronSession<SessionData>(await cookies(), sessionOptions);
    Object.assign(session, identity); // deliberately ignore ALL client userData/roles
    await session.save();
    return NextResponse.json({ success: true, user: identity }, { headers: noStore });
  } catch (error) {
    return NextResponse.json({ error: error instanceof IdentityError ? error.message : 'Sign in is unavailable. Check the local Firebase services or server configuration.' }, {
      status: error instanceof IdentityError ? error.status : 503, headers: noStore,
    });
  }
}

export async function GET() {
  const session = await getSession();
  if (!session.isLoggedIn) return NextResponse.json({ authenticated: false }, { status: 401, headers: noStore });
  return NextResponse.json({ authenticated: true, user: session }, { headers: noStore });
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request.headers.get('origin'), process.env.APP_ORIGIN || request.nextUrl.origin, request.headers.get('sec-fetch-site'))) {
    return NextResponse.json({ error: 'A same-origin request is required.' }, { status: 403 });
  }
  const session = await getIronSession<SessionData>(await cookies(), sessionOptions);
  session.destroy();
  return NextResponse.json({ success: true }, { headers: noStore });
}
