// context/AuthContext.tsx - Complete updated version with popup optimization
"use client";

import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { useLoading } from './LoadingContext';
import {
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import { firebaseApp } from "@/app/utils/init-firebase";
import { get, update, ref } from "firebase/database";
import { database } from "../utils/init-firebase";
import { useRouter } from "next/navigation";
import { useServerSession } from "@/app/_providers/SessionClientProvider";

export const auth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();

// ✅ Enhanced Google Provider Configuration for Popup
googleProvider.setCustomParameters({
  prompt: 'select_account',
  display: 'popup'  // Force popup display mode
});

// ✅ Add required scopes
googleProvider.addScope('profile');
googleProvider.addScope('email');

interface AuthContextType {
  currentUser: User | null;
  login: (email: string, password: string) => Promise<any>;
  loginWithGoogle: () => Promise<any>;
  logout: () => Promise<void>;
  loading: boolean;
  userType: string | null;
  userData: any;
  updateAuthState: () => void;
  setUserType: (type: string) => void;
  setUserData: (data: any) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const { session, isAuthenticated } = useServerSession();
  
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!isAuthenticated);
  
  // ✅ Reactive state with force update mechanism
  const [reactiveUserType, setReactiveUserType] = useState<string | null>(null);
  const [reactiveUserData, setReactiveUserData] = useState<any>(null);
  const [forceUpdateCounter, setForceUpdateCounter] = useState(0);
  
  // ✅ Keep track of last known values to detect same-value updates
  const lastUserTypeRef = useRef<string | null>(null);
  const lastUpdateSourceRef = useRef<string>('');
  
  const { setAuthLoading } = useLoading();
  const { push } = useRouter();

  // ✅ Enhanced refresh that ALWAYS forces update (handles reverts)
  const refreshAuthFromServer = async () => {
    try {
      console.log('🔄 AuthContext: Force refreshing from server session...');
      
      const response = await fetch('/api/session', {
        method: 'GET',
        cache: 'no-cache',
        headers: { 
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      
      if (response.ok) {
        const sessionData = await response.json();
        if (sessionData.authenticated && sessionData.user) {
          const newUserType = sessionData.user.userType;
          const currentUserType = lastUserTypeRef.current;
          
          console.log('✅ AuthContext: Fresh session data received:', {
            newUserType,
            currentUserType,
            same: newUserType === currentUserType,
            forceCounter: forceUpdateCounter
          });
          
          // ✅ ALWAYS update state, regardless of whether value is same
          setReactiveUserType(newUserType || null);
          setReactiveUserData({
            type: newUserType,
            email: sessionData.user.email,
            id: sessionData.user.userId,
            displayName: sessionData.user.name,
            photoURL: sessionData.user.photoURL,
            access: sessionData.user.access
          });
          
          // ✅ CRITICAL: Force re-render even if value is same (handles reverts)
          if (newUserType === currentUserType) {
            console.log('🔄 AuthContext: Same user type detected, forcing re-render for revert case');
            setForceUpdateCounter(prev => prev + 1);
          }
          
          lastUserTypeRef.current = newUserType;
          lastUpdateSourceRef.current = 'server-refresh';
          
          console.log('✅ AuthContext: Auth state updated, force counter:', forceUpdateCounter + 1);
        }
      } else {
        console.error('❌ AuthContext: Server refresh failed with status:', response.status);
      }
    } catch (error) {
      console.error('❌ AuthContext: Server refresh failed:', error);
    }
  };

  // ✅ Update reactive state when session prop changes (with revert handling)
  useEffect(() => {
    console.log('🔄 AuthContext: Session prop changed:', {
      sessionUserType: session?.userType,
      lastKnown: lastUserTypeRef.current,
      isAuthenticated
    });
    
    if (session && isAuthenticated) {
      const newUserType = session.userType;
      
      // ✅ NUCLEAR: ALWAYS update, ALWAYS force re-render
      console.log('🔄 AuthContext: FORCING update regardless of previous state');
      
      setReactiveUserType(newUserType || null);
      setReactiveUserData({
        type: newUserType,
        email: session.email,
        id: session.userId,
        displayName: session.name,
        photoURL: session.photoURL,
        access: session.access
      });
      
      // ✅ FORCE re-render EVERY TIME
      setForceUpdateCounter(prev => prev + 1);
      
      lastUserTypeRef.current = newUserType;
      
      console.log('✅ AuthContext: Forced update completed, new type:', newUserType);
    }
  }, [session?.userType, session?.email, session?.userId, session?.name, session?.access, isAuthenticated]);

  // ✅ Real-time event listeners for user type changes
  useEffect(() => {
    const handleUserTypeChanged = async (event: Event) => {
      const customEvent = event as CustomEvent;
      console.log('🔄 AuthContext: REAL-TIME user type changed event:', customEvent.detail);
      
      // ✅ Wait a bit for server session to be updated, then refresh
      setTimeout(async () => {
        await refreshAuthFromServer();
      }, 300);
    };

    const handleSessionUpdated = async (event: Event) => {
      const customEvent = event as CustomEvent;
      console.log('🔄 AuthContext: REAL-TIME session updated event:', customEvent.detail);
      
      // ✅ Immediately refresh from server session
      await refreshAuthFromServer();
    };

    const handleForceRefresh = async () => {
      console.log('🔄 AuthContext: REAL-TIME force refresh triggered');
      await refreshAuthFromServer();
    };

    // ✅ Real-time event listeners (no polling, pure event-driven)
    window.addEventListener('userTypeChanged', handleUserTypeChanged);
    window.addEventListener('sessionUpdated', handleSessionUpdated);
    window.addEventListener('forceAuthRefresh', handleForceRefresh);
    
    return () => {
      window.removeEventListener('userTypeChanged', handleUserTypeChanged);
      window.removeEventListener('sessionUpdated', handleSessionUpdated);
      window.removeEventListener('forceAuthRefresh', handleForceRefresh);
    };
  }, []);

  // ✅ RBAC update when reactive user type changes
  const updateRBACFromSession = async () => {
    if (reactiveUserType && session?.userId) {
      try {
        const { useRBACStore } = await import('../stores/rbac-store');
        const rbacStore = useRBACStore.getState();

        // initializeRBAC creates currentUser (updateUserPermissions only updates an existing one)
        rbacStore.initializeRBAC(session.userId, reactiveUserType as any, [], []);
        console.log('✅ AUTH: RBAC initialized from session');
      } catch (error) {
        console.error('❌ AUTH: Failed to initialize RBAC:', error);
      }
    }
  };

  // ✅ Update RBAC when reactive user type changes (including forced updates)
  useEffect(() => {
    if (reactiveUserType && session?.userId && isAuthenticated) {
      updateRBACFromSession();
    }
  }, [reactiveUserType, session?.userId, isAuthenticated, forceUpdateCounter]);

  // Simple auth state tracking
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    
    setLoading(false);
    setAuthLoading(false);

    return unsubscribe;
  }, [setAuthLoading]);

  // ✅ Enhanced manual refresh (for components that need it)
  const updateAuthState = async () => {
    console.log('🔄 AuthContext: Manual refresh requested');
    await refreshAuthFromServer();
  };

  // ✅ Enhanced manual user type setter with force update
  const setUserType = (type: string) => {
    console.log('🔄 AuthContext: Manual user type set:', {
      newType: type,
      currentType: lastUserTypeRef.current,
      same: type === lastUserTypeRef.current
    });
    
    setReactiveUserType(type);
    
    // ✅ CRITICAL: Force update if same value (handles manual revert)
    if (type === lastUserTypeRef.current) {
      console.log('🔄 AuthContext: Manual set same value, forcing update for revert');
      setForceUpdateCounter(prev => prev + 1);
    }
    
    lastUserTypeRef.current = type;
    lastUpdateSourceRef.current = 'manual-set';
  };

  const setUserData = (data: any) => {
    console.log('🔄 AuthContext: Manual user data set:', data);
    setReactiveUserData(data);
    if (data?.type) {
      setUserType(data.type); // This will handle force update if needed
    }
  };

  // ✅ ENHANCED Google login with popup optimization and comprehensive error handling
  const loginWithGoogle = async () => {
    try {
      console.log('🔄 LOGIN: Starting Google popup login...');
      console.log('🔄 LOGIN: Browser details:', {
        userAgent: navigator.userAgent.substring(0, 50) + '...',
        protocol: window.location.protocol,
        isSecure: window.location.protocol === 'https:' || window.location.hostname === 'localhost'
      });

      // ✅ Enhanced provider configuration for popup
      const enhancedProvider = new GoogleAuthProvider();
      enhancedProvider.setCustomParameters({
        prompt: 'select_account',
        display: 'popup',
        access_type: 'online'
      });
      
      enhancedProvider.addScope('profile');
      enhancedProvider.addScope('email');

      console.log('🔄 LOGIN: Triggering Firebase popup...');
      
      // ✅ Use enhanced provider for popup
      const result = await signInWithPopup(auth, enhancedProvider);
      const user = result.user;
      
      if (!user?.email) {
        throw new Error('No email found in Google account');
      }

      console.log('✅ LOGIN: Google popup successful for:', user.email);
      console.log('✅ LOGIN: Popup window closed automatically');

      // Firebase validation
      console.log('🔍 LOGIN: Checking invitedUsers database for:', user.email);
      const invitedUsersRef = ref(database, "invitedUsers");
      const snapshot = await get(invitedUsersRef);


      if (!snapshot.exists()) {
        console.error('❌ LOGIN: Database error - No invited users collection');
        throw new Error('Database error: No invited users collection');
      }

      const invitedUsers = snapshot.val();
      console.log('🔍 LOGIN: Found invitedUsers collection, searching for user...');

      const invitedUserKey = Object.keys(invitedUsers).find(
        (key) => invitedUsers[key].email === user.email
      );

      if (!invitedUserKey) {
        console.error('❌ LOGIN: User not found in invitedUsers:', user.email);
        await signOut(auth);
        throw new Error('You are not invited to this platform. Please contact an administrator.');
      }

      const userData = invitedUsers[invitedUserKey];
      console.log('✅ LOGIN: User found in database:', { userId: invitedUserKey, type: userData.type, email: user.email });
      
      const idToken = await user.getIdToken();
      
      console.log('🔄 LOGIN: Creating server session with data:', {
        userId: invitedUserKey,
        userType: userData.type,
        email: user.email,
        name: user.displayName || userData.name
      });

      const sessionResponse = await fetch('/api/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          idToken,
          userData: {
            userId: invitedUserKey,
            userType: userData.type,
            email: user.email, // ✅ CRITICAL: Include email in session
            name: user.displayName || userData.name,
            photoURL: user.photoURL || '',
            access: userData.access,
          }
        }),
      });

      if (!sessionResponse.ok) {
        const errorText = await sessionResponse.text();
        console.error('❌ LOGIN: Session creation failed:', errorText);
        throw new Error('Failed to create server session: ' + errorText);
      }

      const sessionData = await sessionResponse.json();
      console.log('✅ LOGIN: Server session created successfully:', sessionData);

      // Update user data in Firebase
      const updates = {
        [`invitedUsers/${invitedUserKey}/name`]: user.displayName || userData.name,
        [`invitedUsers/${invitedUserKey}/profileImage`]: user.photoURL || userData.profileImage,
        [`invitedUsers/${invitedUserKey}/status`]: "Joined",
        [`invitedUsers/${invitedUserKey}/joiningdate`]: new Date().toLocaleDateString(),
        [`invitedUsers/${invitedUserKey}/lastSeen`]: Date.now(),
        [`invitedUsers/${invitedUserKey}/isOnline`]: true
      };

      await update(ref(database), updates);

      console.log('✅ LOGIN: User data updated in Firebase');

      // ✅ Set auth state BEFORE signing out Firebase
      setReactiveUserType(userData.type);
      setReactiveUserData({
        type: userData.type,
        email: user.email,
        id: invitedUserKey,
        name: user.displayName || userData.name,
        photoURL: user.photoURL || '',
        access: userData.access
      });

      console.log('✅ LOGIN: Complete, redirecting to home...');

      // Force page reload to refresh session context
      window.location.href = "/home";
      
      return result;
    } catch (error: any) {
      console.error('❌ LOGIN: Google login error:', error);
      console.error('❌ LOGIN: Error details:', {
        message: error?.message,
        code: error?.code,
        stack: error?.stack?.substring(0, 200)
      });

      // ✅ Enhanced error handling for popup-specific issues
      let enhancedError = error;
      
      if (error.code === 'auth/popup-blocked') {
        enhancedError = new Error('Popup was blocked by your browser. Please allow popups for this site and try again.');
        console.error('❌ LOGIN: Popup blocked - user needs to enable popups');
      } else if (error.code === 'auth/popup-closed-by-user') {
        enhancedError = new Error('Sign-in was cancelled. Please try again.');
        console.log('ℹ️ LOGIN: User cancelled popup');
      } else if (error.code === 'auth/cancelled-popup-request') {
        enhancedError = new Error('Another sign-in popup is already open. Please close it and try again.');
        console.error('❌ LOGIN: Multiple popups detected');
      } else if (error.code === 'auth/unauthorized-domain') {
        enhancedError = new Error('This domain is not authorized for Google sign-in. Please contact support.');
        console.error('❌ LOGIN: Domain not authorized');
      } else if (error.code === 'auth/operation-not-supported-in-this-environment') {
        enhancedError = new Error('Google sign-in is not supported in this browser. Please try a different browser.');
        console.error('❌ LOGIN: Environment not supported');
      }
      
      await signOut(auth);
      throw enhancedError;
    }
  };

  const login = async (email: string, password: string) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      return result;
    } catch (error) {
      console.error('❌ Email/password login error:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/session', { 
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      // Clean up stores
      try {
        const { useRBACStore } = await import('../stores/rbac-store');
        const { useUserDataStore } = await import('../stores/user-data-store');
        
        useRBACStore.getState().resetRBAC();
        useUserDataStore.getState().stopUserDataSubscription();
        useUserDataStore.getState().stopPresenceTracking();
      } catch (error) {
        console.error('Error clearing stores:', error);
      }
      
      await signOut(auth);
      
      // Clear caches
      if (typeof window !== 'undefined' && "caches" in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
      }
      
      // Reset auth state
      setReactiveUserType(null);
      setReactiveUserData(null);
      lastUserTypeRef.current = null;
      setForceUpdateCounter(0);

      console.log('✅ Logout complete, redirecting to root...');
      window.location.href = "/";
    } catch (error) {
      console.error('❌ Logout error:', error);
      // Redirect to root even on error
      window.location.href = "/";
    }
  };

  const value: AuthContextType = {
    currentUser,
    login,
    loginWithGoogle,
    logout,
    loading,
    userType: reactiveUserType,
    userData: reactiveUserData,
    updateAuthState,
    setUserType,
    setUserData,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
