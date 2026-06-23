// components/Loading.tsx - Updated with conditional header
import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useServerSession } from "@/app/_providers/SessionClientProvider";
import Header from "@/app/components/Header/Header";

function Loading() {
  const pathname = usePathname();
  const { isAuthenticated, loading } = useServerSession(); // Add session check
  const [spinSpeed, setSpinSpeed] = useState(0.8);
  const [loadingMessage, setLoadingMessage] = useState("generating contents for");

  const getSectionFromRoute = (route: string | null): string => {
    if (!route) return "dashboard";
    const path = route.replace(/^\/+/, ''); 
    const firstSegment = path.split('/')[0];
    return firstSegment || "dashboard";
  };

  useEffect(() => {
    const speeds = [0.5, 0.7, 0.8, 1.0];
    const randomSpeed = speeds[Math.floor(Math.random() * speeds.length)];
    setSpinSpeed(randomSpeed);
    
    const speedInterval = setInterval(() => {
      const newSpeed = speeds[Math.floor(Math.random() * speeds.length)];
      setSpinSpeed(newSpeed);
    }, 3000);

    return () => clearInterval(speedInterval);
  }, [pathname]);

  return (
    <>
      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out forwards;
        }

        .no-animation {
          animation: none !important;
        }
      `}</style>

      <div className="flex-1 flex flex-col text-white min-h-screen">
        {/* ✅ Only show Header if user is authenticated */}
        {isAuthenticated && !loading && (
          <div className="no-animation">
            <Header />
          </div>
        )}
        
        {/* Loading Content */}
        <div className={`flex-1 flex flex-col items-center justify-center bg-zinc-950/50 animate-fadeIn ${
          isAuthenticated ? 'pt-[8vh]' : 'pt-0'
        }`}>
          <div className="back"></div>
          
          <div className="flex flex-col gap-8 justify-center items-center">
            <img
              src="/square-logo.png"
              alt="Nexus"
              className="h-32 w-32"
              style={{
                animation: `spin ${spinSpeed}s linear infinite`,
                transition: 'animation-duration 0.3s ease-in-out'
              }}
            />
            
            <div className="text-sm text-zinc-400 mt-4 capitalize">
              {isAuthenticated ? 
                `${loadingMessage} ${getSectionFromRoute(pathname)}` : 
                "preparing login"
              }
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default Loading;
