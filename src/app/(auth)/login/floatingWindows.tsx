"use client"

import { motion, useAnimation, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState } from "react";

export const FormWindow: React.FC = () => {
    const cursorControls = useAnimation();
    const [isCursorVisible, setIsCursorVisible] = useState(true);
    const [isMounted, setIsMounted] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const [offset, setOffset] = useState<{ x: number; y: number }>({
      x: 0,
      y: 0,
    });
  
    // State for input field visibility and haptic effects
    const [visibleInputs, setVisibleInputs] = useState({
      input1: false,
      input2: false,
      upload: false,
      button: false,
    });
    const [hapticEffect, setHapticEffect] = useState<{
      x: number;
      y: number;
      show: boolean;
    }>({
      x: 0,
      y: 0,
      show: false,
    });
  
    // Component mounting effect - CRITICAL: This must run first
    useEffect(() => {
      setIsMounted(true);
      return () => setIsMounted(false);
    }, []);
  
    // Floating animation effect
    useEffect(() => {
      const timer = setTimeout(() => {
        const animate = () => {
          const time = Date.now() * 0.0008;
          setOffset({
            x: Math.sin(time * 0.7) * 15 * 0.8,
            y: Math.cos(time * 0.9) * 15 * 1.2,
          });
          requestAnimationFrame(animate);
        };
        animate();
      }, 0);
  
      return () => clearTimeout(timer);
    }, []);
  
    // Function to show haptic effect
    const showHapticEffect = (x: number, y: number) => {
      setHapticEffect({ x, y, show: true });
      setTimeout(() => {
        setHapticEffect((prev) => ({ ...prev, show: false }));
      }, 600);
    };
  
    // Animation logic - ONLY runs after component is mounted
    useEffect(() => {
      // CRITICAL CHECK: Don't start animations until component is mounted
      if (!isMounted) return;
  
      let animationActive = true;
  
      const animateFormCursor = async () => {
        // Wait a bit more to ensure everything is ready
        await new Promise((resolve) => setTimeout(resolve, 1000));
  
        if (!animationActive) return;
  
        setIsCursorVisible(true);
  
        while (animationActive) {
          try {
            setVisibleInputs({
              input1: false,
              input2: false,
              upload: false,
              button: false,
            });
            await new Promise((resolve) => setTimeout(resolve, 200));
  
            if (!animationActive) break;
  
            await cursorControls.start({
              x: 80,
              y: 65,
              transition: { duration: 0.3, ease: "easeInOut" },
            });
  
            if (!animationActive) break;
  
            showHapticEffect(80, 65);
            setVisibleInputs((prev) => ({ ...prev, input1: true }));
            await new Promise((resolve) => setTimeout(resolve, 400));
  
            if (!animationActive) break;
  
            await cursorControls.start({
              x: 140,
              y: 110,
              transition: { duration: 0.3, ease: "easeInOut" },
            });
  
            if (!animationActive) break;
  
            showHapticEffect(140, 110);
            setVisibleInputs((prev) => ({ ...prev, input2: true }));
            await new Promise((resolve) => setTimeout(resolve, 400));
  
            if (!animationActive) break;
  
            await cursorControls.start({
              x: 140,
              y: 180,
              transition: { duration: 0.3, ease: "easeInOut" },
            });
  
            if (!animationActive) break;
  
            showHapticEffect(140, 180);
            setVisibleInputs((prev) => ({ ...prev, upload: true }));
            await new Promise((resolve) => setTimeout(resolve, 500));
  
            if (!animationActive) break;
  
            await cursorControls.start({
              x: 200,
              y: 250,
              transition: { duration: 0.3, ease: "easeInOut" },
            });
  
            if (!animationActive) break;
  
            setVisibleInputs((prev) => ({ ...prev, button: true }));
            await new Promise((resolve) => setTimeout(resolve, 500));
  
            if (!animationActive) break;
  
            await cursorControls.start({
              x: 120,
              y: 65,
              transition: { duration: 0.4, ease: "easeInOut" },
            });
  
            if (!animationActive) break;
  
            setVisibleInputs({
              input1: false,
              input2: false,
              upload: false,
              button: false,
            });
            await new Promise((resolve) => setTimeout(resolve, 300));
          } catch (error) {
            console.warn("Animation interrupted:", error);
            break;
          }
        }
      };
  
      // Start animation with a small delay
      const timer = setTimeout(() => {
        animateFormCursor();
      }, 500);
  
      return () => {
        animationActive = false;
        clearTimeout(timer);
      };
    }, [cursorControls, isMounted]); // Dependencies include isMounted
  
    return (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: 50 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2, ease: "easeInOut" }}
          className="absolute hidden md:block"
          style={{
            top: "7%",
            left: "2%",
            zIndex: 20,
          }}
        >
          <div
            ref={containerRef}
            className="rounded-lg shadow-2xl bg-zinc-700/10 border border-zinc-700 opacity-100 backdrop-blur-3xl"
            style={{
              width: "300px",
              height: "320px",
              pointerEvents: "auto",
              transform: `translate(${offset.x}px, ${offset.y}px)`,
            }}
          >
            {/* Window header */}
            <div className="h-7 bg-zinc-700 flex items-center px-3 border-b border-zinc-700 rounded-t-lg">
              <div className="flex space-x-1.5">
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
              </div>
            </div>
      
            {/* Content area */}
            <div className="relative h-full">
              <div className="p-4 h-[calc(100%-28px)] backdrop-blur-xl overflow-y-auto rounded-b-lg">
                <div className="space-y-4">
                  <div className="h-3 w-32 bg-zinc-600 rounded mb-4"></div>
      
                  <div className="relative">
                    <div className="h-8 w-full bg-zinc-800/10 rounded-md border border-zinc-700 px-3 flex items-center backdrop-blur-sm">
                      <div
                        className="h-full flex items-center transition-opacity duration-300"
                        style={{ opacity: visibleInputs.input1 ? 1 : 0 }}
                      >
                        <div className="h-2 w-24 bg-zinc-500 rounded"></div>
                      </div>
                    </div>
                  </div>
      
                  <div className="relative">
                    <div className="h-8 w-full bg-zinc-800/10 rounded-md border border-zinc-700 px-3 flex items-center backdrop-blur-sm">
                      <div
                        className="h-full flex items-center transition-opacity duration-300"
                        style={{ opacity: visibleInputs.input2 ? 1 : 0 }}
                      >
                        <div className="h-2 w-40 bg-zinc-500 rounded"></div>
                      </div>
                    </div>
                  </div>
      
                  <div className="h-20 w-full bg-zinc-800/10 rounded-md border-2 border-dashed border-zinc-700 flex flex-col items-center justify-center gap-2 backdrop-blur-sm">
                    <div
                      className="h-full flex flex-col items-center justify-center gap-2 transition-opacity duration-300"
                      style={{ opacity: visibleInputs.upload ? 1 : 0 }}
                    >
                      <div className="h-2 w-24 bg-zinc-500 rounded"></div>
                      <div className="h-2 w-16 bg-zinc-500 rounded"></div>
                    </div>
                  </div>
      
                  <div className="h-8 w-24 rounded-md ml-auto flex items-center justify-center bg-zinc-800/10 border border-zinc-700 backdrop-blur-sm">
                    <div
                      className="h-full flex items-center justify-center transition-opacity duration-300"
                      style={{ opacity: visibleInputs.input1 ? 1 : 0 }}
                    >
                      <div className="h-2 w-12 bg-zinc-500 rounded"></div>
                    </div>
                  </div>
                </div>
              </div>
      
              {/* Haptic Effect */}
              {hapticEffect.show && (
                <div
                  className="absolute pointer-events-none"
                  style={{
                    left: hapticEffect.x,
                    top: hapticEffect.y,
                    zIndex: 150,
                  }}
                >
                  <div className="w-3 h-3 border border-zinc-400 rounded-full animate-ping opacity-75"></div>
                </div>
              )}
      
              {/* Animated Cursor */}
              <div
                className="absolute inset-0 pointer-events-none overflow-hidden"
                style={{ position: "absolute", zIndex: 100 }}
              >
                <motion.div
                  animate={cursorControls}
                  initial={{ x: 200, y: 250 }}
                  className={`absolute transition-opacity duration-300 ${
                    isCursorVisible ? "opacity-100" : "opacity-0"
                  }`}
                  style={{
                    width: "16px",
                    height: "16px",
                    zIndex: 100,
                    filter: "drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.5))",
                    transformOrigin: "3.5px 1px",
                    pointerEvents: "none",
                  }}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 20 28"
                    fill="none"
                    className="drop-shadow-lg"
                  >
                    <path
                      d="M2 2L2 22L8 17L12 26L15 24L11 16L18 16L2 2Z"
                      fill="white"
                      stroke="black"
                      strokeWidth="1"
                    />
                  </svg>
                </motion.div>
              </div>
            </div>
          </div>
        </motion.div>
      );
    
};
  
export const SidebarWindow: React.FC = () => {
    const cursorControls = useAnimation();
    const [isCursorVisible, setIsCursorVisible] = useState(true);
    const [isMounted, setIsMounted] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const [offset, setOffset] = useState<{ x: number; y: number }>({
      x: 0,
      y: 0,
    });
  
    const globeRef = useRef<HTMLDivElement>(null);
    const starRef = useRef<HTMLDivElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [dragBox, setDragBox] = useState<{
      startX: number;
      startY: number;
      currentX: number;
      currentY: number;
    } | null>(null);
  
    // Component mounting effect - CRITICAL: This must run first
    useEffect(() => {
      setIsMounted(true);
      return () => setIsMounted(false);
    }, []);
  
    // Floating animation effect
    useEffect(() => {
      const timer = setTimeout(() => {
        const animate = () => {
          const time = Date.now() * 0.0008 + 1;
          const newOffset = {
            x: Math.sin(time * 0.7) * 15 * 0.8,
            y: Math.cos(time * 0.9) * 15 * 1.2,
          };
          setOffset(newOffset);
          requestAnimationFrame(animate);
        };
        animate();
      }, 100);
  
      return () => clearTimeout(timer);
    }, []);
  
    // Animation logic - ONLY runs after component is mounted
    useEffect(() => {
      // CRITICAL CHECK: Don't start animations until component is mounted
      if (!isMounted) return;
  
      let animationActive = true;
  
      const animateSidebarCursor = async () => {
        // Wait to ensure everything is ready
        await new Promise((resolve) => setTimeout(resolve, 1000));
  
        if (!animationActive) return;
  
        setIsCursorVisible(true);
  
        while (animationActive) {
          try {
            if (globeRef.current && containerRef.current) {
              const containerRect = containerRef.current.getBoundingClientRect();
              const globeRect = globeRef.current.getBoundingClientRect();
  
              const globeX =
                globeRect.left - containerRect.left + globeRect.width / 2 - 8;
              const globeY =
                globeRect.top - containerRect.top + globeRect.height / 2 - 8;
  
              if (!animationActive) break;
  
              await cursorControls.start({
                x: globeX,
                y: globeY,
                transition: { duration: 0.3, ease: "easeInOut" },
              });
  
              if (!animationActive) break;
  
              await new Promise((resolve) => setTimeout(resolve, 100));
            }
  
            if (!animationActive) break;
  
            const randomStartX = 145 + Math.random() * 15;
            const randomStartY = 30 + Math.random() * 15;
  
            await cursorControls.start({
              x: randomStartX,
              y: randomStartY,
              transition: { duration: 0.8, ease: "easeInOut" },
            });
  
            if (!animationActive) break;
  
            await new Promise((resolve) => setTimeout(resolve, 80));
  
            if (globeRef.current && containerRef.current && animationActive) {
              const containerRect = containerRef.current.getBoundingClientRect();
              const globeRect = globeRef.current.getBoundingClientRect();
  
              const globeX =
                globeRect.left - containerRect.left + globeRect.width / 2 - 30;
              const globeY =
                globeRect.top - containerRect.top + globeRect.height / 2 - 30;
  
              if (!animationActive) break;
  
              await cursorControls.start({
                x: globeX,
                y: globeY,
                transition: { duration: 0.3, ease: "easeInOut" },
              });
  
              if (!animationActive) break;
  
              await new Promise((resolve) => setTimeout(resolve, 100));
  
              if (!animationActive) break;
  
              setIsDragging(true);
              const startX = globeX;
              const startY = randomStartY;
              setDragBox({
                startX,
                startY,
                currentX: startX,
                currentY: startY,
              });
              const endX = 185;
              const endY = 130;
  
              const steps = 8;
              for (let i = 1; i <= steps; i++) {
                if (!animationActive) break;
  
                const progress = i / steps;
                const currentX = startX + (endX - startX) * progress;
                const currentY = startY + (endY - startY) * progress;
  
                await cursorControls.start({
                  x: currentX,
                  y: currentY,
                  transition: { duration: 0.03, ease: "linear" },
                });
  
                if (!animationActive) break;
  
                setDragBox({
                  startX,
                  startY,
                  currentX,
                  currentY,
                });
  
                await new Promise((resolve) => setTimeout(resolve, 15));
              }
  
              if (!animationActive) break;
  
              await new Promise((resolve) => setTimeout(resolve, 300));
              setIsDragging(false);
              setDragBox(null);
            }
  
            if (!animationActive) break;
  
            await new Promise((resolve) => setTimeout(resolve, 400));
          } catch (error) {
            console.warn("Sidebar animation interrupted:", error);
            break;
          }
        }
      };
  
      // Start animation with a delay
      const timer = setTimeout(() => {
        animateSidebarCursor();
      }, 1000);
  
      return () => {
        animationActive = false;
        clearTimeout(timer);
      };
    }, [cursorControls, isMounted]); // Dependencies include isMounted
  
    return (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, x: -50 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.8, ease: "easeInOut" }}
          className="absolute hidden md:block"
          style={{
            left: "4%",
            bottom: "25%",
            zIndex: "23",
          }}
        >
          <div
            ref={containerRef}
            className="rounded-lg shadow-2xl bg-zinc-700/10 border border-zinc-700 opacity-100 backdrop-blur-3xl"
            style={{
              width: "250px",
              height: "220px",
              transform: `translate(${offset.x}px, ${offset.y}px)`,
            }}
          >
            <div className="h-7 bg-zinc-700 flex items-center px-3 border-b border-zinc-700 rounded-t-lg">
              <div className="flex space-x-1.5">
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
              </div>
            </div>
      
            <div className=" h-[calc(100%-28px)] backdrop-blur-xl overflow-y-auto rounded-b-lg">
              <div className="p-2 h-full backdrop-blur-xl">
                <div className="relative h-full rounded border border-zinc-700">
                  <div className="absolute inset-0 grid grid-cols-8 grid-rows-6">
                    {Array.from({ length: 48 }, (_, i) => (
                      <div key={i} className="border-[0.5px] border-zinc-700"></div>
                    ))}
                  </div>
      
                  <div
                    ref={globeRef}
                    className="absolute w-10 h-10 flex items-center justify-center text-zinc-300"
                    style={{ left: "50px", top: "50px" }}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-8 h-8"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                      <path d="M2 12h20" />
                    </svg>
                  </div>
      
                  <div
                    className="absolute w-10 h-10 flex items-center justify-center text-zinc-300"
                    style={{ left: "100px", top: "90px" }}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-8 h-8"
                    >
                      <path d="M10.17 4.193a2 2 0 0 1 3.666.013" />
                      <path d="M14 21h2" />
                      <path d="m15.874 7.743 1 1.732" />
                      <path d="m18.849 12.952 1 1.732" />
                      <path d="M21.824 18.18a2 2 0 0 1-1.835 2.824" />
                      <path d="M4.024 21a2 2 0 0 1-1.839-2.839" />
                      <path d="m5.136 12.952-1 1.732" />
                      <path d="M8 21h2" />
                      <path d="m8.102 7.743-1 1.732" />
                    </svg>
                  </div>
      
                  <div
                    ref={starRef}
                    className="absolute w-10 h-10 flex items-center justify-center text-zinc-300"
                    style={{ left: "150px", top: "60px" }}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-8 h-8"
                    >
                      <path d="M12 6v12" />
                      <path d="M17.196 9 6.804 15" />
                      <path d="m6.804 9 10.392 6" />
                    </svg>
                  </div>
      
                  {isDragging && dragBox && (
                    <div
                      className="absolute border border-zinc-400 bg-zinc-500/20 pointer-events-none"
                      style={{
                        left: Math.min(dragBox.startX, dragBox.currentX),
                        top: Math.min(dragBox.startY, dragBox.currentY),
                        width: Math.abs(dragBox.currentX - dragBox.startX),
                        height: Math.abs(dragBox.currentY - dragBox.startY),
                        zIndex: 50,
                      }}
                    />
                  )}
                </div>
              </div>
      
              <div
                className="absolute inset-0 pointer-events-none overflow-visible"
                style={{ zIndex: 100 }}
              >
                <motion.div
                  animate={cursorControls}
                  initial={{ x: 50, y: 50 }}
                  className={`absolute transition-opacity duration-300 ${
                    isCursorVisible ? "opacity-100" : "opacity-0"
                  }`}
                  style={{
                    width: "16px",
                    height: "16px",
                    zIndex: 100,
                    filter: "drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.5))",
                    transformOrigin: "3.5px 1px",
                    pointerEvents: "none",
                  }}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 20 28"
                    fill="none"
                    className="drop-shadow-lg"
                  >
                    <path
                      d="M2 2L2 22L8 17L12 26L15 24L11 16L18 16L2 2Z"
                      fill="white"
                      stroke="black"
                      strokeWidth="1"
                    />
                  </svg>
                </motion.div>
              </div>
            </div>
          </div>
        </motion.div>
      );
  };
  
export const SpreadsheetWindow: React.FC = () => {
    const cursorControls = useAnimation();
    const [isCursorVisible, setIsCursorVisible] = useState(true);
    const containerRef = useRef<HTMLDivElement>(null);
    const [offset, setOffset] = useState<{ x: number; y: number }>({
      x: 0,
      y: 0,
    });
  
    const cellRefs = useRef<(HTMLDivElement | null)[]>([]);
    const columnACellIndices = [6, 11, 16, 21, 26];
    const [selectedCell, setSelectedCell] = useState<number | null>(null);
    const [visibleCells, setVisibleCells] = useState<Set<number>>(new Set());
  
    // Floating animation effect
    useEffect(() => {
      const timer = setTimeout(() => {
        const animate = () => {
          const time = Date.now() * 0.0008 + 2;
          setOffset({
            x: Math.sin(time * 0.7) * 18 * 0.8,
            y: Math.cos(time * 0.9) * 18 * 1.2,
          });
          requestAnimationFrame(animate);
        };
        animate();
      }, 200);
  
      return () => clearTimeout(timer);
    }, []);
  
    const setCellRef = (index: number) => (el: HTMLDivElement | null) => {
      cellRefs.current[index] = el;
    };
  
    useEffect(() => {
      const animateSpreadsheetCursor = async () => {
        setIsCursorVisible(true);
        let currentCellIndex = 0;
  
        while (true) {
          if (currentCellIndex === 0) {
            setVisibleCells(new Set());
            setSelectedCell(null);
            await new Promise((resolve) => setTimeout(resolve, 300));
          }
  
          const targetCellIndex = columnACellIndices[currentCellIndex];
          const targetCellRef = cellRefs.current[targetCellIndex];
  
          if (!targetCellRef || !containerRef.current) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
            continue;
          }
  
          const containerRect = containerRef.current.getBoundingClientRect();
          const targetRect = targetCellRef.getBoundingClientRect();
  
          const targetX =
            targetRect.left - containerRect.left + targetRect.width / 2 - 15;
          const targetY =
            targetRect.top - containerRect.top + targetRect.height / 2 - 15;
  
          await cursorControls.start({
            x: targetX,
            y: targetY,
            transition: {
              duration: 0.2,
              ease: [0.42, 0, 0.58, 1],
            },
          });
  
          await new Promise((resolve) => setTimeout(resolve, 300));
  
          setSelectedCell(targetCellIndex);
          setVisibleCells((prev) => new Set([...prev, targetCellIndex]));
  
          await new Promise((resolve) => setTimeout(resolve, 300));
  
          currentCellIndex = (currentCellIndex + 1) % columnACellIndices.length;
  
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      };
  
      const timer = setTimeout(() => {
        animateSpreadsheetCursor();
      }, 2000);
  
      return () => {
        clearTimeout(timer);
      };
    }, [cursorControls]);
  
    return (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: 50 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 1.4, ease: "easeInOut" }}
          className="absolute hidden lg:block"
          style={{
            bottom: "-8%",
            left: "25%",
            zIndex: "24",
          }}
        >
          <div
            ref={containerRef}
            className="rounded-lg shadow-2xl bg-zinc-700/10 border border-zinc-700 opacity-100 backdrop-blur-3xl"
            style={{
              width: "400px",
              height: "300px",
              overflow: "visible",
              transform: `translate(${offset.x}px, ${offset.y}px)`,
            }}
          >
           <div className="h-7 bg-zinc-700 flex items-center px-3 border-b border-zinc-700 rounded-t-lg">
              <div className="flex space-x-1.5">
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
              </div>
            </div>
      
            <div className="h-[calc(100%-28px)] backdrop-blur-xl overflow-y-auto rounded-b-lg">
              <div className="backdrop-blur-xl overflow-visible">
                <div className="grid grid-cols-5 h-full">
                  {/* Header row */}
                  <div
                    ref={setCellRef(0)}
                    className="bg-zinc-800/10 border-r border-b border-zinc-700 p-1 text-[10px] font-medium text-zinc-300 flex items-center justify-center h-8"
                  ></div>
                  <div
                    ref={setCellRef(1)}
                    className="bg-zinc-800/10 border-r border-b border-zinc-700 p-1 text-[10px] font-medium text-zinc-300 flex items-center justify-center h-8"
                  >
                    A
                  </div>
                  <div
                    ref={setCellRef(2)}
                    className="bg-zinc-800/10 border-r border-b border-zinc-700 p-1 text-[10px] font-medium text-zinc-300 flex items-center justify-center h-8"
                  >
                    B
                  </div>
                  <div
                    ref={setCellRef(3)}
                    className="bg-zinc-800/10 border-r border-b border-zinc-700 p-1 text-[10px] font-medium text-zinc-300 flex items-center justify-center h-8"
                  >
                    C
                  </div>
                  <div
                    ref={setCellRef(4)}
                    className="bg-zinc-800/10 border-r border-b border-zinc-700 p-1 text-[10px] font-medium text-zinc-300 flex items-center justify-center h-8"
                  >
                    D
                  </div>
      
                  {/* Row 1 */}
                  <div
                    ref={setCellRef(5)}
                    className="bg-zinc-800/10/10 border-r border-b border-zinc-700 p-1 text-[10px] font-medium text-zinc-300 flex items-center justify-center h-12"
                  >
                    1
                  </div>
                  <div
                    ref={setCellRef(6)}
                    className={`border p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center transition-all duration-300 bg-zinc-800/10 border-zinc-700 backdrop-blur-sm`}
                  >
                    <div
                      className={`h-2 bg-zinc-500 rounded transition-all duration-200 ${
                        visibleCells.has(6) ? "opacity-100" : "opacity-0"
                      }`}
                      style={{ width: "60%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(7)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "60%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(8)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "60%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(9)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "60%" }}
                    ></div>
                  </div>
      
                  {/* Row 2 */}
                  <div
                    ref={setCellRef(10)}
                    className="bg-zinc-800/10 border-r border-b border-zinc-700 p-1 text-[10px] font-medium text-zinc-300 flex items-center justify-center h-12"
                  >
                    2
                  </div>
                  <div
                    ref={setCellRef(11)}
                    className={`border p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center transition-all duration-300 bg-zinc-800/10 border-zinc-700 backdrop-blur-sm`}
                  >
                    <div
                      className={`h-2 bg-zinc-500 rounded transition-all duration-200 ${
                        visibleCells.has(11) ? "opacity-100" : "opacity-0"
                      }`}
                      style={{ width: "67%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(12)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "67%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(13)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "67%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(14)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "67%" }}
                    ></div>
                  </div>
      
                  {/* Row 3 */}
                  <div
                    ref={setCellRef(15)}
                    className="bg-zinc-800/10 border-r border-b border-zinc-700 p-1 text-[10px] font-medium text-zinc-300 flex items-center justify-center h-12"
                  >
                    3
                  </div>
                  <div
                    ref={setCellRef(16)}
                    className={`border p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center transition-all duration-300 bg-zinc-800/10 border-zinc-700 backdrop-blur-sm`}
                  >
                    <div
                      className={`h-2 bg-zinc-500 rounded transition-all duration-200 ${
                        visibleCells.has(16) ? "opacity-100" : "opacity-0"
                      }`}
                      style={{ width: "74%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(17)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "74%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(18)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "74%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(19)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "74%" }}
                    ></div>
                  </div>
      
                  {/* Row 4 */}
                  <div
                    ref={setCellRef(20)}
                    className="bg-zinc-800/10 border-r border-b border-zinc-700 p-1 text-[10px] font-medium text-zinc-300 flex items-center justify-center h-12"
                  >
                    4
                  </div>
                  <div
                    ref={setCellRef(21)}
                    className={`border p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center transition-all duration-300 bg-zinc-800/10 border-zinc-700 backdrop-blur-sm`}
                  >
                    <div
                      className={`h-2 bg-zinc-500 rounded transition-all duration-200 ${
                        visibleCells.has(21) ? "opacity-100" : "opacity-0"
                      }`}
                      style={{ width: "61%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(22)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "61%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(23)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "61%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(24)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "61%" }}
                    ></div>
                  </div>
      
                  {/* Row 5 */}
                  <div
                    ref={setCellRef(25)}
                    className="bg-zinc-800/10 border-r border-b border-zinc-700 p-1 text-[10px] font-medium text-zinc-300 flex items-center justify-center h-12"
                  >
                    5
                  </div>
                  <div
                    ref={setCellRef(26)}
                    className={`border p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center transition-all duration-300 bg-zinc-800/10 border-zinc-700 backdrop-blur-sm`}
                  >
                    <div
                      className={`h-2 bg-zinc-500 rounded transition-all duration-200 ${
                        visibleCells.has(26) ? "opacity-100" : "opacity-0"
                      }`}
                      style={{ width: "61%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(27)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "68%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(28)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "68%" }}
                    ></div>
                  </div>
                  <div
                    ref={setCellRef(29)}
                    className="border border-zinc-700 bg-zinc-800/10 p-1 text-[10px] text-zinc-300 overflow-hidden h-12 flex items-center backdrop-blur-sm"
                  >
                    <div
                      className="h-2 bg-zinc-500 rounded transition-all duration-200"
                      style={{ width: "68%" }}
                    ></div>
                  </div>
                </div>
              </div>
      
              <motion.div
                animate={cursorControls}
                initial={{ x: 50, y: 50 }}
                className={`absolute pointer-events-none transition-opacity duration-300 ${
                  isCursorVisible ? "opacity-100" : "opacity-0"
                }`}
                style={{
                  width: "20px",
                  height: "28px",
                  zIndex: 9999,
                  left: 0,
                  top: 0,
                }}
              >
                <svg
                  width="16"
                  height="20"
                  viewBox="0 0 20 28"
                  fill="none"
                  className="drop-shadow-lg"
                >
                  <path
                    d="M2 2L2 22L8 17L12 26L15 24L11 16L18 16L2 2Z"
                    fill="white"
                    stroke="black"
                    strokeWidth="1"
                  />
                </svg>
              </motion.div>
            </div>
          </div>
        </motion.div>
      );
  };
  
  // Document Window Component - ultra smooth motion
  export const DocumentWindow: React.FC = () => {
    const scrollbarControls = useAnimation();
    const contentControls = useAnimation();
    const [isScrolling, setIsScrolling] = useState<boolean>(true);
    const [isMounted, setIsMounted] = useState(false);
  
    // Calculate dynamic scroll distance based on content
    const contentHeight = 300;
    const extraContentHeight = 900;
    const maxScrollDistance = -(extraContentHeight - contentHeight + 100);
  
    const [offset, setOffset] = useState<{ x: number; y: number }>({
      x: 0,
      y: 0,
    });
  
    // Component mounting effect - CRITICAL: This must run first
    useEffect(() => {
      setIsMounted(true);
      return () => setIsMounted(false);
    }, []);
  
    // Floating animation effect
    useEffect(() => {
      const timer = setTimeout(() => {
        const animate = () => {
          const time = Date.now() * 0.0006 + 1.5;
          setOffset({
            x: Math.sin(time * 0.5) * 12 * 0.9,
            y: Math.cos(time * 1.1) * 12 * 1.1,
          });
          requestAnimationFrame(animate);
        };
        animate();
      }, 300);
  
      return () => clearTimeout(timer);
    }, []);
  
    // Scroll animation logic - ONLY runs after component is mounted
    useEffect(() => {
      // CRITICAL CHECK: Don't start animations until component is mounted
      if (!isMounted) return;
  
      let animationActive = true;
  
      const smoothScrollSequence = async () => {
        // Wait to ensure everything is ready
        await new Promise((resolve) => setTimeout(resolve, 1000));
  
        if (!animationActive) return;
  
        while (isScrolling && animationActive) {
          try {
            // Scroll down with ultra smooth, slower motion
            if (!animationActive) break;
  
            await Promise.all([
              scrollbarControls.start({
                top: "75%",
                transition: {
                  duration: 6,
                  type: "tween",
                },
              }),
              contentControls.start({
                y: maxScrollDistance,
                transition: {
                  duration: 6,
                  type: "tween",
                },
              }),
            ]);
  
            // Pause at bottom (reading time)
            if (!animationActive) break;
            await new Promise((resolve) => setTimeout(resolve, 1000));
  
            if (!isScrolling || !animationActive) break;
  
            // Scroll up with matching slow smoothness
            await Promise.all([
              scrollbarControls.start({
                top: "25%",
                transition: {
                  duration: 6,
                  type: "tween",
                },
              }),
              contentControls.start({
                y: 0,
                transition: {
                  duration: 6,
                  type: "tween",
                },
              }),
            ]);
  
            // Pause at top
            if (!animationActive) break;
            await new Promise((resolve) => setTimeout(resolve, 1000));
          } catch (error) {
            console.warn("Document scroll animation interrupted:", error);
            break;
          }
        }
      };
  
      // Start animation with a delay
      const timer = setTimeout(() => {
        smoothScrollSequence();
      }, 1000);
  
      return () => {
        animationActive = false;
        setIsScrolling(false);
        clearTimeout(timer);
      };
    }, [
      scrollbarControls,
      contentControls,
      isScrolling,
      maxScrollDistance,
      isMounted,
    ]); // Dependencies include isMounted
  
    return (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, x: 50 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 2.0, ease: "easeInOut" }}
          className="absolute hidden md:block"
          style={{
            top: "8%",
            right: "2%",
            zIndex: 21,
          }}
        >
          <div
            className="rounded-lg shadow-2xl bg-zinc-700/10 border border-zinc-700 backdrop-blur-3xl"
            style={{
              width: "300px",
              height: "250px",
              transform: `translate(${offset.x}px, ${offset.y}px)`,
            }}
          >
            {/* Window header */}
            <div className="h-7 bg-zinc-700 flex items-center px-3 border-b border-zinc-700 rounded-t-lg">
              <div className="flex space-x-1.5">
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
              </div>
            </div>
      
            {/* Document content area */}
            <div className="relative w-full overflow-hidden rounded-b-lg h-[calc(100%-28px)] bg-zinc-800/10 backdrop-blur-3xl">
              {/* Document content with ultra smooth Framer Motion */}
              <motion.div
                animate={contentControls}
                initial={{ y: 0 }}
                className="p-4 space-y-3 overflow-hidden will-change-transform backdrop-blur-xl"
                style={{
                  height: "fit-content",
                }}
              >
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-5/6"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-3/4"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-4/5"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-2/3"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-5/6"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-3/4"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-4/5"></div>
                <div className="h-3 bg-zinc-600 rounded w-2/3"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-5/6"></div>
                <div className="h-3 bg-zinc-600 rounded w-3/4"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-4/5"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-5/6"></div>
                <div className="h-3 bg-zinc-600 rounded w-3/4"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-4/5"></div>
                <div className="h-3 bg-zinc-600 rounded w-3/4"></div>
                <div className="h-3 bg-zinc-600 rounded w-3/4"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-5/6"></div>
                <div className="h-3 bg-zinc-600 rounded w-full"></div>
                <div className="h-3 bg-zinc-600 rounded w-3/4"></div>
                <div
                  className="h-12 bg-zinc-600 rounded w-full flex justify-center backdrop-blur-sm"
                  style={{ alignItems: "center" }}
                >
                  <div className="h-3 bg-zinc-500 rounded w-1/3"></div>
                </div>
              </motion.div>
      
              {/* Scrollbar track */}
              <div className="absolute right-0 top-0 bottom-0 w-4 bg-zinc-700 z-10 rounded-tr-lg">
                {/* Ultra smooth scrollbar thumb with Framer Motion */}
                <motion.div
                  animate={scrollbarControls}
                  initial={{ top: "25%" }}
                  className="absolute right-0 w-4 bg-zinc-500 hover:bg-zinc-400 rounded-sm will-change-transform"
                  style={{
                    height: "20%",
                  }}
                  whileHover={{
                    backgroundColor: "#a1a1aa",
                    transition: { duration: 0.3, ease: "easeOut" },
                  }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      );
  };
  
  // Calendar Component with exact layout
export const CalendarWindow: React.FC = () => {
    const [clickedDates, setClickedDates] = useState<Set<number>>(new Set());
    const clickableDates = [8, 16, 21, 31, 36];
    const [currentClickIndex, setCurrentClickIndex] = useState<number>(0);
  
    const cursorControls = useAnimation();
    const [isCursorVisible, setIsCursorVisible] = useState(false);
    const [isComponentMounted, setIsComponentMounted] = useState(false);
    const [isMounted, setIsMounted] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
  
    const dayRefs = useRef<(HTMLDivElement | null)[]>([]);
    const targetDayIndices = [7, 10, 15, 18, 24, 31];
    const [clickedDay, setClickedDay] = useState<number | null>(null);
    const [lastRandomIndices, setLastRandomIndices] = useState<number[]>([]);
  
    const setDayRef = (index: number) => (el: HTMLDivElement | null) => {
      dayRefs.current[index] = el;
    };
    const [offset, setOffset] = useState<{ x: number; y: number }>({
      x: 0,
      y: 0,
    });
  
    // Component mounting effect - CRITICAL: This must run first
    useEffect(() => {
      setIsMounted(true);
      return () => setIsMounted(false);
    }, []);
  
    // Floating animation effect
    useEffect(() => {
      const timer = setTimeout(() => {
        const animate = () => {
          const time = Date.now() * 0.001 + 2.5;
          setOffset({
            x: Math.sin(time * 0.9) * 18 * 0.7,
            y: Math.cos(time * 0.6) * 18 * 1.3,
          });
          requestAnimationFrame(animate);
        };
        animate();
      }, 400);
  
      return () => clearTimeout(timer);
    }, []);
  
    // Calendar date clicking effect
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
        setCurrentClickIndex(
          (prev: number) => (prev + 1) % clickableDates.length
        );
      }, 1200);
  
      return () => clearInterval(interval);
    }, [currentClickIndex, clickableDates]);
  
    // Animation logic - ONLY runs after component is mounted
    useEffect(() => {
      // CRITICAL CHECK: Don't start animations until component is mounted
      if (!isMounted) return;
  
      let animationActive = true;
  
      const animateCalendarCursor = async () => {
        // Wait to ensure everything is ready
        await new Promise((resolve) => setTimeout(resolve, 500));
        
        if (!animationActive) return;
        
        setIsCursorVisible(true);
  
        while (animationActive) {
          try {
            // FIX: Explicitly type randomIndex as number
            let randomIndex: number;
  
            do {
              randomIndex = Math.floor(Math.random() * targetDayIndices.length);
            } while (
              lastRandomIndices.includes(randomIndex) &&
              targetDayIndices.length > 3
            );
  
            setLastRandomIndices((prev) => {
              const updated = [...prev, randomIndex];
              return updated.length > 3
                ? updated.slice(updated.length - 3)
                : updated;
            });
  
            const targetDayIndex = targetDayIndices[randomIndex];
            const targetDayRef = dayRefs.current[targetDayIndex];
  
            if (!targetDayRef || !containerRef.current) {
              await new Promise((resolve) => setTimeout(resolve, 1000));
              continue;
            }
  
            const containerRect = containerRef.current.getBoundingClientRect();
            const targetRect = targetDayRef.getBoundingClientRect();
  
            const targetX =
              targetRect.left - containerRect.left + targetRect.width / 2 - 10;
            const targetY =
              targetRect.top - containerRect.top + targetRect.height / 2 - 24;
  
            if (!animationActive) break;
  
            await cursorControls.start({
              x: targetX,
              y: targetY,
              transition: { duration: 0.6, ease: "easeInOut" },
            });
  
            if (!animationActive) break;
  
            await new Promise((resolve) => setTimeout(resolve, 300));
  
            setClickedDay(targetDayIndex);
  
            await new Promise((resolve) => setTimeout(resolve, 500));
  
            setClickedDay(null);
  
            await new Promise((resolve) => setTimeout(resolve, 800));
  
          } catch (error) {
            console.warn("Calendar animation interrupted:", error);
            break;
          }
        }
      };
  
      setIsComponentMounted(true);
  
      const timer = setTimeout(() => {
        animateCalendarCursor();
      }, 1500);
  
      return () => {
        animationActive = false;
        clearTimeout(timer);
        setIsComponentMounted(false);
        setIsCursorVisible(false);
      };
    }, [cursorControls, isMounted]); // Dependencies include isMounted
  
    const daysWithDots = [8, 16, 21, 32];
  
    return (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: 50 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 2.6, ease: "easeInOut" }}
          className="absolute hidden lg:block"
          style={{
            right: "15%",
            bottom: "-4%",
            zIndex: 22,
          }}
        >
          <div
            ref={containerRef}
            className="rounded-lg shadow-2xl bg-zinc-700/10 border border-zinc-700 opacity-100 backdrop-blur-3xl"
            style={{
              height: "250px",
              width: "300px",
              transform: `translate(${offset.x}px, ${offset.y}px)`,
            }}
          >
            {/* Window header */}
            <div className="h-7 bg-zinc-700 flex items-center px-3 border-b border-zinc-700 rounded-t-lg mb-1">
              <div className="flex space-x-1.5">
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
              </div>
            </div>
      
            {/* Calendar content */}
            <div className="relative h-[calc(100%-30px)] overflow-hidden rounded-b-lg backdrop-blur-3xl">
              <div className="h-full backdrop-blur-3xl p-2">
                <div className="grid grid-cols-7 gap-1">
                  {/* Days header */}
                  {["S", "M", "T", "W", "T", "F", "S"].map(
                    (day: string, i: number) => (
                      <div
                        key={i}
                        className="aspect-square flex items-center justify-center text-[10px] font-medium text-zinc-400 bg-zinc-800/30"
                      >
                        {day}
                      </div>
                    )
                  )}
      
                  {/* Calendar cells with refs and click effects */}
                  {Array.from({ length: 35 }, (_, i: number) => (
                    <div
                      key={i}
                      ref={setDayRef(i + 7)}
                      className={`aspect-square rounded-sm flex items-center justify-center text-[10px] relative border border-zinc-700 transition-all duration-300 backdrop-blur-sm ${
                        clickedDay === i + 7
                          ? "bg-zinc-700 border-zinc-500 transform scale-95"
                          : "bg-zinc-800/10 hover:bg-zinc-700/30"
                      }`}
                    >
                      {/* Gray bar representing date */}
                      <div className="w-3 h-2 bg-zinc-500 rounded"></div>
      
                      {/* Small dot for specific dates */}
                      {daysWithDots.includes(i) && (
                        <div className="absolute bottom-0.5 left-1/2 transform -translate-x-1/2 w-1 h-1 rounded-full bg-zinc-400"></div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
      
              {/* Animated Cursor */}
              <motion.div
                animate={cursorControls}
                initial={{ x: 0, y: 0 }}
                className={`absolute pointer-events-none transition-opacity duration-300 ${
                  isCursorVisible ? "opacity-100" : "opacity-0"
                }`}
                style={{
                  width: "20px",
                  height: "28px",
                  zIndex: 50,
                  left: 0,
                  top: 0,
                }}
              >
                <svg
                  width="16"
                  height="20"
                  viewBox="0 0 20 28"
                  fill="none"
                  className="drop-shadow-lg"
                >
                  <path
                    d="M2 2L2 22L8 17L12 26L15 24L11 16L18 16L2 2Z"
                    fill="white"
                    stroke="black"
                    strokeWidth="1.5"
                  />
                </svg>
              </motion.div>
            </div>
          </div>
        </motion.div>
      );
  };
  
  // Message Window Component - WITH CURSOR LOGIC
export const MessageWindow: React.FC = () => {
    const cursorControls = useAnimation();
    const [isTyping, setIsTyping] = useState(false);
    const [messageText, setMessageText] = useState("");
    const [showCursor, setShowCursor] = useState(true);
    const [debugPositions, setDebugPositions] = useState<{
      thirdMessage: { x: number; y: number };
      input: { x: number; y: number };
    } | null>(null);
    const [cursorDebugPosition, setCursorDebugPosition] = useState<{
      x: number;
      y: number;
    }>({ x: 0, y: 0 });
    const [isComponentMounted, setIsComponentMounted] = useState(false);
    const [isCursorVisible, setIsCursorVisible] = useState(false);
    const [isMounted, setIsMounted] = useState(false);
  
    const containerRef = useRef<HTMLDivElement>(null);
    const thirdMessageRef = useRef<HTMLDivElement>(null);
    const inputFieldRef = useRef<HTMLInputElement>(null);
  
    const messageToType = "Type, scroll, drag or click";
  
    // Component mounting effect - CRITICAL: This must run first
    useEffect(() => {
      setIsMounted(true);
      return () => setIsMounted(false);
    }, []);
  
    const checkComponentsReady = () => {
      if (
        !thirdMessageRef.current ||
        !inputFieldRef.current ||
        !containerRef.current
      ) {
        return false;
      }
  
      const containerRect = containerRef.current.getBoundingClientRect();
      const thirdMessageRect = thirdMessageRef.current.getBoundingClientRect();
      const inputRect = inputFieldRef.current.getBoundingClientRect();
  
      const isContainerReady =
        containerRect.width > 0 && containerRect.height > 0;
      const isThirdMessageReady =
        thirdMessageRect.width > 0 && thirdMessageRect.height > 0;
      const isInputReady = inputRect.width > 0 && inputRect.height > 0;
  
      return isContainerReady && isThirdMessageReady && isInputReady;
    };
  
    const [offset, setOffset] = useState<{ x: number; y: number }>({
      x: 0,
      y: 0,
    });
  
    // Floating animation effect
    useEffect(() => {
      const timer = setTimeout(() => {
        const animate = () => {
          const time = Date.now() * 0.0012 + 3.7;
          setOffset({
            x: Math.sin(time * 1.2) * 14 * 1.1,
            y: Math.cos(time * 0.8) * 14 * 0.9,
          });
          requestAnimationFrame(animate);
        };
        animate();
      }, 50);
  
      return () => clearTimeout(timer);
    }, []);
  
    // Animation logic - ONLY runs after component is mounted
    useEffect(() => {
      // CRITICAL CHECK: Don't start animations until component is mounted
      if (!isMounted) return;
  
      let animationActive = true;
  
      const animateSequence = async () => {
        // Wait for components to be ready with multiple attempts
        let attempts = 0;
        while (!checkComponentsReady() && attempts < 50 && animationActive) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          attempts++;
        }
  
        if (!checkComponentsReady() || !animationActive) return;
  
        setIsCursorVisible(true);
  
        const containerRect = containerRef.current!.getBoundingClientRect();
        const thirdMessageRect = thirdMessageRef.current!.getBoundingClientRect();
        const inputRect = inputFieldRef.current!.getBoundingClientRect();
  
        const thirdMessageX =
          thirdMessageRect.left - containerRect.left + thirdMessageRect.width / 2;
        const thirdMessageY =
          thirdMessageRect.top - containerRect.top + thirdMessageRect.height / 2;
  
        const inputX = inputRect.left - containerRect.left + 10;
        const inputY =
          inputRect.top - containerRect.top + inputRect.height / 2 - 14;
  
        setDebugPositions({
          thirdMessage: { x: thirdMessageX, y: thirdMessageY },
          input: { x: inputX, y: inputY },
        });
  
        while (animationActive) {
          try {
            setCursorDebugPosition({ x: thirdMessageX, y: thirdMessageY });
  
            if (!animationActive) break;
  
            await cursorControls.start({
              x: thirdMessageX,
              y: thirdMessageY,
              transition: { duration: 0.1 },
            });
  
            if (!animationActive) break;
  
            await new Promise((resolve) => setTimeout(resolve, 1500));
  
            setCursorDebugPosition({ x: inputX, y: inputY });
  
            if (!animationActive) break;
  
            await cursorControls.start({
              x: inputX,
              y: inputY + 40,
              transition: { duration: 1, ease: "easeInOut" },
            });
  
            if (!animationActive) break;
  
            await new Promise((resolve) => setTimeout(resolve, 500));
  
            setIsTyping(true);
            for (let i = 0; i <= messageToType.length; i++) {
              if (!animationActive) break;
              setMessageText(messageToType.slice(0, i));
              await new Promise((resolve) => setTimeout(resolve, 120));
            }
  
            if (!animationActive) break;
  
            await new Promise((resolve) => setTimeout(resolve, 1000));
  
            const erasePromise = (async () => {
              for (let i = messageToType.length; i >= 0; i--) {
                if (!animationActive) break;
                setMessageText(messageToType.slice(0, i));
                await new Promise((resolve) => setTimeout(resolve, 80));
              }
              setIsTyping(false);
            })();
  
            setCursorDebugPosition({ x: thirdMessageX, y: thirdMessageY });
  
            if (!animationActive) break;
  
            const movePromise = cursorControls.start({
              x: thirdMessageX,
              y: thirdMessageY,
              transition: { duration: 1, ease: "easeInOut" },
            });
  
            await Promise.all([erasePromise, movePromise]);
  
            if (!animationActive) break;
  
            await new Promise((resolve) => setTimeout(resolve, 800));
          } catch (error) {
            console.warn("Message window animation interrupted:", error);
            break;
          }
        }
      };
  
      setIsComponentMounted(true);
  
      // Start animation with a delay
      const timer = setTimeout(() => {
        animateSequence();
      }, 1000);
  
      return () => {
        animationActive = false;
        clearTimeout(timer);
        setIsComponentMounted(false);
        setIsCursorVisible(false);
      };
    }, [cursorControls, isMounted, messageToType]); // Dependencies include isMounted
  
    // Cursor blinking effect
    useEffect(() => {
      const blink = setInterval(() => setShowCursor((prev) => !prev), 500);
      return () => clearInterval(blink);
    }, []);
  
    return (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, x: 50 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 3.2, ease: "easeInOut" }}
          className="absolute hidden lg:block"
          style={{
            top: "30%",
            right: "-1%",
            zIndex: 30,
          }}
        >
          <div
            ref={containerRef}
            className="rounded-lg shadow-2xl bg-zinc-700/10 border border-zinc-700 opacity-100 backdrop-blur-3xl"
            style={{
              width: "280px",
              height: "300px",
              transform: `translate(${offset.x}px, ${offset.y}px)`,
            }}
          >
            {/* Window header */}
            <div className="h-7 bg-zinc-700 flex items-center px-3 border-b border-zinc-700 rounded-t-lg">
              <div className="flex space-x-1.5">
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
                <div className="w-3 h-3 rounded-full bg-zinc-600 border border-zinc-500"></div>
              </div>
            </div>
      
            {/* Message content area */}
            <div
              className="relative w-full overflow-visible rounded-b-lg backdrop-blur-xl"
              style={{ height: "calc(100% - 28px)" }}
            >
              {/* Three gray message blocks */}
              <div className="space-y-4 p-4">
                {/* First message block - aligned right */}
                <div className="bg-zinc-800/10 border border-zinc-700 p-2 rounded-lg max-w-[80%] ml-auto mb-3 backdrop-blur-sm">
                  <div className="space-y-2">
                    <div className="h-2 bg-zinc-500 rounded w-[70%]"></div>
                    <div className="h-2 bg-zinc-500 rounded w-[90%]"></div>
                    <div className="h-2 bg-zinc-500 rounded w-[60%]"></div>
                  </div>
                </div>
      
                {/* Second message block - aligned left */}
                <div className="bg-zinc-800/10 border border-zinc-700 p-2 rounded-lg max-w-[80%] backdrop-blur-sm">
                  <div className="space-y-1.5">
                    <div className="h-2 bg-zinc-500 rounded w-[85%]"></div>
                    <div className="h-2 bg-zinc-500 rounded w-[75%]"></div>
                    <div className="h-2 bg-zinc-500 rounded w-[40%]"></div>
                  </div>
                </div>
      
                {/* Third message block - aligned right (CURSOR TARGET) */}
                <div
                  ref={thirdMessageRef}
                  className="bg-zinc-800/10 border border-zinc-700 p-2 rounded-lg max-w-[80%] ml-auto mb-3 relative backdrop-blur-sm"
                >
                  <div className="space-y-2">
                    <div className="h-2 bg-zinc-500 rounded w-[65%]"></div>
                    <div className="h-2 bg-zinc-500 rounded w-[80%]"></div>
                    <div className="h-2 bg-zinc-500 rounded w-[95%]"></div>
                    <div className="h-2 bg-zinc-500 rounded w-[50%]"></div>
                  </div>
                </div>
              </div>
      
              {/* Input field at bottom */}
              <div className="bg-zinc-700/80 flex items-center p-3 border-t border-zinc-700 rounded-b-lg backdrop-blur-3xl">
                <input
                  ref={inputFieldRef}
                  type="text"
                  value={messageText}
                  className="min-h-[40px] bg-zinc-800/70 rounded-md flex-1 border border-zinc-700 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-500 text-zinc-300 placeholder-zinc-500 text-sm backdrop-blur-sm"
                  readOnly
                />
      
                <button className="h-10 w-10 bg-zinc-800/70 border border-zinc-700 rounded-md ml-2 flex items-center justify-center transition-colors hover:border-zinc-500 hover:bg-zinc-700/30 backdrop-blur-sm">
                  <svg
                    className="w-5 h-5 text-zinc-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                    />
                  </svg>
                </button>
              </div>
      
              {/* Animated Cursor */}
              <motion.div
                animate={cursorControls}
                initial={{ x: 0, y: 0 }}
                className={`absolute pointer-events-none transition-opacity duration-300 ${
                  isCursorVisible ? "opacity-100" : "opacity-0"
                }`}
                style={{
                  width: "20px",
                  height: "28px",
                  zIndex: 50,
                  left: 0,
                  top: 0,
                }}
              >
                <svg
                  width="16"
                  height="20"
                  viewBox="0 0 20 28"
                  fill="none"
                  className="drop-shadow-lg"
                >
                  <path
                    d="M2 2L2 22L8 17L12 26L15 24L11 16L18 16L2 2Z"
                    fill="white"
                    stroke="black"
                    strokeWidth="1.5"
                  />
                </svg>
              </motion.div>
            </div>
          </div>
        </motion.div>
      );
  };