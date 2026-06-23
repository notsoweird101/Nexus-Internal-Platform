"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import useReduxSelector from "../dump/hooks/useReduxSelector";
import StartThreadModal from "./components/Thread/StartThreadModal";
import StartCommentModal from "./components/Thread/StartCommentModal";
import { auth, useAuth } from "@/app/context/AuthContext";
import { onValue, ref } from "firebase/database";
import { database } from "./utils/init-firebase";
import { useUserDataStore } from './stores/user-data-store';
import { useRBACStore } from './stores/rbac-store';
import { useShallow } from 'zustand/react/shallow';
import { logger } from './utils/logger';

const getCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const nameEQ = name + "=";
  const ca = document.cookie.split(';');
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === ' ') c = c.substring(1, c.length);
    if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
  }
  return null;
};

const deleteCookie = (name: string) => {
  document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;`;
};

export default function Template({ children }: { children: React.ReactNode }) {
  const { currentUser, loading, userType } = useAuth();
  const pathname = usePathname();
  const { isPreload, postModal, commentModal, commentModalState } = useReduxSelector();

  // ✅ FIXED: Use useShallow for object selectors to prevent infinite loops
  const userDataState = useUserDataStore(
    useShallow((state) => ({
      initialized: state.initialized || false,
      loading: state.loading || false,
      isPresenceActive: state.isPresenceActive || false,
      userCount: Object.keys(state.userProfiles || {}).length,
      presenceCount: Object.keys(state.presenceData || {}).length,
      error: state.error,
      hasUsers: !!state.invitedUsers && Object.keys(state.invitedUsers).length > 0
    }))
  );

  const rbacState = useRBACStore(
    useShallow((state) => ({
      initialized: state.initialized || false,
      loading: state.loading || false,
      hasPermissions: !!state.permissions,
      currentUserType: state.currentUser?.type,
      error: state.error
    }))
  );

  const fullLogoutCleanup = async () => {
    try {
      const cookieNames = ["userType", "userEmail", "userID", "userName", "userProfile", "userAccess", "sessionExpireTime"];
      cookieNames.forEach(name => deleteCookie(name));
      
      sessionStorage.clear();
      localStorage.clear();

      const deleteRequest = indexedDB.deleteDatabase("firebase-cache");
      deleteRequest.onsuccess = () => console.log("✅ IndexedDB cleared");
      deleteRequest.onerror = (e) => console.warn("⚠️ IndexedDB error:", e);

      if ("caches" in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
      }

      await auth.signOut();
      window.location.href = "/";
    } catch (err) {
      console.error("Logout cleanup failed:", err);
      window.location.href = "/";
    }
  };

  // ✅ Monitor Firebase for access changes
  useEffect(() => {
    const email = getCookie("userEmail") || sessionStorage.getItem("userEmail");
    if (!email) return;
    
    const unsubscribe = onValue(ref(database, "invitedUsers"), (snapshot) => {
      const users = snapshot.val();
      if (!users) return;
      
      const userKey = Object.keys(users).find(key => users[key].email === email);
      if (userKey && users[userKey].access === "Trainee") {
        console.log("🚫 User access revoked to Trainee, logging out");
        fullLogoutCleanup();
      }
    });
    return () => unsubscribe();
  }, []);

  // ✅ Periodic expiration check
  useEffect(() => {
    const interval = setInterval(() => {
      const expire = getCookie("sessionExpireTime") || sessionStorage.getItem("sessionExpireTime");
      if (expire && Date.now() > Number(expire)) {
        console.log("⏰ Session expired during periodic check, logging out");
        fullLogoutCleanup();
      }
    }, 60000); // Check every minute
    return () => clearInterval(interval);
  }, []);

  // ✅ Debug system status (development only)
  useEffect(() => {
    const debugSystemsStatus = () => {
      logger.debug('SYSTEMS STATUS:', {
        auth: {
          userType,
          loading,
          hasUserData: !!userType,
          currentUser: !!currentUser
        },
        userDataStore: {
          initialized: userDataState.initialized,
          loading: userDataState.loading,
          hasUsers: userDataState.hasUsers,
          userCount: userDataState.userCount,
          presenceTracking: userDataState.isPresenceActive,
          presenceCount: userDataState.presenceCount,
          error: userDataState.error
        },
        rbacStore: {
          initialized: rbacState.initialized,
          loading: rbacState.loading,
          hasPermissions: rbacState.hasPermissions,
          currentUserType: rbacState.currentUserType,
          error: rbacState.error
        },
        integration: {
          authReady: !!userType && !loading,
          userDataReady: userDataState.initialized && !userDataState.loading,
          rbacReady: rbacState.initialized && !rbacState.loading,
          fullSystemReady: !!userType && userDataState.initialized && rbacState.initialized && !loading
        }
      });
    };

    // Only run debug in development
    if (process.env.NODE_ENV === 'development') {
      const timer = setTimeout(debugSystemsStatus, 3000);
      return () => clearTimeout(timer);
    }
  }, [userType, loading, userDataState, rbacState]);

  // ✅ Listen for global system events
  useEffect(() => {
    const handleUserDataUpdate = (event: CustomEvent) => {
      console.log('📊 TEMPLATE: Received user data update', event.detail);
    };

    const handlePresenceUpdate = (event: CustomEvent) => {
      console.log('🟢 TEMPLATE: Received presence update', event.detail);
    };

    const handleAuthUpdate = () => {
      console.log('🔄 TEMPLATE: Received auth update event');
    };

    window.addEventListener('userDataUpdated', handleUserDataUpdate as EventListener);
    window.addEventListener('presenceUpdated', handlePresenceUpdate as EventListener);
    window.addEventListener('authUpdate', handleAuthUpdate);
    
    return () => {
      window.removeEventListener('userDataUpdated', handleUserDataUpdate as EventListener);
      window.removeEventListener('presenceUpdated', handlePresenceUpdate as EventListener);
      window.removeEventListener('authUpdate', handleAuthUpdate);
    };
  }, []);

  const disableNavbarPath = ["/", "/register"];
  const showHeader = !disableNavbarPath.includes(pathname);

  return (
    <>
      <div id="modals">
        <StartThreadModal isOpen={postModal} />
        <StartCommentModal
          isOpen={commentModal}
          threadItemProps={commentModalState}
        />
      </div>
      <div id="content" className={`mt-0 h-[100vh] fixed top-0 left-0 w-[100vw] ${showHeader ? 'pt-[8vh]' : ''}`}>
        <main className="md:px-text-white min-h-[calc(92vh)] w-[100vw]
         px-0 text-white md:mx-auto">
          {children}
        </main>
      </div>
    </>
  );
}
