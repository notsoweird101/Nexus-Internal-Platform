"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useRouter } from "next/navigation";
import { LayoutDashboard } from "lucide-react";
import { useFirebaseEmulators } from '@/app/utils/init-firebase';
import "./page.css";
import {
  CalendarWindow,
  DocumentWindow,
  FormWindow,
  MessageWindow,
  SidebarWindow,
  SpreadsheetWindow,
} from "./floatingWindows";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const { push } = useRouter();
  
  // Use the AuthContext login function
  const { loginWithGoogle, login } = useAuth();
  const [errorMessage, setErrorMessage] = useState('');

  const handleLocalLogin = async (role: 'admin' | 'member') => {
    setLoading(true);
    setErrorMessage('');
    try {
      await login(`${role}@example.test`, 'NexusLocalOnly!2026');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Local sign in failed. Run npm run local.');
      setLoading(false);
    }
  };
  
  const phrases = [
    "Hello!",
    "नमस्ते!",
    "Hola!",
    "你好!",
    "مرحبا",
    "Olá!",
    "Здравствуйте!",
    "こんにちは!",
    "Hallo!",
    "Bonjour!",
    "Xin chào!",
    "안녕하세요!",
    "Ciao!",
  ];
  
  const [index, setIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [typing, setTyping] = useState(true);


  // Enhanced login handler with popup-specific error handling
  const handleGoogleLogin = async () => {
    setLoading(true);

    try {
      console.log('🔄 LoginPage: Calling loginWithGoogle...');
      // Call loginWithGoogle immediately (no delays to prevent popup blocker)
      await loginWithGoogle();
      console.log('✅ LoginPage: loginWithGoogle completed');

    } catch (error: any) {
      console.error('❌ LoginPage: Login failed:', error);
      console.error('❌ LoginPage: Error message:', error?.message);

      // Show error to user
      setErrorMessage(error?.message || 'Login failed. Please try again.');

      // Reset loading state on error
      setLoading(false);
    }
  };

  // Typing animation effect
  useEffect(() => {
    let timeout: NodeJS.Timeout;
    
    if (typing) {
      if (displayText.length < phrases[index].length) {
        timeout = setTimeout(() => {
          setDisplayText(phrases[index].slice(0, displayText.length + 1));
        }, 100);
      } else {
        timeout = setTimeout(() => {
          setTyping(false);
        }, 1000);
      }
    } else {
      if (displayText.length > 0) {
        timeout = setTimeout(() => {
          setDisplayText(displayText.slice(0, -1));
        }, 50);
      } else {
        setTyping(true);
        setIndex((prev) => (prev + 1) % phrases.length);
      }
    }
    
    return () => clearTimeout(timeout);
  }, [displayText, typing, index, phrases]);

  return (
    <div className="fixed inset-0 flex items-center justify-center text-white font-sans overflow-hidden font-manrope z-50">
      {/* Lazy-loaded floating windows */}
      <div className="fixed inset-0 z-10">
        <Suspense fallback={null}>
          <FormWindow />
          <SidebarWindow />
          <SpreadsheetWindow />
          <DocumentWindow />
          <MessageWindow />
          <CalendarWindow />
        </Suspense>
      </div>
      
      <div className="w-[90vw] sm:w-[80vw] md:w-[70vw] lg:w-[60vw] xl:w-[55vw] min-h-[50vh] grid grid-cols-1 lg:grid-cols-2 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl border border-white/10 z-[1000]">
        {/* Left Section - Greeting */}
        <div className="bg-zinc-900/50 p-8 sm:p-10 lg:p-12 flex flex-col items-center justify-center text-center">
          <div className="mb-6 min-h-[4rem] sm:min-h-[5rem] lg:min-h-[6rem] flex items-center justify-center">
            <h1 className="typing text-3xl sm:text-4xl lg:text-5xl font-light text-orange-300">
              {displayText || "\u00A0"}
            </h1>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold font-manrope text-white tracking-wide">
            Nexus
          </h2>
        </div>

        {/* Right Section - Login */}
        <div className="bg-zinc-800/50 p-8 sm:p-10 lg:p-12 flex flex-col justify-center items-center">
          {/* Brand mark */}
          <div className="flex flex-col items-center mb-8 lg:mb-10">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 shadow-lg">
              <LayoutDashboard className="w-8 h-8 sm:w-10 sm:h-10 text-orange-300" strokeWidth={1.5} />
            </div>
            <p className="text-zinc-400 text-xs sm:text-sm tracking-widest uppercase font-manrope">
              Internal Platform
            </p>
          </div>

          {useFirebaseEmulators ? (
            <div className="w-full max-w-xs space-y-3">
              <p className="text-center text-xs leading-relaxed text-amber-200">Local sandbox · fictional accounts<br />Real Firebase emulators, no company services</p>
              <button type="button" disabled={loading} onClick={() => handleLocalLogin('admin')} className="w-full rounded-xl bg-orange-200 py-3 text-sm font-semibold text-zinc-900 disabled:opacity-50">{loading ? 'Signing in…' : 'Explore as administrator'}</button>
              <button type="button" disabled={loading} onClick={() => handleLocalLogin('member')} className="w-full rounded-xl border border-white/20 bg-white/5 py-3 text-sm text-white disabled:opacity-50">Explore as team member</button>
              <p className="text-center text-xs text-zinc-400">Changes persist in your local sandbox only.</p>
            </div>
          ) : (
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className={`
              group w-52 sm:w-56 md:w-60 lg:w-64 
              ${loading 
                ? 'bg-gray-100 cursor-not-allowed' 
                : 'bg-white hover:bg-gray-50'
              } 
              text-gray-800 font-medium py-2 sm:py-2.5 px-3 sm:px-4 
              rounded-xl border border-white/20 shadow-lg 
              transition-transform duration-200 ease-out
              flex items-center justify-center gap-2 sm:gap-3 
              whitespace-nowrap
              ${!loading ? 'hover:scale-[1.02] hover:shadow-xl' : ''}
              will-change-transform
            `}
            style={{
              transition: loading ? 'none' : 'transform 0.2s ease-out, box-shadow 0.2s ease-out'
            }}
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-gray-400 border-t-gray-700 rounded-full animate-spin"></div>
                <span className="text-sm sm:text-base">
                  Signing in...
                </span>
              </>
            ) : (
              <>
                <img
                  src="https://developers.google.com/identity/images/g-logo.png"
                  alt="Google logo"
                  className="w-4 sm:w-5 h-4 sm:h-5"
                  loading="eager"
                />
                <span className="text-sm sm:text-base">
                  Continue with Google
                </span>
              </>
            )}
          </button>
          )}
          {errorMessage && <p role="alert" className="mt-4 max-w-xs text-center text-sm text-red-300">{errorMessage}</p>}

        </div>
      </div>
    </div>
  );
}
