'use client';

import { useState, useEffect } from 'react';
import { Clock, Wrench } from 'lucide-react';

export default function AttendancePage() {
  const [progress, setProgress] = useState(0);
  const [dots, setDots] = useState('');

  // Smooth progress animation
  useEffect(() => {
    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return prev + 0.5;
      });
    }, 50);

    return () => clearInterval(progressInterval);
  }, []);

  // Animated dots
  useEffect(() => {
    const dotInterval = setInterval(() => {
      setDots(prev => (prev.length >= 3 ? '' : prev + '.'));
    }, 500);

    return () => clearInterval(dotInterval);
  }, []);

  return (
    <div className="bg-zinc-950/50 min-h-screen flex items-center justify-center p-6">
      {/* ✅ Main Content */}
      <div className="relative z-10 text-center max-w-2xl mx-auto">
        {/* ✅ Animated Icon Container */}
        <div className="mb-12 relative inline-block">
          {/* Rotating outer ring */}
          <div 
            className="absolute inset-0 rounded-full border border-white/10 animate-spin-slow" 
            style={{ width: '140px', height: '140px', left: '-10px', top: '-10px' }} 
          />
          
          {/* Pulsing ring */}
          <div 
            className="absolute inset-0 rounded-full border border-white/5 animate-ping" 
            style={{ animationDuration: '3s' }} 
          />
          
          {/* Main icon container */}
          <div className="relative inline-flex items-center justify-center w-32 h-32 rounded-full bg-zinc-950/50 backdrop-blur-xl border border-white/10">
            <Clock 
              className="h-16 w-16 text-white/80 animate-pulse" 
              style={{ animationDuration: '2s' }} 
            />
            
            {/* Small accent icon */}
            <Wrench 
              className="h-7 w-7 text-white/60 absolute -bottom-1 -right-1 bg-zinc-950/50 rounded-full p-1 border border-white/10"
              style={{ animation: 'bounce 2s ease-in-out infinite' }}
            />
          </div>
        </div>

        {/* ✅ Title */}
        <h1 className="text-3xl md:text-6xl font-bold mb-4 text-white/90 tracking-tight">
          Attendance System
        </h1>

        {/* ✅ Subtitle */}
        <div className="mb-12">
          <p className="text-lg md:text-2xl text-white/50 font-light inline-flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-white/30 animate-pulse" />
            Work in Progress
            <span className="inline-block w-2 h-2 rounded-full bg-white/30 animate-pulse" 
                  style={{ animationDelay: '0.5s' }} />
          </p>
        </div>

        {/* ✅ Building message */}
        <div className="mb-10">
          <p className="text-base text-white/40 font-mono">
            Building something amazing{dots}
          </p>
        </div>

        {/* ✅ Elegant Progress Bar */}
        <div className="mb-12 max-w-md mx-auto">
          <div className="relative h-1 bg-zinc-950/50 rounded-full overflow-hidden border border-white/10 backdrop-blur-sm">
            {/* Progress fill */}
            <div
              className="absolute inset-y-0 left-0 bg-white/80 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            >
              {/* Shimmer effect */}
              <div 
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent"
                style={{ animation: 'shimmer 2s ease-in-out infinite' }}
              />
            </div>
          </div>
          
          {/* Progress percentage */}
          <div className="mt-4 text-sm text-white/30 font-mono tabular-nums">
            {Math.floor(progress)}%
          </div>
        </div>

        {/* ✅ Information Card */}
        <div className="bg-zinc-950/50 backdrop-blur-xl border border-white/10 rounded-2xl p-8 max-w-2xl mx-auto">
          <p className="text-white/60 mb-6 leading-relaxed text-sm md:text-base">
            We're crafting a powerful attendance management system with advanced features 
            to streamline your workforce operations.
          </p>
          
          {/* Coming features tags */}
          <div className="flex flex-wrap gap-2 justify-center mb-6">
            {['Real-time Sync', 'Smart Reports', 'Mobile App', 'Leave Management'].map((feature, idx) => (
              <span
                key={idx}
                className="px-4 py-2 bg-zinc-950/50 text-white/40 rounded-full border border-white/10 text-xs font-medium hover:bg-white/5 hover:border-white/20 transition-all duration-300"
              >
                {feature}
              </span>
            ))}
          </div>

          {/* Launch info */}
          <div className="pt-6 border-t border-white/10">
            <p className="text-white/30 text-xs">
              Expected Launch: <span className="text-white/50 font-medium">Coming Soon</span>
            </p>
          </div>
        </div>

        {/* ✅ Contact Footer */}
        <div className="mt-12 text-white/20 text-sm">
          <p>Questions? Reach out to your HR department</p>
        </div>
      </div>

      {/* ✅ Clean CSS Animations */}
      <style jsx>{`
        @keyframes shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(200%);
          }
        }

        @keyframes bounce {
          0%, 100% {
            transform: translateY(0) rotate(-15deg);
          }
          50% {
            transform: translateY(-12px) rotate(-15deg);
          }
        }

        @keyframes spin-slow {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        .animate-spin-slow {
          animation: spin-slow 20s linear infinite;
        }
      `}</style>
    </div>
  );
}
