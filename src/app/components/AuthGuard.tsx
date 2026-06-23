'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useLoading } from '../context/LoadingContext';
import { useServerSession } from '../_providers/SessionClientProvider';
import Loading from './Loading/Loading';

interface AuthGuardProps {
  children: React.ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const { loading: authLoading } = useAuth();
  const { isGlobalLoading, setRouteLoading } = useLoading();
  const router = useRouter();
  const pathname = usePathname();
  const [authResolved, setAuthResolved] = useState(false);
  
  // ✅ Use server session instead of client-side storage
  const { session, isAuthenticated } = useServerSession();

  useEffect(() => {
    // Skip auth check for debug routes - ALLOW ACCESS TO DEBUG PAGES
    if (pathname.startsWith('/debug-session')) {
      console.log('🔧 AuthGuard: Debug route detected, skipping auth check');
      setAuthResolved(true);
      setRouteLoading(false);
      return;
    }

    // Wait for auth to complete
    if (authLoading) {
      setRouteLoading(true);
      return;
    }

    console.log('🔐 AuthGuard: Auth completed, checking routes');
    console.log('📊 AuthGuard: Session state:', {
      isAuthenticated,
      hasSession: !!session,
      userId: session?.userId,
      userType: session?.userType,
      expired: session?.expiresAt ? Date.now() > session.expiresAt : false
    });

    // ✅ Check server session expiration
    const isExpired = session?.expiresAt ? Date.now() > session.expiresAt : false;
    
    if (isExpired) {
      console.log("⏰ AuthGuard: Server session expired");
      setAuthResolved(true);
      setRouteLoading(false);
      router.replace("/");
      return;
    }

    const publicRoutes = ["/", "/register", "/login"];
    
    // ✅ FIXED: Added /teams to protected routes
const protectedRoutes = [
  "/home",
  "/forums",
  "/boards",
  "/Evals",
  "/training",
  "/report",
  "/Attendance", // ✅ ADD THIS
  "/Users",
  "/Teams",
  "/profile",
  "/forum-shift",
  "/teams",
  "/Data-Progression"
];
    const debugRoutes = ["/debug-session"];

    // ✅ Use server session authentication status
    if (isAuthenticated && session?.userId) {
      // User is authenticated via server session
      console.log('✅ AuthGuard: User authenticated via server session:', session.userType);
      
      if (publicRoutes.includes(pathname)) {
        console.log('🔄 AuthGuard: Authenticated user on public route, redirecting to /home');
        router.replace("/home");
        setRouteLoading(false);
        return;
      }
      
      const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route));
      const isDebugRoute = debugRoutes.some(route => pathname.startsWith(route));
      
      // Allow protected routes and debug routes for authenticated users
      if (!isProtectedRoute && !isDebugRoute && !pathname.startsWith("/_next") && !pathname.includes("/api/")) {
        console.log('🔄 AuthGuard: Invalid route for authenticated user, redirecting to /home');
        console.log('🔍 AuthGuard: Current pathname:', pathname); // ✅ Added debug log
        router.replace("/home");
        setRouteLoading(false);
        return;
      }
      
      // Valid authenticated route (protected or debug)
      console.log('✅ AuthGuard: Access granted to protected route:', pathname);
      setAuthResolved(true);
      setRouteLoading(false);
      
    } else {
      // User not authenticated via server session
      console.log('❌ AuthGuard: User not authenticated via server session');
      
      const isDebugRoute = debugRoutes.some(route => pathname.startsWith(route));
      
      // Allow debug routes even for unauthenticated users
      if (isDebugRoute) {
        console.log('🔧 AuthGuard: Debug route allowed for unauthenticated user');
        setAuthResolved(true);
        setRouteLoading(false);
        return;
      }
      
      if (!publicRoutes.includes(pathname)) {
        console.log('🔄 AuthGuard: Unauthenticated user on protected route, redirecting to /');
        router.replace("/");
        setRouteLoading(false);
        return;
      }
      
      // Valid public route
      console.log('✅ AuthGuard: Access granted to public route:', pathname);
      setAuthResolved(true);
      setRouteLoading(false);
    }
  }, [authLoading, isAuthenticated, session?.userId, session?.userType, session?.expiresAt, pathname, router, setRouteLoading]);

  // Show loading while auth is resolving or routes are being processed
  if (isGlobalLoading || !authResolved) {
    return <Loading />;
  }

  return <>{children}</>;
}
