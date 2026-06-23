/* -------------------------------------------------------------------------- */
/* ForumSidebar – Hierarchical navigation like analytics with categories/forums */
/* -------------------------------------------------------------------------- */

"use client";

import {
  useEffect,
  useState,
  useCallback,
  useMemo,
} from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Hash,
  Settings,
} from "lucide-react";
import { useForumManagement } from "../../_hooks/useForumManagement";
import { useUserMeta } from "../../../hooks/usePermissions";
import { IconRenderer } from '../IconRenderer';
import type { Forum } from "../../_types/forums";

interface SidebarProps {
  currentPath?: string;
  onNavigate?: (url: string) => void;
}

const ForumSidebar = ({ currentPath, onNavigate }: SidebarProps = {}) => {
  // Independent state management
  const { useAccessibleContent } = useForumManagement();
  const { data: accessibleData, isLoading } = useAccessibleContent();
  const { isAdmin } = useUserMeta();

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const actualCurrentPath = currentPath || pathname;

  // Get current route parameters
  const activeCategoryId = searchParams.get('category_id');

  // Immediate UI state - no startTransition for responsive interactions
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});

  // Categories data
  const categories = useMemo(() => {
    return accessibleData?.categories || [];
  }, [accessibleData]);

  // Initialize expanded state based on current path
  useEffect(() => {
    if (activeCategoryId) {
      setExpandedCategories(prev => ({ ...prev, [activeCategoryId]: true }));
    }
  }, [activeCategoryId]);

  // Restore expanded state from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("forumSidebarExpanded");
      if (saved) {
        const parsed = JSON.parse(saved);
        setExpandedCategories(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  // Save expanded state to localStorage
  const saveExpandedState = useCallback((newState: Record<string, boolean>) => {
    try {
      localStorage.setItem("forumSidebarExpanded", JSON.stringify(newState));
    } catch {
      // ignore
    }
  }, []);

  // Toggle category expansion - immediate response
  const toggleCategory = useCallback((categoryId: string) => {
    setExpandedCategories(prev => {
      const newState = { ...prev, [categoryId]: !prev[categoryId] };
      saveExpandedState(newState);
      return newState;
    });
  }, [saveExpandedState]);

  // Navigation handler - immediate response
  const handleNavigation = useCallback((url: string) => {
    if (onNavigate) {
      onNavigate(url);
    } else {
      router.push(url);
    }
  }, [onNavigate, router]);

  // Check if path is active
  const isActive = useCallback((path: string) => {
    return actualCurrentPath === path || actualCurrentPath.startsWith(path + "/");
  }, [actualCurrentPath]);

  // Category click handler
  const handleCategoryClick = useCallback((categoryId: string, hasForums: boolean) => {
    if (isAdmin) {
      // Admins can navigate to category management
      handleNavigation(`/forumshift1?category_id=${categoryId}`);
      toggleCategory(categoryId);
    } else if (hasForums) {
      // Regular users toggle and navigate
      toggleCategory(categoryId);
      handleNavigation(`/forumshift1?category_id=${categoryId}`);
    }
  }, [isAdmin, handleNavigation, toggleCategory]);

  // Forum click handler
  const handleForumClick = useCallback((categoryId: string, forumId: string) => {
    handleNavigation(`/forumshift1?category_id=${categoryId}&forum_id=${forumId}`);
  }, [handleNavigation]);

  // Enhanced skeleton loading matching analytics pattern
  if (isLoading || !accessibleData) {
    return (
      <aside className="w-[20vw] bg-zinc-900/50 border-r border-white/10 h-full overflow-y-auto scrollbar-hide">
        {/* Header Skeleton */}
        <div className="border-r border-white/10 w-[20vw]">
          <div
            className="w-[19.9vw] grid p-6 pb-0 pt-0 fixed bg-zinc-900/10 h-[6%] backdrop-blur-3xl content-center rounded-b-md"
            style={{ zIndex: 1 }}
          >
            <motion.div
              className="w-32 h-6 bg-zinc-700/50 rounded animate-pulse"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
          </div>
        </div>

        {/* Navigation Skeleton */}
        <div className="p-4 relative top-[5vh]">
          <nav className="space-y-2">
            {[1, 2, 3, 4].map((index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1, duration: 0.3 }}
                className="space-y-1"
              >
                {/* Category Skeleton */}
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
                        className="w-24 h-4 bg-zinc-600/50 rounded"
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

                {/* Forums Skeleton */}
                <div className="ml-4 space-y-1 border-l border-white/10 pl-1">
                  {[1, 2, 3].map((forumIndex) => (
                    <motion.div
                      key={forumIndex}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        delay: index * 0.1 + forumIndex * 0.05,
                        duration: 0.2,
                      }}
                      className="px-3 py-2 rounded-lg bg-zinc-800/20 border border-white/5"
                    >
                      <div className="flex items-center space-x-2">
                        <motion.div
                          className="w-4 h-4 bg-zinc-600/40 rounded"
                          animate={{ opacity: [0.2, 0.6, 0.2] }}
                          transition={{
                            duration: 1.4,
                            repeat: Infinity,
                            delay: index * 0.2 + forumIndex * 0.1,
                          }}
                        />
                        <motion.div
                          className="w-20 h-3 bg-zinc-600/40 rounded"
                          animate={{ opacity: [0.2, 0.6, 0.2] }}
                          transition={{
                            duration: 1.4,
                            repeat: Infinity,
                            delay: index * 0.2 + forumIndex * 0.1 + 0.1,
                          }}
                        />
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            ))}
          </nav>
        </div>
      </aside>
    );
  }

  // Main sidebar with analytics-style hierarchy
  return (
    <aside className="w-[20vw] bg-zinc-900/50 border-r border-white/10 h-full overflow-y-auto scrollbar-hide z-[100]">
      {/* Fixed Header */}
      <div className="border-r border-white/10 w-[20vw]">
        <div
          className="w-[19.9vw] grid p-6 pb-0 pt-0 fixed bg-zinc-900/10 h-[6%] backdrop-blur-3xl content-center rounded-b-md"
          style={{ zIndex: 1 }}
        >
          <motion.h2
            className="text-lg font-semibold text-white hover:cursor-pointer"
            onClick={() => handleNavigation("/forumshift1")}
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
          >
            Forums
          </motion.h2>
        </div>
      </div>

      {/* Categories Navigation */}
      <div className="p-4 relative top-[5vh]">
        <motion.nav
          className="space-y-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          {categories
            .sort((a, b) => (a.position || 0) - (b.position || 0))
            .map((category, categoryIndex) => {
              const isCategoryExpanded = expandedCategories[category.categoryId];
              const hasForums = Object.keys(category.forums || {}).length > 0;
              const categoryPath = `/forumshift1?category_id=${category.categoryId}`;

              return (
                <motion.div
                  key={category.categoryId}
                  className="space-y-1"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: categoryIndex * 0.1, duration: 0.3 }}
                >
                  {/* Category Header */}
                  <div className="flex items-center">
                    {/* Category Navigation + Expansion Button */}
                    <button
                      onClick={() => {
                        handleCategoryClick(category.categoryId, hasForums);
                      }}
                      className={`flex-1 text-left px-3 py-2 rounded-lg transition-colors flex items-center group truncate ${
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
                      disabled={!hasForums && !isAdmin}
                    >
                      <div className="flex items-center space-x-2">
                        <motion.div
                          animate={{ rotate: isCategoryExpanded ? 15 : 0 }}
                          transition={{ duration: 0.15 }}
                        >
                          {isCategoryExpanded ? (
                            <FolderOpen className="w-4 h-4" />
                          ) : (
                            <Folder className="w-4 h-4" />
                          )}
                        </motion.div>
                        <span className="font-medium truncate">
                          {category.displayName || category.categoryName}
                        </span>
                        {isAdmin && (
                          <Settings className="w-3 h-3 text-zinc-500" />
                        )}
                      </div>
                    </button>

                    {/* Expand/Collapse Button */}
                    {hasForums && (
                      <motion.button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCategory(category.categoryId);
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
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        transition={{ duration: 0.1 }}
                      >
                        {isCategoryExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </motion.button>
                    )}
                  </div>

                  {/* Forums List */}
                  <AnimatePresence>
                    {isCategoryExpanded && hasForums && (
                      <motion.div
                        className="ml-4 space-y-1 border-l border-white/10 pl-1"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: "easeInOut" }}
                      >
                        {Object.entries(category.forums || {})
                          .sort(([, a], [, b]) => ((a as Forum).order || 0) - ((b as Forum).order || 0))
                          .map(([forumId, forumData], forumIndex) => {
                            const forum = forumData as Forum;
                            const forumPath = `/forumshift1?category_id=${category.categoryId}&forum_id=${forumId}`;
                            const isForumActive = isActive(forumPath);

                            return (
                              <motion.div
                                key={forumId}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{
                                  delay: forumIndex * 0.03,
                                  duration: 0.15,
                                }}
                              >
                                <button
                                  onClick={() => handleForumClick(category.categoryId, forumId)}
                                  className={`w-full text-left px-3 py-2 rounded-lg transition-all duration-100 flex items-center justify-between group truncate ${
                                    isForumActive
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
                                >
                                  <div className="flex items-center space-x-2 flex-1 min-w-0">
                                    {forum.icon ? (
                                      <IconRenderer config={forum.icon} />
                                    ) : (
                                      <Hash className="w-4 h-4 flex-shrink-0" />
                                    )}
                                    <span className="text-sm truncate">
                                      {forum.title || "Untitled Forum"}
                                    </span>
                                  </div>
                                  <span className="text-xs text-gray-400 select-none tabular-nums">
                                    {forum.stats?.postsCount || 0}
                                  </span>
                                </button>
                              </motion.div>
                            );
                          })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
        </motion.nav>
      </div>
    </aside>
  );
};

export default ForumSidebar;