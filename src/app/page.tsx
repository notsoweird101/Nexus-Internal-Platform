"use client";

import { useEffect } from "react";
import { useAuth } from "./context/AuthContext";
import Loading from "./components/Loading/Loading";
import { useLoading } from "./context/LoadingContext";
import { useServerSession } from "./_providers/SessionClientProvider";

export default function RootPage() {
  const { loading: authLoading } = useAuth();
  const { isGlobalLoading } = useLoading();
  
  // ✅ Use server session instead of client-side storage
  const { session, isAuthenticated } = useServerSession();

  console.log('🔍 RootPage: Session check:', {
    isAuthenticated,
    hasSession: !!session,
    userId: session?.userId,
    userType: session?.userType,
    authLoading,
    isGlobalLoading
  });

  // ✅ Show loading while auth is initializing
  if (isGlobalLoading || authLoading) {
    console.log('🔄 RootPage: Showing loading (auth initializing)');
    return <Loading />;
  }

  // ✅ Check if session is expired
  const isExpired = session?.expiresAt ? Date.now() > session.expiresAt : false;

  if (isExpired) {
    console.log("⏰ RootPage: Session expired, showing login page");
    const LoginPage = require("./(auth)/login/page").default;
    return <LoginPage />;
  }

  // ✅ Authenticated users get loading while AuthGuard redirects to /home
  if (isAuthenticated && session?.userId) {
    console.log("✅ RootPage: User authenticated, AuthGuard will handle redirect to /home");
    return <Loading />;
  }

  // ✅ Show login page for unauthenticated users
  console.log("❌ RootPage: No valid session, showing login page");
  const LoginPage = require("./(auth)/login/page").default;
  return <LoginPage />;
}
