// Fixed [...segments]/page.tsx - Proper timing for feature detection
'use client';

import React, { useEffect, useState } from 'react';
import { useEvalContext } from '../../_context/EvalContext';
import { usePathname } from 'next/navigation';
import EvalRenderer from '../../_pages/EvalRenderer';
import CategoryOverviewPage from '../../_components/CategoryOverviewPage';
import PageHeader from '../../_components/PageHeader';
import LoadingState from '../../_components/LoadingState';
import { motion, AnimatePresence } from 'framer-motion';
import { parseEvalRoute, getEvalTypeFromRoute, formatEvalTypeName } from '../../_utils/routeUtils';

interface DynamicEvalPageProps {
  params: Promise<{
    evalType: string;
    segments: string[];
  }>;
}

export default function DynamicEvalPage({ params }: DynamicEvalPageProps) {
  const [resolvedParams, setResolvedParams] = useState<{ evalType: string; segments: string[] } | null>(null);
  const pathname = usePathname();
  
  const {
    loading: contextLoading,
    error,
    allEvals,
    setSelectedEvalType,
    setSelectedCategory,
    setSelectedEvaluation
  } = useEvalContext();

  // Add debug logging for data state
  console.log('🔍 Page.tsx data state:', {
    hasAllEvals: !!allEvals,
    contextLoading,
    resolvedParams: !!resolvedParams,
    allEvalsKeys: allEvals ? Object.keys(allEvals) : 'no data yet'
  });

  // Resolve params
  useEffect(() => {
    params.then(setResolvedParams);
  }, [params]);

  // Listen for search navigation events
  useEffect(() => {
    const handleSearchNavigation = (event: CustomEvent) => {
      const { result, url } = event.detail;
      console.log('🔍 Search navigation received:', result, url);
      
      // Parse the new URL to update params state
      const urlParts = url.split('/').filter(Boolean);
      if (urlParts.length >= 2 && urlParts[0] === 'analytics') {
        const [, evalType, ...segments] = urlParts;
        setResolvedParams({
          evalType,
          segments: segments || []
        });
      }
    };

    window.addEventListener('searchNavigation', handleSearchNavigation as EventListener);
    
    return () => {
      window.removeEventListener('searchNavigation', handleSearchNavigation as EventListener);
    };
  }, []);

  // Also listen for browser back/forward button
  useEffect(() => {
    const handlePopState = () => {
      // Re-parse current URL when user uses back/forward
      const urlParts = pathname.split('/').filter(Boolean);
      if (urlParts.length >= 2 && urlParts[0] === 'analytics') {
        const [, evalType, ...segments] = urlParts;
        setResolvedParams({
          evalType,
          segments: segments || []
        });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [pathname]);

  // FIXED: Parse route immediately when params are available, re-parse when data arrives
  useEffect(() => {
    if (!resolvedParams) return; // Only wait for params, not data

    const { evalType, segments } = resolvedParams;
    
    console.log('🎯 Parsing route with current data state:', {
      hasData: !!allEvals,
      evalType,
      segments
    });
    
    // Parse route with or without data - this enables both scenarios:
    // 1. Initial parse without data (basic route parsing)  
    // 2. Re-parse with data (feature detection)
    const routeData = parseEvalRoute([evalType, ...segments], allEvals);
    
    const {
      evalType: parsedEvalType,
      category,
      evalKey,
      isFeature
    } = routeData;

    console.log('🎯 Route parsing result:', { parsedEvalType, category, evalKey, isFeature });

    // Update context with parsed values
    setSelectedEvalType(parsedEvalType);
    if (category) setSelectedCategory(category);
    if (evalKey) setSelectedEvaluation(evalKey);
    
  }, [resolvedParams, allEvals, setSelectedEvalType, setSelectedCategory, setSelectedEvaluation]);
  // ^ Key change: Both resolvedParams AND allEvals trigger re-parsing

  // Show loading ONLY while params are being resolved OR while initial data loads
  const isLoading = !resolvedParams || (contextLoading && !allEvals);

  if (isLoading) {
    return (
      <motion.div className="min-h-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
        <PageHeader 
          title="Loading Evaluation..." 
          showCycleSelector={false} 
        />
        <LoadingState message="Loading evaluation data..." />
      </motion.div>
    );
  }
  
  if (error) {
    return (
      <motion.div className="min-h-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
        <PageHeader
          title="Error"
          showCycleSelector={false}
        />
        <div className="p-6">
          <motion.div 
            className="bg-red-50 border border-red-200 rounded-md p-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h3 className="text-red-800 font-medium">Error Loading Data</h3>
            <p className="text-red-600 mt-1">{error}</p>
          </motion.div>
        </div>
      </motion.div>
    );
  }

  // Parse route again for rendering (this will have the most up-to-date data)
  const { evalType, segments } = resolvedParams;
  const routeData = parseEvalRoute([evalType, ...segments], allEvals);

  const {
    evalType: parsedEvalType,
    category,
    toolId,
    evalKey,
    isFeature
  } = routeData;

  console.log('🚀 Final route data for rendering:', { parsedEvalType, category, toolId, evalKey, isFeature });

  // Route to feature or tool-level eval
  if (category && evalKey) {
    return (
      <motion.div className="min-h-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
        <PageHeader
          title={formatEvalTypeName(parsedEvalType)}
        />
        <div className="p-6 relative top-[11vh]">
          <EvalRenderer
            evalType={parsedEvalType}
            category={category}
            toolId={toolId!}
            evalKey={evalKey}
          />
        </div>
      </motion.div>
    );
  }

  // Route to category overview
  if (category) {
    return (
      <motion.div className="min-h-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
        <PageHeader
          title={formatEvalTypeName(parsedEvalType)}
        />
        <CategoryOverviewPage evalType={parsedEvalType} category={category} />
      </motion.div>
    );
  }

  // Route to evalType overview
  return (
    <motion.div className="min-h-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
      <PageHeader
        title={formatEvalTypeName(parsedEvalType)}
      />
      <div className="p-6 ">
        <EvalTypeOverview evalType={parsedEvalType} />
      </div>
    </motion.div>
  );
  
}

// Updated Eval Type Overview Component - uses context state updates
function EvalTypeOverview({ evalType }: { evalType: string }) {
  const { allEvals, setSelectedEvalType, setSelectedCategory } = useEvalContext();

  if (!allEvals) {
    return <LoadingState message="Loading evaluation type data..." />;
  }

  try {
    const evalTypeKey = getEvalTypeFromRoute(evalType);
    const evalData = allEvals[evalTypeKey];

    if (!evalData) {
      return (
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
          <h3 className="text-yellow-800 font-medium">Evaluation Type Not Found</h3>
          <p className="text-yellow-600 mt-1">
            Evaluation type "{evalType}" not found
          </p>
        </div>
      );
    }

    const categories = Object.entries(evalData);

    const handleCategoryClick = (categoryKey: string) => {
      // Update context state instead of window.location.href
      setSelectedEvalType(evalType);
      setSelectedCategory(categoryKey);
      
      // Update URL for bookmarking/sharing
      const newUrl = `/Evals/${evalType}/${categoryKey}`;
      window.history.pushState(null, '', newUrl);
      
      // Dispatch event to trigger re-render
      window.dispatchEvent(new CustomEvent('searchNavigation', {
        detail: { 
          result: { evalType, category: categoryKey }, 
          url: newUrl 
        }
      }));
    };

    return (
      <div className="space-y-6 scrollbar-hide">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-xl font-semibold mb-4">
            {formatEvalTypeName(evalType)} Categories
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {categories.map(([categoryKey]) => (
              <div
                key={categoryKey}
                className="bg-gray-50 p-6 rounded-lg hover:bg-gray-100 cursor-pointer transition-colors border border-gray-200 hover:border-blue-300"
                onClick={() => handleCategoryClick(categoryKey)}
              >
                <h3 className="font-medium text-gray-900 capitalize">
                  {categoryKey.replace(/-/g, ' ')}
                </h3>
                <p className="text-sm text-gray-600 mt-1">
                  Click to explore evaluations under this category
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  } catch (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <h3 className="text-red-800 font-medium">Error Loading Evaluation Type</h3>
        <p className="text-red-600 mt-1">Failed to load evaluation type data</p>
      </div>
    );
  }
}