"use client";

import React, { useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useLenisContainer } from '@/app/hooks/useLenis';
import { IoCreateOutline } from "react-icons/io5";

import { useCategoriesQuery } from "../../_queries/useCategoriesQuery";
import { useUIStore } from "../../_stores/uiStore";
import { useForumPermissions, useUserMeta } from "../../../hooks/usePermissions";
import { IconRenderer } from '../IconRenderer';
import PostModal from "../Posts/postModal";
import CreateFab from '../CreateFab';
import CreateCategoryModal from './CreateCategoryModal';
import CreateForumModal from './CreateForumModal';

import type { Category, Forum, UserRole } from "../../_types/forums";

const SkeletonLoading = () => (
  <div className="max-h-[95vh] w-full text-white pt-8 px-4 md:px-10 font-manrope">
    <div className="md:min-w-6xl mx-auto border border-zinc-800 rounded-lg lg:min-w-8xl">
      <div className="bg-zinc-900/60 py-10 text-center border-b border-zinc-800">
        <div className="h-10 w-40 bg-zinc-800 animate-pulse rounded-md mx-auto"></div>
      </div>

      <div className="flex flex-col bg-zinc-900 max-h-[70vh] overflow-y-auto scrollbar-hide">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className={`p-8 border-b border-zinc-800 animate-pulse ${
              idx > 0 ? "border-t border-zinc-700" : ""
            }`}
          >
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 bg-zinc-800 rounded-xl"></div>
              <div className="h-8 w-1/4 bg-zinc-800 rounded-md"></div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 md:grid-cols-2 gap-6">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="p-8 bg-zinc-800 border border-zinc-700 rounded-lg"
                >
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 bg-zinc-700 rounded-lg"></div>
                    <div className="flex-1">
                      <div className="h-6 bg-zinc-700 rounded-md w-3/4 mb-3"></div>
                      <div className="h-4 bg-zinc-700 rounded-md w-full"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// Empty category state with original design
const EmptyCategoryState = ({ isAdmin }: { isAdmin: boolean }) => (
  <motion.div
    className="grid grid-cols-1 lg:grid-cols-3 md:grid-cols-2 gap-6"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{ duration: 0.5 }}
  >
    <div className="col-span-full text-center py-16 text-zinc-500">
      <div className="text-6xl mb-4 opacity-30">💬</div>
      <h3 className="text-lg font-medium text-zinc-400 mb-2">No forums yet</h3>
      <p className="text-sm max-w-md mx-auto">
        {isAdmin 
          ? "Create the first forum in this category using the + button in the bottom right." 
          : "This category doesn't have any forums yet. Check back later!"}
      </p>
    </div>
  </motion.div>
);

export default function ForumsContent() {
  const { isPostModalOpen, setPostModalOpen } = useUIStore();
  const { userType, isAdmin } = useUserMeta();

  // Add ref for the scroll container
  const forumsScrollRef = useRef<HTMLDivElement>(null);

  // Apply Lenis to the forums scroll container
  useLenisContainer(forumsScrollRef.current);

  const { data: forumData, isLoading, isError } = useCategoriesQuery();

  // Debug logging
  useEffect(() => {
    console.log('🔄 ForumsContent - Data update:', {
      categoriesCount: Object.keys(forumData || {}).length,
      userType,
      isAdmin,
      isLoading,
      timestamp: new Date().toISOString()
    });
  }, [forumData, userType, isAdmin, isLoading]);

  // Memoized filtered categories based on user permissions (keeping new logic)
  const filteredCategories = useMemo(() => {
    if (!forumData || !userType) return [];

    const userRole = userType as UserRole;
    const categories = Object.values(forumData);

    const filtered = categories.filter(category => {
      // For legacy categories without permissions, show to everyone
      if (!category.permissions || !category.permissions.read || !Array.isArray(category.permissions.read)) {
        return true;
      }
      
      // Check if user has read permission for this category (exact match)
      return category.permissions.read.includes(userRole);
    }).map(category => ({
      ...category,
      forums: Object.fromEntries(
        Object.entries(category.forums || {}).filter(([_, forum]) => {
          // For legacy forums without permissions, show to everyone
          if (!forum.permissions || !forum.permissions.read || !Array.isArray(forum.permissions.read)) {
            return true;
          }
          return forum.permissions.read.includes(userRole);
        })
      )
    })).sort((a, b) => (a.position || 0) - (b.position || 0));

    console.log('🎯 Filtered categories:', filtered.length);
    return filtered;
  }, [forumData, userType]);

  const openPostModal = () => setPostModalOpen(true);

  if (isLoading) return <SkeletonLoading />;
  if (isError) return <p className="text-red-400 text-center mt-10">Error loading forums</p>;
  if (!forumData) return <p className="text-red-400 text-center mt-10">No forum data available</p>;

  return (
    <>
      {/* Add inline styles for hiding scrollbars - ORIGINAL STYLES */}
      <style jsx>{`
        .forums-lenis-container {
          position: relative;
          scrollbar-width: none;
          -ms-overflow-style: none;
          isolation: isolate;
          overscroll-behavior: contain;
        }

        .forums-lenis-container::-webkit-scrollbar {
          display: none;
        }
      `}</style>

      {/* ORIGINAL DESIGN STRUCTURE */}
      <motion.div
        className="max-h-[95vh] w-full text-white pt-8 px-4 md:px-10 font-manrope"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <motion.div
          className="md:min-w-6xl mx-auto border border-zinc-800 rounded-lg lg:min-w-8xl"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          <motion.div
            className="bg-zinc-900/70 py-10 text-center border-b border-zinc-800"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <h1 className="text-4xl font-bold text-zinc-100">FORUMS</h1>
          </motion.div>

          {/* Scrollable container with Lenis applied - ORIGINAL STRUCTURE */}
          <motion.div
            ref={forumsScrollRef}
            className="max-h-[70vh] overflow-y-auto forums-lenis-container bg-zinc-800/70 backdrop-blur-sm"
            onWheel={(e) => {
              // Stop propagation to prevent main page scroll when scrolling in forums
              e.stopPropagation();
            }}
            onTouchMove={(e) => {
              // Stop propagation for touch events too
              e.stopPropagation();
            }}
          >
            <div>
              <AnimatePresence>
                {filteredCategories.map((category, categoryIndex) => {
                  return (
                    <motion.div
                      key={category.categoryId}
                      className={`p-8 border-b border-zinc-700/50 bg-zinc-900/20 hover:bg-zinc-800/20 transition-all duration-300 ${
                        categoryIndex > 0 ? "border-t border-zinc-700/50" : ""
                      }`}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ duration: 0.6, delay: categoryIndex * 0.1 }}
                    >
                      {/* ORIGINAL CATEGORY HEADER DESIGN */}
                      <motion.div
                        className="flex items-center gap-4 mb-8 text-white"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.5, delay: categoryIndex * 0.1 + 0.2 }}
                      >
                        <motion.span
                          whileHover={{ scale: 1.1, rotate: 5 }}
                          transition={{ type: "spring", stiffness: 300, damping: 20 }}
                          className="text-2xl bg-zinc-700/80 p-3 rounded-xl border border-zinc-600/60 shadow-lg hover:border-zinc-500/70"
                        >
                          {category.icon ? (
                            <IconRenderer config={category.icon} />
                          ) : (
                            <span className="text-2xl">📁</span>
                          )}
                        </motion.span>
                        <h2 className="font-semibold text-2xl text-zinc-100">
                          {category.displayName || category.categoryName}
                        </h2>
                      </motion.div>

                      {/* ORIGINAL FORUMS GRID DESIGN */}
                      {Object.keys(category.forums || {}).length === 0 ? (
                        <EmptyCategoryState isAdmin={isAdmin} />
                      ) : (
                        <motion.div
                          className="grid grid-cols-1 lg:grid-cols-3 md:grid-cols-2 gap-6"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.8, delay: categoryIndex * 0.1 + 0.4 }}
                        >
                          <AnimatePresence>
                            {Object.entries(category.forums || {})
                              .sort(([, a], [, b]) => (a.order || 0) - (b.order || 0))
                              .map(([forumKey, forum], forumIndex) => {
                                const typedForum = forum as Forum;

                                return (
                                  <motion.div
                                    key={forumKey}
                                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.9, y: -20 }}
                                    transition={{
                                      duration: 0.5,
                                      delay: categoryIndex * 0.1 + forumIndex * 0.05,
                                      type: "spring",
                                      stiffness: 300,
                                      damping: 25,
                                    }}
                                    whileHover={{
                                      scale: 1.02,
                                      y: -5,
                                      transition: { duration: 0.2 },
                                    }}
                                    whileTap={{ scale: 0.98 }}
                                  >
                                    {/* ORIGINAL FORUM CARD DESIGN - EXACT SAME STYLING */}
                                    <Link
                                      href={`/forumshift1?category_id=${category.categoryId}&forum_id=${forumKey}`}
                                      className="group flex items-center gap-6 p-8 bg-zinc-950/30 border border-zinc-700/60 rounded-lg hover:bg-zinc-900/90 transition-all duration-300 hover:shadow-lg hover:shadow-zinc-900/30 hover:border-zinc-600/70 cursor-pointer"
                                      aria-label={`Go to forum ${typedForum.title}`}
                                    >
                                      {/* ORIGINAL ICON CONTAINER DESIGN */}
                                      <motion.div
                                        whileHover={{ scale: 1.1, rotate: 10 }}
                                        transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                        className="bg-zinc-800/80 p-5 rounded-lg border border-zinc-700/50 group-hover:border-zinc-600/60 transition-all duration-300 shadow-sm"
                                      >
                                        <div className="text-zinc-200 group-hover:text-zinc-100 transition-colors">
                                          {typedForum.icon ? (
                                            <IconRenderer config={typedForum.icon} />
                                          ) : (
                                            <span className="text-2xl">💬</span>
                                          )}
                                        </div>
                                      </motion.div>
                                      
                                      {/* ORIGINAL TEXT CONTENT DESIGN */}
                                      <div>
                                        <h3 className="font-semibold text-lg text-zinc-100 group-hover:text-white transition-colors">
                                          {typedForum.title}
                                        </h3>
                                        <p className="text-sm text-zinc-400 mt-2 line-clamp-2 group-hover:text-zinc-300 transition-colors">
                                          {typedForum.description || "Join the discussion"}
                                        </p>
                                      </div>
                                    </Link>
                                  </motion.div>
                                );
                              })}
                          </AnimatePresence>
                        </motion.div>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Keep new CreateFab instead of old button */}
      <CreateFab />

      {/* Modals */}
      <PostModal isOpen={isPostModalOpen} setIsOpen={setPostModalOpen} />
      <CreateCategoryModal />
      <CreateForumModal />
    </>
  );
}
