"use client";
import React, { useMemo } from "react";
import { Provider } from "react-redux";
import store from "../dump/states";
import { AuthProvider } from "./context/AuthContext";
import { ForumProvider } from "./context/ForumContext";
import { GlobalProviders } from "./_providers/GlobalProviders";
import { usePathname } from "next/navigation";
import { LoadingProvider } from "./context/LoadingContext"; 
import AuthGuard from './components/AuthGuard';
import Header from "./components/Header/Header";
import { useFirebaseEmulators } from './utils/init-firebase';
import LegacyModals from './components/LegacyModals';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <LoadingProvider>
        <AuthProvider>
          <AuthGuard>
            <GlobalProviders>
              <ForumProvider>
                <LayoutContent>{children}</LayoutContent>
              </ForumProvider>
            </GlobalProviders>
          </AuthGuard>
        </AuthProvider>
      </LoadingProvider>
    </Provider>
  );
}

function LayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  
  // ✅ Memoize the paths array to prevent recreation on every render
  const hideHeaderPaths = useMemo(() => ["/", "/login", "/register"], []);
  
  // ✅ Properly memoized header visibility
  const shouldShowHeader = useMemo(() => {
    return !hideHeaderPaths.includes(pathname);
  }, [pathname, hideHeaderPaths]);

  return (
    <div className="min-h-screen relative">
      {useFirebaseEmulators && <div className="fixed bottom-2 right-3 z-[2000] rounded-md border border-amber-300/30 bg-zinc-950/95 px-3 py-1.5 text-[10px] tracking-wide text-amber-200">LOCAL SANDBOX · FICTIONAL DATA</div>}
      {/* ✅ Conditional rendering instead of always mounting */}
      {shouldShowHeader && (
        <div className="fixed top-0 left-0 right-0 z-50">
          <Header />
        </div>
      )}
      
      {/* ✅ Clean content area with proper spacing */}
      <main className={`transition-all duration-300 ${shouldShowHeader ? 'pt-[8vh]' : 'pt-0'}`}>
        <LegacyModals />
        {children}
      </main>
    </div>
  );
}
