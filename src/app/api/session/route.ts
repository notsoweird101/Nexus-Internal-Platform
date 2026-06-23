// app/api/session/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { SessionData, sessionOptions, defaultSession } from '@/app/lib/session-config';
import { initializeFirebaseAdmin } from '@/app/lib/firebase-admin';
import { cookies } from 'next/headers';

// ✅ Force dynamic rendering
export const dynamic = 'force-dynamic';

// Create session (POST)
export async function POST(request: NextRequest) {
  // ✅ CRITICAL: Call cookies() FIRST, OUTSIDE try/catch
  const cookieStore = await cookies();
  
  try {
    console.log('🔄 SESSION API: POST - Creating session...');
    
    const body = await request.json();
    console.log('📋 SESSION API: Request body received');
    
    const { idToken, userData } = body;
    
    if (!idToken) {
      console.error('❌ SESSION API: No ID token provided');
      return NextResponse.json({ error: 'ID token required' }, { status: 400 });
    }

    if (!userData) {
      console.error('❌ SESSION API: No userData provided');
      return NextResponse.json({ error: 'User data required' }, { status: 400 });
    }

    console.log('📋 SESSION API: Received userData:', { 
      userId: userData.userId, 
      userType: userData.userType, 
      email: userData.email || 'not provided' 
    });

    // Verify Firebase ID token
    console.log('🔄 SESSION API: Verifying Firebase token...');
    const admin = initializeFirebaseAdmin();
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    
    if (!decodedToken) {
      console.error('❌ SESSION API: Invalid Firebase token');
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    console.log('✅ SESSION API: Firebase token verified for:', decodedToken.email);

    // ✅ Get iron session with App Router syntax (cookieStore only, NOT request/response)
    console.log('🔄 SESSION API: Creating iron session...');
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    // Set session data
    session.userId = userData.userId || '';
    session.userType = userData.userType || '';
    session.email = decodedToken.email || userData.email || '';
    session.name = userData.name || '';
    session.photoURL = userData.photoURL || '';
    session.access = userData.access || '';
    session.isLoggedIn = true;
    session.expiresAt = Date.now() + (7 * 24 * 60 * 60 * 1000); // 7 days

    console.log('📊 SESSION API: Session data to be saved:', {
      userId: session.userId,
      userType: session.userType,
      email: session.email,
      isLoggedIn: session.isLoggedIn
    });

    await session.save();
    console.log('✅ SESSION API: Session saved successfully for user:', userData.userId);

    return NextResponse.json({ success: true });
    
  } catch (error) {
    console.error('❌ SESSION API: Session creation failed:', error);
    return NextResponse.json({ 
      error: 'Failed to create session',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

// Get session (GET)
export async function GET() {
  // ✅ CRITICAL: Call cookies() FIRST, OUTSIDE try/catch
  const cookieStore = await cookies();
  
  try {
    console.log('🔍 SESSION API: GET - Checking session...');
    
    // ✅ Use App Router syntax (cookieStore only, NOT request/response)
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    console.log('📊 SESSION API: Session check:', {
      isLoggedIn: session.isLoggedIn,
      userId: session.userId,
      userType: session.userType,
      hasExpiry: !!session.expiresAt,
      expired: session.expiresAt ? Date.now() > session.expiresAt : 'no expiry'
    });

    if (!session.isLoggedIn || !session.expiresAt || Date.now() > session.expiresAt) {
      console.log('❌ SESSION API: Session invalid or expired');
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    console.log('✅ SESSION API: Session valid for user:', session.userId);
    
    return NextResponse.json({
      authenticated: true,
      user: {
        userId: session.userId,
        userType: session.userType,
        email: session.email,
        name: session.name,
        photoURL: session.photoURL,
        access: session.access,
      }
    });
  } catch (error) {
    console.error('❌ SESSION API: Session check failed:', error);
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
}

// Delete session (DELETE - Logout)
export async function DELETE() {
  // ✅ CRITICAL: Call cookies() FIRST, OUTSIDE try/catch
  const cookieStore = await cookies();
  
  try {
    console.log('🔄 SESSION API: DELETE - Deleting session...');
    
    // ✅ Use App Router syntax (cookieStore only, NOT request/response)
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    
    // Clear session
    session.destroy();

    console.log('✅ SESSION API: Session deleted successfully');
    
    return NextResponse.json({ success: true });
    
  } catch (error) {
    console.error('❌ SESSION API: Session deletion failed:', error);
    return NextResponse.json({ 
      error: 'Failed to delete session',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
