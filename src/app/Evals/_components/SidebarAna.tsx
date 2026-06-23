"use client";

import React, { useState, useEffect, useCallback, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import { fetchAllEvals, subscribeToAllEvals } from "../_data";
import { formatEvalTypeName } from "../_utils/routeUtils";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FileBarChart,
  BarChart3,
} from "lucide-react";

interface SidebarProps {
  currentPath?: string;
  onNavigate?: (url: string) => void;
}

export default function EnhancedSidebar({
  currentPath,
  onNavigate,
}: SidebarProps) {
  // Independent state instead of context
  const [allEvals, setAllEvals] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition(); // ONLY for data updates, not UI state

  const router = useRouter();
  const pathname = usePathname();
  const actualCurrentPath = currentPath || pathname;

  // These need to be immediate for responsive UI - NO startTransition
  const [expandedCategories, setExpandedCategories] = useState<
    Record<string, boolean>
  >({});
  const [expandedEvalTypes, setExpandedEvalTypes] = useState<
    Record<string, boolean>
  >({});

  // Fetch data independently - only use startTransition for data updates
  useEffect(() => {
    setLoading(true);

    // Initial data load with cache-first
    fetchAllEvals(true)
      .then((data) => {
        setAllEvals(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("SidebarAna: Failed to initially load data:", err);
        setLoading(false);
      });

    // Real-time updates subscription - use startTransition ONLY for data updates
    const unsubscribe = subscribeToAllEvals(
      (freshData) => {
        startTransition(() => {
          setAllEvals(freshData); // Non-blocking data update
        });
        console.log("🔥 SidebarAna: Evals updated via real-time subscription");
      },
      (error) => {
        console.error("SidebarAna: Real-time subscription error:", error);
      }
    );

    // Cleanup function
    return () => {
      unsubscribe();
      console.log("🧹 SidebarAna: Real-time listener cleaned up");
    };
  }, []);

  // Initialize expanded state based on current path - IMMEDIATE
  React.useEffect(() => {
    if (actualCurrentPath) {
      const pathParts = actualCurrentPath.split("/").filter(Boolean);
      if (pathParts.length >= 3) {
        const [, evalType, category] = pathParts;
        // IMMEDIATE state update for UI responsiveness
        setExpandedEvalTypes((prev) => ({ ...prev, [evalType]: true }));
      }
    }
  }, [actualCurrentPath]);

  // IMMEDIATE toggle functions - no startTransition for UI state
  const toggleEvalType = useCallback((evalType: string) => {
    setExpandedEvalTypes((prev) => ({
      ...prev,
      [evalType]: !prev[evalType],
    }));
  }, []);

  const toggleCategory = useCallback((evalType: string, category: string) => {
    const key = `${evalType}-${category}`;
    setExpandedCategories((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  // FASTEST NAVIGATION - Immediate response
  const handleNavigation = useCallback((url: string) => {
    // Immediate navigation - highest priority
    if (onNavigate) {
      onNavigate(url);
    } else {
      router.push(url);
    }
  }, [onNavigate, router]);

  // Fast path checking - memoized for performance
  const isActive = useCallback((path: string) => {
    return (
      actualCurrentPath === path || actualCurrentPath.startsWith(path + "/")
    );
  }, [actualCurrentPath]);

  // Enhanced skeleton loading with animations
  if (loading || !allEvals) {
    return (
      <div className="w-[20vw] bg-zinc-900/50 border-r border-white/10 h-full overflow-y-auto scrollbar-hide">
        <div>
          {/* Header Skeleton */}
          <div className="border-r border-white/10 w-[20vw]">
            <div
              className="w-[19.9vw] grid p-6 pb-0 pt-0 fixed bg-zinc-900/10 h-[6%] backdrop-blur-3xl content-center rounded-b-md"
              style={{ zIndex: "1" }}
            >
              <div
                className="flex items-center justify-between"
                style={{ alignItems: "center" }}
              >
                <motion.div
                  className="w-40 h-6 bg-zinc-700/50 rounded animate-pulse"
                  animate={{ opacity: [0.5, 1, 0.5] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
              </div>
            </div>
          </div>

          {/* Navigation Skeleton */}
          <div className="p-4 relative top-[5vh]">
            <nav className="space-y-2">
              {[1, 2, 3, 4, 5].map((index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1, duration: 0.3 }}
                  className="space-y-1"
                >
                  {/* Eval Type Skeleton */}
                  <div className="w-full px-3 py-2 rounded-lg bg-zinc-800/30 border border-white/5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <motion.div
                          className="w-4 h-4 bg-zinc-600/50 rounded"
                          animate={{ opacity: [0.3, 0.7, 0.3] }}
                          transition={{
                            duration: 1.2,
                            repeat: Infinity,
                            delay: index * 0.2,
                          }}
                        />
                        <motion.div
                          className="w-32 h-4 bg-zinc-600/50 rounded"
                          animate={{ opacity: [0.3, 0.7, 0.3] }}
                          transition={{
                            duration: 1.2,
                            repeat: Infinity,
                            delay: index * 0.2 + 0.1,
                          }}
                        />
                      </div>
                      <motion.div
                        className="w-4 h-4 bg-zinc-600/50 rounded"
                        animate={{ opacity: [0.3, 0.7, 0.3] }}
                        transition={{
                          duration: 1.2,
                          repeat: Infinity,
                          delay: index * 0.2 + 0.2,
                        }}
                      />
                    </div>
                  </div>

                  {/* Categories Skeleton */}
                  <div className="ml-4 space-y-1 border-l border-white/10 pl-1">
                    {[1, 2, 3].map((catIndex) => (
                      <motion.div
                        key={catIndex}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          delay: index * 0.1 + catIndex * 0.05,
                          duration: 0.2,
                        }}
                        className="flex items-center"
                      >
                        <div className="flex-1 px-3 py-2 rounded-lg bg-zinc-800/20 border border-white/5">
                          <div className="flex items-center space-x-2">
                            <motion.div
                              className="w-4 h-4 bg-zinc-600/40 rounded"
                              animate={{ opacity: [0.2, 0.6, 0.2] }}
                              transition={{
                                duration: 1.4,
                                repeat: Infinity,
                                delay: index * 0.2 + catIndex * 0.1,
                              }}
                            />
                            <motion.div
                              className="w-24 h-3 bg-zinc-600/40 rounded"
                              animate={{ opacity: [0.2, 0.6, 0.2] }}
                              transition={{
                                duration: 1.4,
                                repeat: Infinity,
                                delay: index * 0.2 + catIndex * 0.1 + 0.1,
                              }}
                            />
                          </div>
                        </div>
                        <motion.div
                          className="p-1 ml-1 w-3 h-3 bg-zinc-600/40 rounded"
                          animate={{ opacity: [0.2, 0.6, 0.2] }}
                          transition={{
                            duration: 1.4,
                            repeat: Infinity,
                            delay: index * 0.2 + catIndex * 0.1 + 0.2,
                          }}
                        />
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              ))}
            </nav>
          </div>
        </div>
      </div>
    );
  }

  // Main sidebar with animations
  return (
    <>
      <div className="w-[20vw] bg-zinc-900/50 border-r border-white/10 h-full overflow-y-auto scrollbar-hide z-[100]">
        <div>
          <div className="border-r border-white/10 w-[20vw]">
            <div
              className="w-[19.9vw] grid p-6 pb-0 pt-0 fixed bg-zinc-900/10 h-[6%] backdrop-blur-3xl content-center rounded-b-md"
              style={{ zIndex: "1" }}
            >
              <div
                className="flex items-center justify-between"
                style={{ alignItems: "center" }}
              >
                <motion.h2
                  className="text-lg font-semibold text-white hover:cursor-pointer"
                  onClick={() => handleNavigation("/Evals")}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5 }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  style={{ 
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    WebkitTapHighlightColor: 'transparent'
                  }}
                  onTouchStart={() => {}}
                >
                  Evaluation Analytics
                </motion.h2>
              </div>
            </div>
          </div>

          {/* Evaluation Types */}
          <div className="p-4 relative top-[5vh]">
            <motion.nav
              className="space-y-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              {Object.entries(allEvals).map(
                ([evalTypeKey, evalTypeData], evalIndex) => {
                  if (!evalTypeData || typeof evalTypeData !== "object")
                    return null;

                  const isEvalTypeExpanded = expandedEvalTypes[evalTypeKey];
                  const categories = Object.entries(evalTypeData);

                  return (
                    <motion.div
                      key={evalTypeKey}
                      className="space-y-1"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: evalIndex * 0.1, duration: 0.3 }}
                    >
                      {/* Eval Type Header */}
                      <div className="flex items-center">
                        {/* Eval Type Navigation + Expansion Button */}
                        <button
                          onClick={() => {
                            // IMMEDIATE navigation - no startTransition
                            handleNavigation(`/Evals/${evalTypeKey}`);
                            // IMMEDIATE expansion toggle - no startTransition
                            toggleEvalType(evalTypeKey);
                          }}
                          className={`flex-1 text-left px-3 py-2 rounded-lg transition-colors flex items-center group truncate ${
                            isActive(`/Evals/${evalTypeKey}`)
                              ? "bg-zinc-600/20 text-zinc-400 border border-zinc-500/30"
                              : "text-white/70 hover:bg-zinc-800/50 hover:text-white"
                          }`}
                          style={{ 
                            outline: 'none', 
                            boxShadow: 'none',
                            border: 'none',
                            WebkitTapHighlightColor: 'transparent',
                            WebkitAppearance: 'none',
                            MozAppearance: 'none',
                            touchAction: 'manipulation',
                            userSelect: 'none'
                          }}
                          onFocus={(e) => e.target.blur()}
                          onTouchStart={() => {}}
                        >
                          <div className="flex items-center space-x-2">
                            <motion.div
                              animate={{ rotate: isEvalTypeExpanded ? 15 : 0 }}
                              transition={{ duration: 0.15 }}
                            >
                              {isEvalTypeExpanded ? (
                                <FolderOpen className="w-4 h-4" />
                              ) : (
                                <Folder className="w-4 h-4" />
                              )}
                            </motion.div>
                            <span className="font-medium truncate">
                              {formatEvalTypeName(evalTypeKey)}
                            </span>
                          </div>
                        </button>

                        {/* Additional Expand/Collapse Button (optional) */}
                        <motion.button
                          onClick={(e) => {
                            e.stopPropagation();
                            // IMMEDIATE toggle - no startTransition
                            toggleEvalType(evalTypeKey);
                          }}
                          className="p-1 ml-1 text-white/50 hover:text-white/70 transition-colors duration-100 flex-shrink-0"
                          style={{ 
                            outline: 'none', 
                            boxShadow: 'none',
                            border: 'none',
                            WebkitTapHighlightColor: 'transparent',
                            WebkitAppearance: 'none',
                            MozAppearance: 'none',
                            touchAction: 'manipulation',
                            userSelect: 'none'
                          }}
                          onFocus={(e) => e.target.blur()}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          transition={{ duration: 0.1 }}
                          onTouchStart={() => {}}
                        >
                          {isEvalTypeExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </motion.button>
                      </div>

                      {/* Categories */}
                      <AnimatePresence>
                        {isEvalTypeExpanded && (
                          <motion.div
                            className="ml-4 space-y-1 border-l border-white/10 pl-1"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2, ease: "easeInOut" }}
                          >
                            {categories.map(
                              ([categoryKey, categoryData], categoryIndex) => {
                                if (
                                  !categoryData ||
                                  typeof categoryData !== "object"
                                )
                                  return null;
                                const isCategoryExpanded =
                                  expandedCategories[
                                    `${evalTypeKey}-${categoryKey}`
                                  ];
                                const categoryPath = `/Evals/${evalTypeKey}/${categoryKey}`;
                                const evaluations =
                                  Object.entries(categoryData);

                                return (
                                  <motion.div
                                    key={categoryKey}
                                    className="space-y-1"
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{
                                      delay: categoryIndex * 0.03,
                                      duration: 0.15,
                                    }}
                                  >
                                    {/* Category Header */}
                                    <div className="flex items-center">
                                      {/* Category Navigation Button - ONLY navigates, doesn't expand */}
                                      <button
                                        onClick={() =>
                                          handleNavigation(categoryPath)
                                        }
                                        className={`flex-1 text-left px-3 py-2 rounded-lg transition-all duration-100 flex items-center group truncate ${
                                          isActive(categoryPath)
                                            ? "bg-zinc-600/20 text-zinc-400 border border-zinc-500/30"
                                            : "text-white/70 hover:bg-zinc-800/50 hover:text-white"
                                        }`}
                                        style={{ 
                                          outline: 'none', 
                                          boxShadow: 'none',
                                          border: 'none',
                                          WebkitTapHighlightColor: 'transparent',
                                          WebkitAppearance: 'none',
                                          MozAppearance: 'none',
                                          touchAction: 'manipulation',
                                          userSelect: 'none'
                                        }}
                                        onFocus={(e) => e.target.blur()}
                                        onTouchStart={() => {}}
                                      >
                                        <div className="flex items-center space-x-2 flex-1 min-w-0">
                                          <FileBarChart className="w-4 h-4 flex-shrink-0" />
                                          <span className="capitalize text-sm truncate">
                                            {categoryKey.replace(/-/g, " ")}
                                          </span>
                                        </div>
                                      </button>

                                      {/* Expand/Collapse Button - ONLY toggles expansion */}
                                      <motion.button
                                        onClick={(e) => {
                                          e.stopPropagation(); // Prevent any bubbling
                                          // IMMEDIATE toggle - no startTransition
                                          toggleCategory(evalTypeKey, categoryKey);
                                        }}
                                        className="p-1 ml-1 text-white/50 hover:text-white/70 transition-colors duration-100 flex-shrink-0"
                                        style={{ 
                                          outline: 'none', 
                                          boxShadow: 'none',
                                          border: 'none',
                                          WebkitTapHighlightColor: 'transparent',
                                          WebkitAppearance: 'none',
                                          MozAppearance: 'none',
                                          touchAction: 'manipulation',
                                          userSelect: 'none'
                                        }}
                                        onFocus={(e) => e.target.blur()}
                                        whileHover={{ scale: 1.1 }}
                                        whileTap={{ scale: 0.9 }}
                                        transition={{ duration: 0.1 }}
                                        onTouchStart={() => {}}
                                      >
                                        {isCategoryExpanded ? (
                                          <ChevronDown className="w-3 h-3" />
                                        ) : (
                                          <ChevronRight className="w-3 h-3" />
                                        )}
                                      </motion.button>
                                    </div>

                                    {/* Individual Evaluations */}
                                    <AnimatePresence>
                                      {isCategoryExpanded && (
                                        <motion.div
                                          className="ml-6 space-y-1 border-l border-white/10 pl-1"
                                          initial={{ opacity: 0, height: 0 }}
                                          animate={{
                                            opacity: 1,
                                            height: "auto",
                                          }}
                                          exit={{ opacity: 0, height: 0 }}
                                          transition={{
                                            duration: 0.15,
                                            ease: "easeInOut",
                                          }}
                                        >
                                          {evaluations.map(
                                            (
                                              [evalKey, evalData]: [
                                                string,
                                                any,
                                              ],
                                              evalItemIndex
                                            ) => {
                                              if (
                                                !evalData ||
                                                typeof evalData !== "object" ||
                                                !("name" in evalData)
                                              )
                                                return null;

                                              const evalPath = `/Evals/${evalTypeKey}/${categoryKey}/${evalKey}`;

                                              return (
                                                <button
                                                  key={evalKey}
                                                  onClick={() =>
                                                    handleNavigation(evalPath)
                                                  }
                                                  className={`w-full text-left px-3 py-2 rounded-lg transition-all duration-75 flex items-center justify-between group truncate ${
                                                    isActive(evalPath)
                                                      ? "bg-zinc-600/20 text-zinc-400 border border-zinc-500/30"
                                                      : "text-white/60 hover:bg-zinc-800/50 hover:text-white/80"
                                                  }`}
                                                  style={{ 
                                                    outline: 'none', 
                                                    boxShadow: 'none',
                                                    border: 'none',
                                                    WebkitTapHighlightColor: 'transparent',
                                                    WebkitAppearance: 'none',
                                                    MozAppearance: 'none',
                                                    touchAction: 'manipulation',
                                                    userSelect: 'none'
                                                  }}
                                                  onFocus={(e) => e.target.blur()}
                                                  onTouchStart={() => {}}
                                                >
                                                  <div className="flex items-center space-x-2 flex-1 min-w-0 truncate">
                                                    <span className="text-xs truncate">
                                                      {evalData.name}
                                                    </span>
                                                  </div>
                                                </button>
                                              );
                                            }
                                          )}
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
                                  </motion.div>
                                );
                              }
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                }
              )}
            </motion.nav>
            <button
              onClick={() => handleNavigation("/Evals/compare")}
              className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center group ${
                isActive("/analytics/compare")
                  ? "bg-zinc-600/20 text-zinc-400 border border-zinc-500/30"
                  : "text-white/70 hover:bg-zinc-800/50 hover:text-white"
              }`}
            >
              <div className="flex items-center space-x-2">
                <BarChart3 className="w-4 h-4" />
                <span>Compare Evaluations</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}