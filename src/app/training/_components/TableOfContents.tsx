"use client";

import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';

interface Heading {
  id: string;
  text: string;
  level: number;
}

export default function TableOfContents() {
  const searchParams = useSearchParams();
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);
  const tooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitializedRef = useRef(false);

  // Extract headings from content - triggered by section changes via searchParams
  useEffect(() => {
    const updateHeadings = () => {
      const contentElement = document.querySelector('.documentation-content');
      if (!contentElement) {
        setHeadings([]);
        return;
      }

      const headingElements = contentElement.querySelectorAll('h2, h3');
      const headingData: Heading[] = [];

      headingElements.forEach((heading, index) => {
        const level = parseInt(heading.tagName.substring(1));
        const text = heading.textContent || '';
        let id = heading.id;

        // Generate ID if it doesn't exist
        if (!id) {
          id = `heading-${text.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${index}`;
          heading.id = id;
        }

        headingData.push({ id, text, level });
      });

      setHeadings(headingData);
      isInitializedRef.current = false; // Reset initialization flag when headings change
    };

    // Update headings when section changes
    // Using multiple timeouts to catch the content at different stages of rendering
    const timer1 = setTimeout(updateHeadings, 100);
    const timer2 = setTimeout(updateHeadings, 350);
    const timer3 = setTimeout(updateHeadings, 500);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, [searchParams]); // React to URL changes

  // Update active heading based on scroll position
  useEffect(() => {
    if (headings.length === 0) return;

    const handleScroll = () => {
      const scrollContainer = document.getElementById('training-content-scroll');
      if (!scrollContainer) return;

      const scrollTop = scrollContainer.scrollTop;
      const offset = 200; // Offset from top to determine "active" heading

      // Get all heading positions
      const positions: { id: string; top: number }[] = [];

      headings.forEach((heading) => {
        const element = document.getElementById(heading.id);
        if (element) {
          const rect = element.getBoundingClientRect();
          const containerRect = scrollContainer.getBoundingClientRect();
          const absoluteTop = scrollTop + rect.top - containerRect.top;
          positions.push({ id: heading.id, top: absoluteTop });
        }
      });

      if (positions.length === 0) return;

      // Find the active heading (the last one that's above the scroll position + offset)
      let newActiveId = positions[0].id;

      for (const pos of positions) {
        if (pos.top <= scrollTop + offset) {
          newActiveId = pos.id;
        } else {
          break;
        }
      }

      setActiveId(newActiveId);
    };

    // Set initial active heading
    const initializeActiveHeading = () => {
      if (isInitializedRef.current) return;

      const hash = window.location.hash;

      if (hash) {
        // If there's a hash, set that heading as active
        const headingId = hash.substring(1);
        const heading = headings.find(h => h.id === headingId);
        if (heading) {
          setActiveId(headingId);
          isInitializedRef.current = true;
          return;
        }
      }

      // Otherwise, calculate based on scroll position
      handleScroll();
      isInitializedRef.current = true;
    };

    const scrollContainer = document.getElementById('training-content-scroll');
    if (!scrollContainer) return;

    // Initialize after a delay to ensure everything is rendered
    const initTimer = setTimeout(initializeActiveHeading, 400);

    // Add scroll listener
    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      clearTimeout(initTimer);
      scrollContainer.removeEventListener('scroll', handleScroll);
    };
  }, [headings]);

  // Listen for hash changes
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash) {
        const headingId = hash.substring(1);
        const heading = headings.find(h => h.id === headingId);
        if (heading) {
          setActiveId(headingId);
        }
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [headings]);

  const scrollToHeading = (id: string) => {
    const element = document.getElementById(id);
    const scrollContainer = document.getElementById('training-content-scroll');

    if (element && scrollContainer) {
      const rect = element.getBoundingClientRect();
      const containerRect = scrollContainer.getBoundingClientRect();
      const scrollTop = scrollContainer.scrollTop;
      const absoluteTop = scrollTop + rect.top - containerRect.top;
      const offset = 100;

      scrollContainer.scrollTo({
        top: absoluteTop - offset,
        behavior: 'smooth'
      });

      // Update URL hash without triggering navigation
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  const handleMouseEnterIndicator = () => {
    if (tooltipTimeoutRef.current) {
      clearTimeout(tooltipTimeoutRef.current);
    }
    setIsTooltipVisible(true);
  };

  const handleMouseLeaveIndicator = () => {
    // Delay hiding to allow mouse to move to tooltip
    tooltipTimeoutRef.current = setTimeout(() => {
      setIsTooltipVisible(false);
    }, 150);
  };

  const handleMouseEnterTooltip = () => {
    if (tooltipTimeoutRef.current) {
      clearTimeout(tooltipTimeoutRef.current);
    }
    setIsTooltipVisible(true);
  };

  const handleMouseLeaveTooltip = () => {
    setIsTooltipVisible(false);
  };

  if (headings.length === 0) return null;

  const activeIndex = headings.findIndex(h => h.id === activeId);
  const progressPercentage = activeIndex >= 0 ? ((activeIndex + 1) / headings.length) * 100 : 0;

  return (
    <>
      {/* Minimal Dash Indicators */}
      <aside
        className="fixed right-6 top-1/2 -translate-y-1/2 z-10 hidden xl:flex flex-col items-end gap-2"
        onMouseEnter={handleMouseEnterIndicator}
        onMouseLeave={handleMouseLeaveIndicator}
      >
        {headings.map((heading) => {
          const isActive = activeId === heading.id;
          const isH3 = heading.level === 3;

          return (
            <button
              key={heading.id}
              onClick={() => scrollToHeading(heading.id)}
              className="group relative"
            >
              <motion.div
                className={`transition-all duration-200 rounded-full ${
                  isH3
                    ? 'w-3 h-0.5'
                    : 'w-6 h-0.5'
                } ${
                  isActive
                    ? 'bg-blue-400'
                    : 'bg-zinc-600 group-hover:bg-zinc-400'
                }`}
                whileHover={{ scale: 1.2 }}
              />
            </button>
          );
        })}
      </aside>

      {/* Floating Tooltip - Fixed Position */}
      <AnimatePresence>
        {isTooltipVisible && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.2 }}
            className="fixed right-16 top-1/2 -translate-y-1/2 z-20 pointer-events-auto hidden xl:block w-[15vw]"
            onMouseEnter={handleMouseEnterTooltip}
            onMouseLeave={handleMouseLeaveTooltip}
          >
            <div className="bg-zinc-950/50 backdrop-blur-xl border border-white/10 rounded-lg shadow-2xl h-[40vh] flex flex-col">
              <div className="p-4 flex-shrink-0">
                <div className="flex items-start gap-3 mb-3 pb-3 border-b border-white/10">
                  <div className="p-1.5 bg-blue-500/20 rounded">
                    <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">Table of Contents</h4>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-zinc-800 rounded-full h-1 overflow-hidden">
                        <motion.div
                          className="bg-blue-500 h-full"
                          initial={{ width: '0%' }}
                          animate={{ width: `${progressPercentage}%` }}
                          transition={{ duration: 0.3 }}
                        />
                      </div>
                      <span className="text-xs text-zinc-500 font-mono">{Math.round(progressPercentage)}%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Scrollable content area */}
              <div className="flex-1 overflow-y-auto px-4 pb-4 scrollbar-thin">
                <nav className="space-y-1">
                  {headings.map((heading) => {
                    const isActive = activeId === heading.id;
                    const isH3 = heading.level === 3;

                    return (
                      <div
                        key={heading.id}
                        className={`flex items-start gap-2 py-1.5 px-2 rounded transition-colors ${
                          isActive ? 'bg-blue-500/5' : ''
                        }`}
                      >
                        <div className={`mt-2 rounded-full ${
                          isH3
                            ? 'w-2 h-0.5 ml-4'
                            : 'w-4 h-0.5'
                        } ${
                          isActive
                            ? 'bg-blue-400'
                            : 'bg-zinc-600'
                        }`} />
                        <button
                          onClick={() => {
                            scrollToHeading(heading.id);
                            setIsTooltipVisible(false);
                          }}
                          className={`text-left text-sm leading-relaxed ${
                            isActive
                              ? 'text-blue-400 font-medium'
                              : 'text-zinc-400 hover:text-zinc-300'
                          } ${
                            isH3 ? 'text-xs' : ''
                          }`}
                        >
                          {heading.text}
                        </button>
                      </div>
                    );
                  })}
                </nav>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Custom Scrollbar Styles */}
      <style jsx global>{`
        .scrollbar-thin::-webkit-scrollbar {
          width: 6px;
        }

        .scrollbar-thin::-webkit-scrollbar-track {
          background: rgba(39, 39, 42, 0.3);
          border-radius: 10px;
        }

        .scrollbar-thin::-webkit-scrollbar-thumb {
          background: rgba(161, 161, 170, 0.3);
          border-radius: 10px;
        }

        .scrollbar-thin::-webkit-scrollbar-thumb:hover {
          background: rgba(161, 161, 170, 0.5);
        }
      `}</style>
    </>
  );
}
