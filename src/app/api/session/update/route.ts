import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { SessionData, sessionOptions } from '@/app/lib/session-config';

export async function POST(request: NextRequest) {
  try {
    const { userId, updates } = await request.json();
    
    const response = NextResponse.json({ success: true });
    const session = await getIronSession<SessionData>(request, response, sessionOptions);
    
    if (session.userId !== userId || !session.isLoggedIn) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }
    
    const changes: string[] = [];
    
    if (updates.userType && updates.userType !== session.userType) {
      session.userType = updates.userType;
      changes.push(`userType: ${session.userType} → ${updates.userType}`);
    }
    
    if (updates.access && updates.access !== session.access) {
      session.access = updates.access;
      changes.push(`access: ${session.access} → ${updates.access}`);
    }
    
    if (updates.name && updates.name !== session.name) {
      session.name = updates.name;
      changes.push(`name: ${session.name} → ${updates.name}`);
    }
    
    if (changes.length > 0) {
      await session.save();
      console.log(`✅ Session updated for user ${userId}:`, changes.join(', '));
    }
    
    return response;
  } catch (error) {
    console.error('❌ Failed to update session:', error);
    return NextResponse.json({ error: 'Failed to update session' }, { status: 500 });
  }
}
