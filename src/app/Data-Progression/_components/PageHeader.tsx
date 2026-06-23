// _components/PageHeader.tsx
"use client";

import React, { useState } from "react";
import { useDataProgressionContext } from "../_context/DataProgressionContext";
import {
  ChevronRight,
  Search,
  Home,
  Database,
} from "lucide-react";
import SearchModal from "./SearchModal";
import EvaluationCycleSelect from "./EvaluationCycleSelect";
import { useSearchShortcut } from "../_hooks/useSearchShortcut";
import { usePathname, useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface PageHeaderProps {
  title?: string;
  showSearch?: boolean;
}

interface BreadcrumbItem {
  label: string;
  href?: string;
  isActive?: boolean;
}

export default function PageHeader({
  title,
  showSearch = true,
}: PageHeaderProps) {
  const dataProgressionContext = useDataProgressionContext();
  const { toolsData, featuresData } = dataProgressionContext;

  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Get current selections from URL and decode them properly
  const currentCategory = searchParams.get('category') ? decodeURIComponent(searchParams.get('category')!) : null;
  const currentFeatureId = searchParams.get('feature_id');
  const currentSubFeatureId = searchParams.get('sub_feature_id');

  // Route detection
  const isDataProgressionRoot = pathname === "/Data-Progression";

  // Generate breadcrumbs based on current route
  const generateBreadcrumbs = (): BreadcrumbItem[] => {
    const breadcrumbs: BreadcrumbItem[] = [];

    // Always start with Data Progression root
    breadcrumbs.push({
      label: "Data Progression",
      href: "/Data-Progression",
      isActive: isDataProgressionRoot && !currentCategory,
    });

    if (currentCategory) {
      // Category - handle & symbol properly
      const categoryDisplay = currentCategory
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
        .replace(/And/g, '&'); // Convert 'And' back to '&'

      breadcrumbs.push({
        label: categoryDisplay,
        href: `/Data-Progression?category=${encodeURIComponent(currentCategory)}`,
        isActive: !!(currentCategory && !currentFeatureId),
      });

      if (currentFeatureId) {
        // Feature
        const feature = featuresData.find(f => f.feature_id === currentFeatureId);
        const featureDisplay = feature?.feature_name || currentFeatureId
          .split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ");

        breadcrumbs.push({
          label: featureDisplay,
          href: `/Data-Progression?category=${encodeURIComponent(currentCategory)}&feature_id=${currentFeatureId}`,
          isActive: !!(currentFeatureId && !currentSubFeatureId),
        });

        if (currentSubFeatureId) {
          // Sub Feature
          const subFeatureDisplay = currentSubFeatureId
            .split("-")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");

          breadcrumbs.push({
            label: subFeatureDisplay,
            isActive: true, // This is always the current page
          });
        }
      }
    }

    return breadcrumbs;
  };

  const breadcrumbs = generateBreadcrumbs();

  const { shortcutDisplay } = useSearchShortcut({
    onOpen: () => setIsSearchModalOpen(true),
    disabled: !showSearch,
  });

  // Get current page title based on route
  const getCurrentTitle = (): string => {
    if (currentSubFeatureId) {
      return currentSubFeatureId
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
    }

    if (currentFeatureId) {
      const feature = featuresData.find(f => f.feature_id === currentFeatureId);
      return feature?.feature_name || currentFeatureId
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
    }

    if (currentCategory) {
      return currentCategory
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
        .replace(/And/g, '&'); // Convert 'And' back to '&'
    }

    return toolsData?.name || "Fusion 360 Data Progression";
  };

  return (
    <>
      <div className="bg-zinc-900/30 border-b border-white/10 px-6 py-3 fixed w-[80vw] backdrop-blur-2xl z-[10]">
        {/* Breadcrumbs */}
        {breadcrumbs.length > 1 && (
          <div className="pb-2 border-b border-white/10 mb-2">
            <nav className="flex items-center space-x-2 text-xs ">
              <Link
                href="/Data-Progression"
                className="flex items-center text-zinc-400 hover:text-white transition-colors"
              >
                <Home className="w-4 h-4" />
              </Link>

              {breadcrumbs.slice(1).map((crumb, index) => (
                <React.Fragment key={index}>
                  <ChevronRight className="w-3 h-3 text-zinc-500" />
                  {crumb.href && !crumb.isActive ? (
                    <Link
                      href={crumb.href}
                      className="text-zinc-400 hover:text-white transition-colors truncate max-w-32 md:max-w-none"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="text-white font-medium truncate max-w-32 md:max-w-none">
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <Database className="w-6 h-6 text-blue-400" />
            </div>
            <h1 className="text-2xl font-bold text-white">{getCurrentTitle()}</h1>
          </div>

          <div className="flex items-center space-x-4">
            {/* Evaluation Cycle Selector */}
            <EvaluationCycleSelect />

            {showSearch && (
              <div className="flex items-center">
                <button
                  onClick={() => setIsSearchModalOpen(true)}
                  className="hidden md:flex items-center space-x-2 px-3 h-10 bg-zinc-800/50 border border-white/10 rounded-lg hover:bg-zinc-700/50 transition-colors text-white/70 hover:text-white min-w-[16rem]"
                >
                  <Search className="w-4 h-4" />
                  <span className="flex-1 text-left text-sm">
                    Search features...
                  </span>
                  <kbd className="px-2 py-1 text-xs bg-zinc-700 border border-white/20 rounded text-white/60">
                    {shortcutDisplay}
                  </kbd>
                </button>

                <button
                  onClick={() => setIsSearchModalOpen(true)}
                  className="md:hidden p-2 bg-zinc-800/50 border border-white/10 rounded-lg hover:bg-zinc-700/50 transition-colors text-white/70 hover:text-white"
                >
                  <Search className="w-5 h-5" />
                </button>
              </div>
            )}

          </div>
        </div>
      </div>

      {showSearch && (
        <SearchModal
          isOpen={isSearchModalOpen}
          onClose={() => setIsSearchModalOpen(false)}
          onResultClick={(result) => {
            router.push(result.url);
            setIsSearchModalOpen(false);
          }}
        />
      )}
    </>
  );
}