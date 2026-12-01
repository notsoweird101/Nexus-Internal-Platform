'use client';
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useServerSession } from '../_providers/SessionClientProvider';
import { useLoading } from '../context/LoadingContext';
import Loading from './Loading/Loading';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { loading } = useAuth();
  const { session, isAuthenticated } = useServerSession();
  const { setRouteLoading } = useLoading();
  const router = useRouter();
  const pathname = usePathname();
  const publicPage = pathname === '/' || pathname === '/login';
  const authenticated = isAuthenticated && Boolean(session?.expiresAt && session.expiresAt > Date.now());
  const redirect = !loading && (authenticated ? publicPage : !publicPage);

  useEffect(() => {
    setRouteLoading(loading);
    if (redirect) router.replace(authenticated ? '/home' : '/login');
  }, [loading, redirect, authenticated, router, setRouteLoading]);

  // Client gate is for UX only; APIs and Firebase rules authorize independently.
  if (loading || redirect) return <Loading />;
  return <>{children}</>;
}
