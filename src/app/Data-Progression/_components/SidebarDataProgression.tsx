// _components/SidebarDataProgression.tsx
"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FileBarChart,
  Layers,
} from "lucide-react";
import { useDataProgressionStore } from "../_stores/dataProgressionStore";
import { useToolStructure } from "../_hooks/useDataProgressionQueries";

interface SidebarProps {
  currentPath?: string;
  onNavigate?: (url: string) => void;
}

// Helper function to convert strings to Title Case
const toTitleCase = (str: string): string => {
  if (!str) return "";
  return str
    .replace(/[-_]/g, ' ')
    .split(' ')
    .filter(word => word.length > 0)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

export default function SidebarDataProgression({
  currentPath,
  onNavigate,
}: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const actualCurrentPath = currentPath || pathname;

  // Get current query params
  const currentCategory = searchParams.get('category');
  const currentFeatureId = searchParams.get('feature_id');
  const currentSubFeatureId = searchParams.get('sub_feature_id');

  // Zustand store - use atomic selectors for better performance
  const selectedCategory = useDataProgressionStore(state => state.selectedCategory);
  const selectedFeature = useDataProgressionStore(state => state.selectedFeature);
  const selectedSubFeature = useDataProgressionStore(state => state.selectedSubFeature);
  const setSelectedCategory = useDataProgressionStore(state => state.setSelectedCategory);
  const setSelectedFeature = useDataProgressionStore(state => state.setSelectedFeature);
  const setSelectedSubFeature = useDataProgressionStore(state => state.setSelectedSubFeature);

  // Fetch tool structure for sidebar (NEW)
  const { data: toolStructure, isLoading: toolLoading } = useToolStructure();

  // Local state for UI responsiveness
  const [localExpandedCategories, setLocalExpandedCategories] = useState<Record<string, boolean>>({});
  const [localExpandedFeatures, setLocalExpandedFeatures] = useState<Record<string, boolean>>({});

  // Sync URL params with store
  useEffect(() => {
    if (currentCategory && currentCategory !== selectedCategory) {
      setSelectedCategory(currentCategory);
    }
    if (currentFeatureId && currentFeatureId !== selectedFeature) {
      setSelectedFeature(currentFeatureId);
    }
    if (currentSubFeatureId && currentSubFeatureId !== selectedSubFeature) {
      setSelectedSubFeature(currentSubFeatureId);
    }
  }, [currentCategory, currentFeatureId, currentSubFeatureId, selectedCategory, selectedFeature, selectedSubFeature, setSelectedCategory, setSelectedFeature, setSelectedSubFeature]);

  // Initialize expanded state based on current selection
  useEffect(() => {
    if (currentCategory) {
      setLocalExpandedCategories(prev => ({ ...prev, [currentCategory]: true }));
    }
    if (currentFeatureId) {
      setLocalExpandedFeatures(prev => ({ ...prev, [currentFeatureId]: true }));
    }
  }, [currentCategory, currentFeatureId]);

  // Group features by category from tool structure
  const categorizedFeatures = useMemo(() => {
    if (!toolStructure?.features) return {};

    const grouped: Record<string, typeof toolStructure.features> = {};
    toolStructure.features.forEach((feature) => {
      const category = feature.category;
      if (!grouped[category]) {
        grouped[category] = [];
      }
      grouped[category].push(feature);
    });

    return grouped;
  }, [toolStructure]);

  // Group subfeatures by feature from tool structure
  const subFeaturesByFeature = useMemo(() => {
    if (!toolStructure?.features) return {};

    const grouped: Record<string, typeof toolStructure.features[0]['subfeatures']> = {};
    toolStructure.features.forEach((feature) => {
      grouped[feature.feature_id] = feature.subfeatures || [];
    });

    return grouped;
  }, [toolStructure]);

  // Navigation helpers
  const buildUrl = useCallback((category?: string, featureId?: string, subFeatureId?: string) => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (featureId) params.set('feature_id', featureId);
    if (subFeatureId) params.set('sub_feature_id', subFeatureId);

    const queryString = params.toString();
    return `/Data-Progression${queryString ? `?${queryString}` : ''}`;
  }, []);

  const handleNavigation = useCallback((url: string) => {
    if (onNavigate) {
      onNavigate(url);
    } else {
      router.push(url);
    }
  }, [onNavigate, router]);

  // Event handlers
  const handleCategoryClick = useCallback((category: string) => {
    setSelectedCategory(category);
    setSelectedFeature(null);
    setSelectedSubFeature(null);
    handleNavigation(buildUrl(category));
  }, [setSelectedCategory, setSelectedFeature, setSelectedSubFeature, handleNavigation, buildUrl]);

  const handleFeatureClick = useCallback((category: string, featureId: string) => {
    setSelectedCategory(category);
    setSelectedFeature(featureId);
    setSelectedSubFeature(null);
    handleNavigation(buildUrl(category, featureId));
  }, [setSelectedCategory, setSelectedFeature, setSelectedSubFeature, handleNavigation, buildUrl]);

  const handleSubFeatureClick = useCallback((category: string, featureId: string, subFeatureId: string) => {
    setSelectedCategory(category);
    setSelectedFeature(featureId);
    setSelectedSubFeature(subFeatureId);
    handleNavigation(buildUrl(category, featureId, subFeatureId));
  }, [setSelectedCategory, setSelectedFeature, setSelectedSubFeature, handleNavigation, buildUrl]);

  const toggleCategoryLocal = useCallback((category: string) => {
    setLocalExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  }, []);

  const toggleFeatureLocal = useCallback((featureId: string) => {
    setLocalExpandedFeatures(prev => ({
      ...prev,
      [featureId]: !prev[featureId]
    }));
  }, []);

  // Loading state
  if (toolLoading) {
    return (
      <div className="w-[20vw] bg-zinc-900/50 border-r border-white/10 h-full overflow-y-auto scrollbar-hide">
        <div>
          {/* Header Skeleton */}
          <div className="border-r border-white/10 w-[20vw]">
            <div className="w-[19.9vw] grid p-6 pb-0 pt-0 fixed bg-zinc-900/10 h-[6%] backdrop-blur-3xl content-center rounded-b-md" style={{ zIndex: "1" }}>
              <div className="flex items-center justify-between">
                <motion.div
                  className="w-40 h-6 bg-zinc-700/50 rounded animate-pulse"
                  animate={{ opacity: [0.5, 1, 0.5] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
              </div>
            </div>
          </div>

          {/* Categories Skeleton */}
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
                  <div className="w-full px-3 py-2 rounded-lg bg-zinc-800/30 border border-white/5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-4 h-4 bg-zinc-600/50 rounded animate-pulse" />
                        <div className="w-32 h-4 bg-zinc-600/50 rounded animate-pulse" />
                      </div>
                      <div className="w-4 h-4 bg-zinc-600/50 rounded animate-pulse" />
                    </div>
                  </div>
                </motion.div>
              ))}
            </nav>
          </div>
        </div>
      </div>
    );
  }

  // Main sidebar render
  return (
    <div className="w-[20vw] bg-zinc-900/50 border-r border-white/10 h-full overflow-y-auto scrollbar-hide z-[100]">
      <div>
        {/* Header */}
        <div className="border-r border-white/10 w-[20vw]">
          <div
            className="w-[19.9vw] grid p-6 pb-0 pt-0 fixed bg-zinc-900/10 h-[6%] backdrop-blur-3xl content-center rounded-b-md"
            style={{ zIndex: "1" }}
          >
            <div className="flex items-center justify-between">
              <motion.h2
                className="text-lg font-semibold text-white hover:cursor-pointer"
                onClick={() => handleNavigation("/Data-Progression")}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5 }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                Data Progression
              </motion.h2>
            </div>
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
            {Object.entries(categorizedFeatures).map(([category, features], categoryIndex) => {
              const isCategoryExpanded = localExpandedCategories[category];
              const isCategorySelected = currentCategory === category;

              return (
                <motion.div
                  key={category}
                  className="space-y-1"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: categoryIndex * 0.1, duration: 0.3 }}
                >
                  {/* Category Header */}
{/* Category Header */}
<div className="flex items-center">
  <button
    onClick={() => handleCategoryClick(category)}
    className={`flex-1 text-left px-3 py-2 rounded-lg transition-colors flex items-center group min-w-0 ${
      isCategorySelected
        ? "bg-zinc-600/20 text-zinc-400 border border-zinc-500/30"
        : "text-white/70 hover:bg-zinc-800/50 hover:text-white"
    }`}
  >
    <div className="flex items-center space-x-2 min-w-0 flex-1">
      <motion.div
        animate={{ rotate: isCategoryExpanded ? 15 : 0 }}
        transition={{ duration: 0.15 }}
        className="flex-shrink-0"
      >
        {isCategoryExpanded ? (
          <FolderOpen className="w-4 h-4" />
        ) : (
          <Folder className="w-4 h-4" />
        )}
      </motion.div>
      <span 
        className="font-medium truncate" 
        title={toTitleCase(category)}
      >
        {toTitleCase(category)}
      </span>
    </div>
  </button>

  {/* Expand/Collapse Button */}
  <motion.button
    onClick={(e) => {
      e.stopPropagation();
      toggleCategoryLocal(category);
    }}
    className="p-1 ml-1 text-white/50 hover:text-white/70 transition-colors duration-100 flex-shrink-0"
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
</div>


                  {/* Features */}
                  <AnimatePresence>
                    {isCategoryExpanded && (
                      <motion.div
                        className="ml-4 space-y-1 border-l border-white/10 pl-1"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: "easeInOut" }}
                      >
                        {features.map((feature: any, featureIndex: number) => {
                          const isFeatureExpanded = localExpandedFeatures[feature.feature_id];
                          const isFeatureSelected = currentFeatureId === feature.feature_id;
                          const featureSubFeatures = subFeaturesByFeature[feature.feature_id] || [];

                          return (
                            <motion.div
                              key={feature.feature_id}
                              className="space-y-1"
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{
                                delay: featureIndex * 0.03,
                                duration: 0.15,
                              }}
                            >
                              {/* Feature Header */}
                              <div className="flex items-center">
                                <button
                                  onClick={() => handleFeatureClick(category, feature.feature_id)}
                                  className={`flex-1 text-left px-3 py-2 rounded-lg transition-all duration-100 flex items-center group truncate ${
                                    isFeatureSelected
                                      ? "bg-zinc-600/20 text-zinc-400 border border-zinc-500/30"
                                      : "text-white/70 hover:bg-zinc-800/50 hover:text-white"
                                  }`}
                                >
                                  <div className="flex items-center space-x-2 flex-1 min-w-0">
                                    <FileBarChart className="w-4 h-4 flex-shrink-0" />
                                    <span className="text-sm truncate">
                                      {toTitleCase(feature.feature_name)}
                                    </span>
                                  </div>
                                </button>

                                {/* Feature Expand/Collapse Button */}
                                {featureSubFeatures.length > 0 && (
                                  <motion.button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleFeatureLocal(feature.feature_id);
                                    }}
                                    className="p-1 ml-1 text-white/50 hover:text-white/70 transition-colors duration-100 flex-shrink-0"
                                    whileHover={{ scale: 1.1 }}
                                    whileTap={{ scale: 0.9 }}
                                    transition={{ duration: 0.1 }}
                                  >
                                    {isFeatureExpanded ? (
                                      <ChevronDown className="w-3 h-3" />
                                    ) : (
                                      <ChevronRight className="w-3 h-3" />
                                    )}
                                  </motion.button>
                                )}
                              </div>

                              {/* Sub Features */}
                              <AnimatePresence>
                                {isFeatureExpanded && featureSubFeatures.length > 0 && (
                                  <motion.div
                                    className="ml-6 space-y-1 border-l border-white/10 pl-1"
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={{ duration: 0.15, ease: "easeInOut" }}
                                  >
                                    {featureSubFeatures.map((subFeature: any, subIndex: number) => {
                                      const isSubFeatureSelected = currentSubFeatureId === subFeature.sub_feature_id;

                                      return (
                                        <button
                                          key={subFeature.sub_feature_id}
                                          onClick={() => handleSubFeatureClick(category, feature.feature_id, subFeature.sub_feature_id)}
                                          className={`w-full text-left px-3 py-2 rounded-lg transition-all duration-75 flex items-center justify-between group truncate ${
                                            isSubFeatureSelected
                                              ? "bg-zinc-600/20 text-zinc-400 border border-zinc-500/30"
                                              : "text-white/60 hover:bg-zinc-800/50 hover:text-white/80"
                                          }`}
                                        >
                                          <div className="flex items-center space-x-2 flex-1 min-w-0 truncate">
                                            <Layers className="w-3 h-3 flex-shrink-0" />
                                            <span className="text-xs truncate">
                                              {toTitleCase(subFeature.sub_feature_name)}
                                            </span>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </motion.div>
                                )}
                              </AnimatePresence>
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
      </div>
    </div>
  );
}
