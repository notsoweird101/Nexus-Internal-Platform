import React, { useState, useEffect, useRef } from 'react';

interface Position {
  x: number;
  y: number;
}

interface FloatingWindowProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  amplitude?: number;
}

interface AnimatedCursorProps {
  path?: Position[];
  delay?: number;
}

interface BrowserWindowProps {
  children: React.ReactNode;
  className?: string;
  cursorPath?: Position[];
}

const FloatingWindow: React.FC<FloatingWindowProps> = ({ 
  children, 
  className = '', 
  delay = 0, 
  amplitude = 15 
}) => {
  const [offset, setOffset] = useState<Position>({ x: 0, y: 0 });
  
  useEffect(() => {
    const timer = setTimeout(() => {
      const animate = () => {
        const time = Date.now() * 0.0008 + delay;
        setOffset({
          x: Math.sin(time * 0.7) * amplitude * 0.3,
          y: Math.sin(time) * amplitude
        });
        requestAnimationFrame(animate);
      };
      animate();
    }, delay * 100);
    
    return () => clearTimeout(timer);
  }, [delay, amplitude]);
  
  return (
    <div 
      className={`${className} transition-transform duration-100`}
      style={{ 
        transform: `translate(${offset.x}px, ${offset.y}px)`,
      }}
    >
      {children}
    </div>
  );
};

const AnimatedCursor: React.FC<AnimatedCursorProps> = ({ path = [], delay = 0 }) => {
  const [position, setPosition] = useState<Position>(path[0] || { x: 20, y: 20 });
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const pathIndex = useRef<number>(0);
  
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(true);
      
      const animateToNextPoint = () => {
        if (path.length === 0) return;
        
        const targetPoint = path[pathIndex.current];
        const duration = 1800 + Math.random() * 800;
        const startTime = Date.now();
        const startPos = { ...position };
        
        const animate = () => {
          const now = Date.now();
          const elapsed = now - startTime;
          const progress = Math.min(elapsed / duration, 1);
          
          const easeInOutCubic = (t: number): number => 
            t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
          const easedProgress = easeInOutCubic(progress);
          
          setPosition({
            x: startPos.x + (targetPoint.x - startPos.x) * easedProgress,
            y: startPos.y + (targetPoint.y - startPos.y) * easedProgress
          });
          
          if (progress < 1) {
            requestAnimationFrame(animate);
          } else {
            pathIndex.current = (pathIndex.current + 1) % path.length;
            setTimeout(animateToNextPoint, 400 + Math.random() * 600);
          }
        };
        
        animate();
      };
      
      if (path.length > 0) {
        animateToNextPoint();
      }
    }, delay);
    
    return () => clearTimeout(timer);
  }, [delay, path, position]);
  
  return (
    <div
      className={`absolute pointer-events-none transition-opacity duration-500 z-10 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ left: position.x, top: position.y }}
    >
      <div className="w-4 h-4 relative">
        <svg width="16" height="16" viewBox="0 0 16 16" className="text-gray-700">
          <path d="M0 0L6 14L8 8L14 6L0 0Z" fill="currentColor" />
          <path d="M0 0L6 14L8 8L14 6L0 0Z" fill="white" stroke="currentColor" strokeWidth="0.3" />
        </svg>
      </div>
    </div>
  );
};

const BrowserWindow: React.FC<BrowserWindowProps> = ({ 
  children, 
  className = '', 
  cursorPath = [] 
}) => (
  <div className={`bg-white rounded-lg shadow-xl overflow-hidden relative ${className}`}>
    <AnimatedCursor path={cursorPath} delay={Math.random() * 3000} />
    <div className="bg-gray-200 px-3 py-2 flex items-center gap-2">
      <div className="flex gap-1.5">
        <div className="w-3 h-3 rounded-full bg-red-400"></div>
        <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
        <div className="w-3 h-3 rounded-full bg-green-400"></div>
      </div>
    </div>
    <div className="bg-white">
      {children}
    </div>
  </div>
);

// Navigation Header


// Top-left form window
const FormWindow: React.FC = () => (
  <div className="p-4 w-64 h-80">
    <div className="space-y-3">
      <div className="h-3 bg-gray-300 rounded w-20"></div>
      <div className="border border-gray-300 rounded px-3 py-2 h-8 bg-white relative">
        <div className="h-3 bg-gray-400 rounded w-16"></div>
      </div>
      <div className="border border-gray-300 rounded px-3 py-2 h-16 bg-white"></div>
      <div className="border-2 border-dashed border-gray-300 rounded-lg h-20 flex items-center justify-center bg-gray-50">
        <div className="text-xs text-gray-400">...</div>
      </div>
      <div className="bg-gray-300 rounded px-4 py-2 w-14 h-6"></div>
    </div>
  </div>
);

// Bottom-left sidebar window
const SidebarWindow: React.FC = () => (
  <div className="w-56 h-96 bg-white p-4">
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <div className="w-8 h-8 border border-gray-300 rounded flex items-center justify-center">
          <svg className="w-5 h-5 text-gray-600" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <circle cx="12" cy="12" r="10"/>
            <path d="M2 12h20"/>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
          </svg>
        </div>
        <div className="text-gray-600 text-xl">*</div>
      </div>
      <div className="flex items-center gap-4">
        <div className="w-8 h-8 border border-gray-300 rounded flex items-center justify-center">
          <svg className="w-5 h-5 text-gray-600" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M12 2L2 7l10 5 10-5-10-5z"/>
            <path d="M2 17l10 5 10-5"/>
            <path d="M2 12l10 5 10-5"/>
          </svg>
        </div>
      </div>
    </div>
  </div>
);

// Bottom center spreadsheet
const SpreadsheetWindow: React.FC = () => (
  <div className="w-96 h-56">
    <div className="grid grid-cols-5 bg-gray-100">
      <div className="p-2 text-center text-xs font-medium border-r border-gray-300 h-8"></div>
      {['A', 'B', 'C', 'D'].map((col: string) => (
        <div key={col} className="p-2 text-center text-xs font-medium border-r border-gray-300 h-8">{col}</div>
      ))}
    </div>
    {[1, 2, 3].map((row: number) => (
      <div key={row} className="grid grid-cols-5">
        <div className="p-2 text-xs text-gray-500 bg-gray-50 border-r border-b border-gray-200 h-10 flex items-center justify-center">{row}</div>
        {[1, 2, 3, 4].map((col: number) => (
          <div key={col} className="p-2 border-r border-b border-gray-200 h-10 flex items-center">
            <div className={`h-2.5 rounded bg-gray-400 ${
              col === 1 ? 'w-12' : col === 2 ? 'w-8' : col === 3 ? 'w-10' : 'w-14'
            }`}></div>
          </div>
        ))}
      </div>
    ))}
  </div>
);

// Auto-scrolling document window (top-right)
const ScrollingDocumentWindow: React.FC = () => {
  const [scrollPosition, setScrollPosition] = useState<number>(0);
  const [scrollDirection, setScrollDirection] = useState<number>(1);
  
  useEffect(() => {
    const interval = setInterval(() => {
      setScrollPosition((prev: number) => {
        const newPos = prev + (scrollDirection * 2);
        if (newPos >= 150) {
          setScrollDirection(-1);
          return 150;
        } else if (newPos <= 0) {
          setScrollDirection(1);
          return 0;
        }
        return newPos;
      });
    }, 50);
    
    return () => clearInterval(interval);
  }, [scrollDirection]);
  
  return (
    <div className="w-80 h-64 p-4 relative">
      <div className="h-full overflow-hidden relative bg-gray-50">
        <div 
          className="space-y-2 transition-transform duration-100 p-3"
          style={{ transform: `translateY(-${scrollPosition}px)` }}
        >
          {Array.from({ length: 25 }, (_, i: number) => (
            <div key={i} className={`h-2.5 bg-gray-300 rounded ${
              i % 4 === 0 ? 'w-full' : i % 4 === 1 ? 'w-3/4' : i % 4 === 2 ? 'w-5/6' : 'w-2/3'
            }`}></div>
          ))}
        </div>
        <div className="absolute right-1 top-2 w-1.5 h-48 bg-gray-200 rounded">
          <div 
            className="w-1.5 h-12 bg-gray-500 rounded transition-all duration-100"
            style={{ transform: `translateY(${scrollPosition * 0.8}px)` }}
          ></div>
        </div>
      </div>
    </div>
  );
};

// Message interface with typing (middle-right, overlapping)
const MessageWindow: React.FC = () => {
  const [typingText, setTypingText] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const targetText = "Try";
  
  useEffect(() => {
    let timeout: NodeJS.Timeout;
    if (typingText.length < targetText.length) {
      setIsTyping(true);
      timeout = setTimeout(() => {
        setTypingText(targetText.slice(0, typingText.length + 1));
      }, 200);
    } else {
      setIsTyping(false);
      timeout = setTimeout(() => {
        setTypingText('');
      }, 2000);
    }
    
    return () => clearTimeout(timeout);
  }, [typingText, targetText]);
  
  return (
    <div className="w-80 h-96 bg-white">
      <div className="h-full flex flex-col justify-end p-4">
        <div className="space-y-2 mb-4">
          <div className="h-2.5 bg-gray-300 rounded w-full"></div>
          <div className="h-2.5 bg-gray-300 rounded w-3/4"></div>
          <div className="h-2.5 bg-gray-300 rounded w-5/6"></div>
          <div className="h-2.5 bg-gray-300 rounded w-2/3"></div>
          <div className="h-2.5 bg-gray-300 rounded w-full"></div>
          <div className="h-2.5 bg-gray-300 rounded w-4/5"></div>
        </div>
        <div className="border border-gray-300 rounded px-3 py-2 bg-gray-50 flex items-center">
          <span className="text-sm text-gray-600">
            {typingText}
            {isTyping && <span className="animate-pulse">|</span>}
          </span>
          <div className="ml-auto">
            <svg className="w-4 h-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path d="M12 19l7-7 3 3-7 7-3-3z"/>
              <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};

// Interactive calendar (bottom-right)
const InteractiveCalendar: React.FC = () => {
  const [clickedDates, setClickedDates] = useState<Set<number>>(new Set());
  const clickableDates = [8, 15, 22, 29, 36];
  const [currentClickIndex, setCurrentClickIndex] = useState<number>(0);
  
  useEffect(() => {
    const interval = setInterval(() => {
      const dateToClick = clickableDates[currentClickIndex];
      setClickedDates((prev: Set<number>) => {
        const newSet = new Set(prev);
        if (newSet.has(dateToClick)) {
          newSet.delete(dateToClick);
        } else {
          newSet.add(dateToClick);
        }
        return newSet;
      });
      setCurrentClickIndex((prev: number) => (prev + 1) % clickableDates.length);
    }, 1200);
    
    return () => clearInterval(interval);
  }, [currentClickIndex, clickableDates]);
  
  return (
    <div className="w-72 h-64 p-4">
      <div className="grid grid-cols-7 gap-2 mb-3">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day: string, i: number) => (
          <div key={i} className="text-center text-xs text-gray-500 p-1 h-6">{day}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 42 }, (_, i: number) => (
          <div key={i} className="aspect-square flex items-center justify-center h-7">
            <div className={`w-5 h-5 rounded-full transition-all duration-300 cursor-pointer ${
              clickedDates.has(i) ? 'bg-red-500' : 
              clickableDates.includes(i) ? 'bg-gray-300 hover:bg-gray-400' : 'bg-gray-100'
            }`}>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const DynamicHomepage: React.FC = () => {
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  
  useEffect(() => {
    setIsLoaded(true);
  }, []);
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black overflow-hidden relative">
      
      {/* Navigation Header */}
      
      {/* LEFT SIDE - 2 windows */}
      
      {/* Top-left form window */}
      <FloatingWindow 
        className="absolute top-32 left-8"
        delay={0}
        amplitude={12}
      >
        <BrowserWindow 
          cursorPath={[
            { x: 50, y: 100 },
            { x: 120, y: 140 },
            { x: 180, y: 180 },
            { x: 50, y: 100 }
          ]}
        >
          <FormWindow />
        </BrowserWindow>
      </FloatingWindow>

      {/* Bottom-left sidebar */}
      <FloatingWindow 
        className="absolute bottom-24 left-16"
        delay={1}
        amplitude={15}
      >
        <BrowserWindow 
          cursorPath={[
            { x: 40, y: 60 },
            { x: 80, y: 120 },
            { x: 40, y: 180 },
            { x: 40, y: 60 }
          ]}
        >
          <SidebarWindow />
        </BrowserWindow>
      </FloatingWindow>

      {/* Bottom center spreadsheet */}
      <FloatingWindow 
        className="absolute bottom-16 left-1/2 transform -translate-x-1/2"
        delay={2}
        amplitude={18}
      >
        <BrowserWindow 
          cursorPath={[
            { x: 60, y: 80 },
            { x: 160, y: 100 },
            { x: 260, y: 120 },
            { x: 160, y: 140 },
            { x: 60, y: 80 }
          ]}
        >
          <SpreadsheetWindow />
        </BrowserWindow>
      </FloatingWindow>

      {/* RIGHT SIDE - 3 windows */}

      {/* Top-right document with auto-scrolling */}
      <FloatingWindow 
        className="absolute top-32 right-8 z-10"
        delay={3}
        amplitude={16}
      >
        <BrowserWindow 
          cursorPath={[
            { x: 300, y: 200 },
            { x: 320, y: 180 },
            { x: 300, y: 200 }
          ]}
        >
          <ScrollingDocumentWindow />
        </BrowserWindow>
      </FloatingWindow>

      {/* Middle-right message window (overlapping) */}
      <FloatingWindow 
        className="absolute top-1/2 right-4 transform -translate-y-1/2 z-20"
        delay={4}
        amplitude={14}
      >
        <BrowserWindow 
          cursorPath={[
            { x: 300, y: 350 },
            { x: 320, y: 370 },
            { x: 340, y: 350 },
            { x: 300, y: 350 }
          ]}
        >
          <MessageWindow />
        </BrowserWindow>
      </FloatingWindow>

      {/* Bottom-right interactive calendar */}
      <FloatingWindow 
        className="absolute bottom-20 right-16 z-10"
        delay={5}
        amplitude={20}
      >
        <BrowserWindow 
          cursorPath={[
            { x: 120, y: 140 },
            { x: 160, y: 180 },
            { x: 200, y: 160 },
            { x: 160, y: 120 },
            { x: 120, y: 140 }
          ]}
        >
          <InteractiveCalendar />
        </BrowserWindow>
      </FloatingWindow>

      {/* Center Content */}

    </div>
  );
};

export default DynamicHomepage;