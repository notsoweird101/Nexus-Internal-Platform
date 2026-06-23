import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  
  console.log(`🔍 MIDDLEWARE: Checking route: ${pathname}`);

  // Define route patterns more explicitly
  const publicRoutes = ['/', '/login'];
  const debugRoutes = ['/debug-session']; // Add debug routes
  const apiRoutes = ['/api'];
  const nextJsRoutes = ['/_next', '/favicon.ico'];
  const protectedRoutes = [
  '/home', 
  '/dashboard', 
  '/forums', 
  '/boards', 
  '/analytics', 
  '/training', 
  '/report', 
  '/Attendance', // ✅ ADD THIS
  '/Users',
  '/Teams',
  '/profile',
  '/forum-shift',
  '/Data-Progression',
  '/teams'
];

  // Skip middleware for Next.js internal routes, API routes, and debug routes
  if (
    nextJsRoutes.some(route => pathname.startsWith(route)) ||
    apiRoutes.some(route => pathname.startsWith(route)) ||
    debugRoutes.some(route => pathname.startsWith(route))
  ) {
    console.log('🔄 MIDDLEWARE: Skipping middleware for:', pathname);
    return NextResponse.next();
  }

  // Allow public routes
  if (publicRoutes.includes(pathname)) {
    console.log('🔄 MIDDLEWARE: Public route allowed:', pathname);
    return NextResponse.next();
  }

  // Check if this is a protected route
  const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route));
  
  if (isProtectedRoute) {
    try {
      console.log('🔄 MIDDLEWARE: Verifying session for protected route...');
      
      const sessionResponse = await fetch(`${request.nextUrl.origin}/api/session`, {
        headers: {
          Cookie: request.headers.get('cookie') || '',
        },
      });
      
      console.log(`📊 MIDDLEWARE: Session response status: ${sessionResponse.status}`);
      
      if (!sessionResponse.ok) {
        console.log('❌ MIDDLEWARE: Session invalid, redirecting to login');
        return NextResponse.redirect(new URL('/login', request.url));
      }
      
      const sessionData = await sessionResponse.json();
      console.log('✅ MIDDLEWARE: Session valid for user:', sessionData.user?.userId);
      
    } catch (error) {
      console.error('❌ MIDDLEWARE: Session check failed:', error);
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - debug-session (debug pages)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|debug-session).*)',
  ],
};
