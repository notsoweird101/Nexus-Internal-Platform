"use client";

import React, { useState } from "react";
import { useEvalContext } from "../_context/EvalContext";
import {
  ChevronDown,
  Search,
  Plus,
  Settings,
  ChevronRight,
  Home,
  X
} from "lucide-react";
import SearchModal from "./SearchModal";
import { useSearchShortcut } from "../_hooks/useSearchShortcut";
import { usePathname } from "next/navigation";
import CreateEvalTypeModal from "./CreateEvalTypeModal";
import SettingsModal from "./SettingsModal";
import { motion, AnimatePresence } from "framer-motion";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/app/utils/init-firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Combobox,
  ComboboxInput,
  ComboboxOptions,
  ComboboxOption,
} from '@headlessui/react';
import CycleDropdown from "./CycleDropdown";
interface PageHeaderProps {
  title: string;
  showCycleSelector?: boolean;
  showSearch?: boolean;
}

interface BreadcrumbItem {
  label: string;
  href?: string;
  isActive?: boolean;
}

export default function PageHeader({
  title,
  showCycleSelector = true,
  showSearch = true,
}: PageHeaderProps) {
  const evalContext = useEvalContext();
  const { selectedCycle, setSelectedCycle, allEvals } = evalContext;

  // Add local state to test if context is the issue
  const [localSelectedCycle, setLocalSelectedCycle] = useState<string | null>(null);
  // Sync local state with context for testing
  React.useEffect(() => {
    if (selectedCycle !== localSelectedCycle) {
      setLocalSelectedCycle(selectedCycle || "");
    }
  }, [selectedCycle, localSelectedCycle]);

  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  // Route detection
  const isAnalyticsRoot = pathname === "/Evals";
  const isAnalyticsSubRoute =
    pathname.startsWith("/Evals/") && !isAnalyticsRoot;

  // Extract eval type from route
  const getEvalTypeFromRoute = () => {
    if (isAnalyticsSubRoute) {
      const pathParts = pathname.split("/");
      return pathParts[2]; // Get the eval type from the path
    }
    return "";
  };

  // Generate breadcrumbs based on current route
  const generateBreadcrumbs = (): BreadcrumbItem[] => {
    const breadcrumbs: BreadcrumbItem[] = [];

    // Always start with Analytics root
    breadcrumbs.push({
      label: "Evals",
      href: "/Evals",
      isActive: isAnalyticsRoot,
    });

    if (isAnalyticsSubRoute) {
      const pathParts = pathname.split("/").filter(Boolean);

      // Remove 'analytics' from pathParts since we already added it
      const routeParts = pathParts.slice(1);

      if (routeParts.length >= 1) {
        // Eval Type
        const evalType = routeParts[0];
        const evalTypeDisplay = evalType
          .split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ");

        breadcrumbs.push({
          label: evalTypeDisplay,
          href: `/Evals/${evalType}`,
          isActive: routeParts.length === 1,
        });
      }

      if (routeParts.length >= 2) {
        // Category
        const category = routeParts[1];
        const categoryDisplay = category
          .split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ");

        breadcrumbs.push({
          label: categoryDisplay,
          href: `/Evals/${routeParts[0]}/${category}`,
          isActive: routeParts.length === 2,
        });
      }

      if (routeParts.length >= 3) {
        // Individual Evaluation
        const evalId = routeParts[2];
        const evalDisplay = evalId
          .split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ");

        breadcrumbs.push({
          label: evalDisplay,
          isActive: true, // This is always the current page
        });
      }
    }

    return breadcrumbs;
  };

  const breadcrumbs = generateBreadcrumbs();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const { shortcutDisplay } = useSearchShortcut({
    onOpen: () => setIsSearchModalOpen(true),
    disabled: !showSearch,
  });
  const [isCreating, setIsCreating] = useState(false);
  const [expandedEvalTypes, setExpandedEvalTypes] = useState<
    Record<string, boolean>
  >({});

  // Get cycle ID - handle both .id and .cycleId properties, ensure string return
  const getCycleId = (c: any): string => {
    const id = c.cycleId ?? c.id;
    return typeof id === "string" ? id : String(id);
  };

  const createEvalType = async (evalTypeName: string, categoryName: string) => {
    setIsCreating(true);

    try {
      const evalTypeKey = evalTypeName.toLowerCase().replace(/\s+/g, "-");
      const categoryKey = categoryName.toLowerCase().replace(/\s+/g, "-");

      const evalTypeDocRef = doc(db, "Evals", evalTypeKey);

      // Check if eval type document already exists
      const docSnapshot = await getDoc(evalTypeDocRef);
      if (docSnapshot.exists()) {
        alert(
          `Eval type "${evalTypeName}" already exists. Please choose a different name.`
        );
        setIsCreating(false);
        return;
      }

      // Data structure: category as primary key
      const data = {
        [categoryKey]: {},
      };

      // Set data in Firestore (document creation)
      await setDoc(evalTypeDocRef, data);

      setIsModalOpen(false);
      setExpandedEvalTypes((prev: any) => ({ ...prev, [evalTypeKey]: true }));
      alert("Eval type and category created successfully in Firestore!");
    } catch (error) {
      alert(`Failed to create eval type: ${(error as Error).message}`);
    } finally {
      setIsCreating(false);
    }
  };

  // Get current route data for cycle information
  const getCurrentRouteData = () => {
    if (!isAnalyticsSubRoute || !allEvals) return null;

    const pathParts = pathname.split("/");
    const evalType = pathParts[2];
    const category = pathParts[3];
    const toolId = pathParts[4];

    if (!evalType || !category || !toolId) return null;

    const tools = allEvals[evalType]?.[category];
    if (!tools) return null;

    // Find the tool data
    let resolvedToolId = toolId;
    if (!tools[toolId]) {
      resolvedToolId =
        Object.keys(tools).find((key) => key.endsWith(toolId)) || toolId;
    }

    return tools[resolvedToolId] || null;
  };

  const currentToolData = getCurrentRouteData();

  // Updated cycle logic to get cycles from current route data
  const availableCycles =
    currentToolData?.recentEvalCycles &&
    currentToolData.recentEvalCycles.length > 0
      ? [...currentToolData.recentEvalCycles]
          .map((c: any) => getCycleId(c))
          .sort((a: string, b: string) => {
            const aNum = parseInt(a) || 0;
            const bNum = parseInt(b) || 0;
            return bNum - aNum; // Descending order (newest first)
          })
      : [];

  // Initialize selectedCycle only when there's no selection and cycles become available
  React.useEffect(() => {
    if (availableCycles.length > 0) {
      const currentCycleExists =
        selectedCycle && availableCycles.includes(selectedCycle);

      if (!selectedCycle || selectedCycle === "" || !currentCycleExists) {
        const firstCycle = availableCycles[0];

        // Try both context and local state
        setSelectedCycle(firstCycle);
        setLocalSelectedCycle(firstCycle);
      }
    }
  }, [availableCycles.join(","), setSelectedCycle, setLocalSelectedCycle]);

  // State for controlling open state manually
const [isDropdownOpen, setIsDropdownOpen] = useState(false);
const defaultCycle = React.useMemo(() => {
  return availableCycles.length > 0 ? availableCycles[0] : '';
}, [availableCycles]);
const activeCycle = localSelectedCycle && availableCycles.includes(localSelectedCycle)
  ? localSelectedCycle
  : defaultCycle;




// Default cycle for internal fallback


  return (
    <>
      <div className="bg-zinc-900/30 border-b border-white/10 px-6 py-3 fixed w-[80vw] backdrop-blur-2xl z-[10]">
        {/* Breadcrumbs */}
        {breadcrumbs.length > 1 && (
          <div className="pb-2 border-b border-white/10 mb-2">
            <nav className="flex items-center space-x-2 text-xs ">
              <Link
                href="/Evals"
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
          <div>
            <h1 className="text-2xl font-bold text-white">{title}</h1>
          </div>

          <div className="flex items-center space-x-4">
            {showSearch && (
              <div className="flex items-center">
                <button
                  onClick={() => setIsSearchModalOpen(true)}
                  className="hidden md:flex items-center space-x-2 px-3 h-10 bg-zinc-800/50 border border-white/10 rounded-lg hover:bg-zinc-700/50 transition-colors text-white/70 hover:text-white min-w-[16rem]"
                >
                  <Search className="w-4 h-4" />
                  <span className="flex-1 text-left text-sm">
                    Search evaluations...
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

{showCycleSelector && availableCycles.length > 0 && (
  <div className="flex items-center space-x-4">
    <CycleDropdown
      cycles={availableCycles}
      selectedCycle={localSelectedCycle}
      onCycleChange={(cycle) => {
        setLocalSelectedCycle(cycle);
        // Use the default cycle for context when null is selected
        setSelectedCycle(cycle || defaultCycle);
      }}
      placeholder="Select Cycle"
      className=""
    />
  </div>
)}

            {/* Conditional buttons based on route */}
            {isAnalyticsRoot && (
              <button
                onClick={() => setIsModalOpen(true)}
                className="h-10 w-10 bg-zinc-800 border border-white/10 rounded-lg hover:bg-zinc-700 transition text-white flex items-center justify-center"
                title="Create New Eval Type"
              >
                <Plus className="h-5 w-5" />
              </button>
            )}

            {isAnalyticsSubRoute && (
              <button
                onClick={() => setIsSettingsModalOpen(true)}
                className="h-10 w-10 bg-zinc-800 border border-white/10 rounded-lg hover:bg-zinc-700 transition text-white flex items-center justify-center"
                title="Settings"
              >
                <Settings className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {showSearch && (
        <SearchModal
          isOpen={isSearchModalOpen}
          onClose={() => setIsSearchModalOpen(false)}
          onResultClick={(result) => {
            router.push(result.url); // ✅ client-side routing
            setIsSearchModalOpen(false); // ✅ close modal after navigation
          }}
        />
      )}

      <CreateEvalTypeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={createEvalType}
        isLoading={isCreating}
      />

      {isAnalyticsSubRoute && (
        <AnimatePresence>
          {isSettingsModalOpen && (
            <motion.div
              key={`settings-modal-${getEvalTypeFromRoute()}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <SettingsModal
                isOpen={isSettingsModalOpen}
                onClose={() => setIsSettingsModalOpen(false)}
                evalType={getEvalTypeFromRoute()}
              />
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </>
  );
}
