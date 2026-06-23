'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useEvalContext } from '../_context/EvalContext';
import { Search, ArrowRight, TrendingUp, TrendingDown, Activity, Folder, FileBarChart } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface SearchResult {
  type: 'evalType' | 'category' | 'evaluation' | 'feature';
  evalType: string;
  evalTypeName: string;
  category?: string;
  categoryName?: string;
  evaluationId?: string;
  evaluationName?: string;
  featureId?: string;
  featureName?: string;
  description?: string;
  url: string;
  successRate?: number;
  promptCount?: number;
  matchReason: string;
}

interface GlobalSearchProps {
  onResultClick?: (result: SearchResult) => void;
  placeholder?: string;
  className?: string;
}

export default function GlobalSearch({ 
  onResultClick, 
  placeholder = "Search evaluations, categories, features...",
  className = "" 
}: GlobalSearchProps) {
  const { allEvals, loading } = useEvalContext();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const router = useRouter();
  const searchResults = useMemo(() => {
    if (!query.trim() || !allEvals) return [];

    setIsSearching(true);

    const results: SearchResult[] = [];
    // Decode HTML entities in search term to handle & and other special characters
    const searchTerm = query.toLowerCase().trim()
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");

    const formatEvalTypeName = (evalType: string) => (
      evalType.replace(/-/g, ' ')
        .replace(/([A-Z])/g, ' $1')
        .replace(/\b\w/g, l => l.toUpperCase())
        .trim()
    );

    const getRouteEvalType = (dataKey: string) => dataKey;

    Object.entries(allEvals).forEach(([evalTypeKey, evalTypeData]) => {
      if (!evalTypeData || typeof evalTypeData !== 'object') return;
      const evalTypeName = formatEvalTypeName(evalTypeKey);
      const routeEvalType = getRouteEvalType(evalTypeKey);

      // Decode HTML entities in names for proper searching
      const decodedEvalTypeName = evalTypeName
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");

      // Search eval types
      if (decodedEvalTypeName.toLowerCase().includes(searchTerm) || evalTypeKey.toLowerCase().includes(searchTerm)) {
        results.push({
          type: 'evalType',
          evalType: routeEvalType,
          evalTypeName,
          url: `/Evals/${routeEvalType}`,
          matchReason: `Evaluation type matches "${query}"`
        });
      }

      Object.entries(evalTypeData).forEach(([categoryKey, categoryData]) => {
        if (!categoryData || typeof categoryData !== 'object') return;
        const categoryName = categoryKey.replace(/-/g, ' ');
        const decodedCategoryName = categoryName
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'");

        // Search categories
        if (decodedCategoryName.toLowerCase().includes(searchTerm)) {
          results.push({
            type: 'category',
            evalType: routeEvalType,
            evalTypeName,
            category: categoryKey,
            categoryName,
            url: `/Evals/${routeEvalType}/${categoryKey}`,
            matchReason: `Category name matches "${query}"`
          });
        }

        Object.entries(categoryData).forEach(([evaluationId, evaluationData]: [string, any]) => {
          if (!evaluationData || typeof evaluationData !== 'object') return;
          const evaluationName = evaluationData.name || evaluationId;
          const description = evaluationData.description || '';
          const latestCycle = evaluationData.recentEvalCycles?.[0];

          const decodedEvaluationName = evaluationName
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'");

          const decodedDescription = description
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'");

          // Search evaluations by name
          if (decodedEvaluationName.toLowerCase().includes(searchTerm)) {
            results.push({
              type: 'evaluation',
              evalType: routeEvalType,
              evalTypeName,
              category: categoryKey,
              categoryName,
              evaluationId,
              evaluationName,
              description,
              url: `/Evals/${routeEvalType}/${categoryKey}/${evaluationId}`,
              successRate: latestCycle?.success,
              promptCount: latestCycle?.promptCount,
              matchReason: `Evaluation name matches "${query}"`
            });
          }

          // Search evaluations by description
          if (decodedDescription.toLowerCase().includes(searchTerm)) {
            results.push({
              type: 'evaluation',
              evalType: routeEvalType,
              evalTypeName,
              category: categoryKey,
              categoryName,
              evaluationId,
              evaluationName,
              description,
              url: `/Evals/${routeEvalType}/${categoryKey}/${evaluationId}`,
              successRate: latestCycle?.success,
              promptCount: latestCycle?.promptCount,
              matchReason: `Description contains "${query}"`
            });
          }

          // Search features
          if (evaluationData.features && typeof evaluationData.features === 'object') {
            Object.entries(evaluationData.features).forEach(([featureId, featureData]: [string, any]) => {
              if (!featureData || typeof featureData !== 'object') return;
              const featureName = featureData.name || featureId;
              const featureDescription = featureData.description || '';
              const latestFeatureCycle = featureData.evalData?.[0];

              const decodedFeatureName = featureName
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&#39;/g, "'");

              const decodedFeatureDescription = featureDescription
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&#39;/g, "'");

              if (decodedFeatureName.toLowerCase().includes(searchTerm)) {
                results.push({
                  type: 'feature',
                  evalType: routeEvalType,
                  evalTypeName,
                  category: categoryKey,
                  categoryName,
                  evaluationId,
                  evaluationName,
                  featureId,
                  featureName,
                  description: featureDescription,
                  url: `/Evals/${routeEvalType}/${categoryKey}/${evaluationId}/${featureId}`,
                  successRate: latestFeatureCycle?.success,
                  promptCount: latestFeatureCycle?.promptCount,
                  matchReason: `Feature name matches "${query}"`
                });
              }

              if (decodedFeatureDescription.toLowerCase().includes(searchTerm)) {
                results.push({
                  type: 'feature',
                  evalType: routeEvalType,
                  evalTypeName,
                  category: categoryKey,
                  categoryName,
                  evaluationId,
                  evaluationName,
                  featureId,
                  featureName,
                  description: featureDescription,
                  url: `/Evals/${routeEvalType}/${categoryKey}/${evaluationId}/${featureId}`,
                  successRate: latestFeatureCycle?.success,
                  promptCount: latestFeatureCycle?.promptCount,
                  matchReason: `Feature description contains "${query}"`
                });
              }
            });
          }
        });
      });
    });

    // Remove duplicates and limit results
    const uniqueResults = results.filter((result, index, self) =>
      index === self.findIndex(r => r.url === result.url)
    );

    // Sort by relevance (eval types first, then categories, then evaluations, then features)
    const sortedResults = uniqueResults.sort((a, b) => {
      const typeOrder = { evalType: 0, category: 1, evaluation: 2, feature: 3 };
      return typeOrder[a.type] - typeOrder[b.type];
    });

    setTimeout(() => setIsSearching(false), 150);
    return sortedResults.slice(0, 15);
  }, [query, allEvals]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => prev < searchResults.length - 1 ? prev + 1 : 0);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => prev > 0 ? prev - 1 : searchResults.length - 1);
          break;
        case 'Enter':
          e.preventDefault();
          if (searchResults[selectedIndex]) {
            const selected = searchResults[selectedIndex];
            if (onResultClick) onResultClick(selected);
            router.push(selected.url);
            setIsOpen(false);
            setQuery('');
          }
          break;
        case 'Escape':
          setIsOpen(false);
          setQuery('');
          break;
      }
      
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, searchResults]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [searchResults]);

  const getResultIcon = (type: string) => {
    switch (type) {
      case 'evalType': return <Folder className="w-4 h-4 text-blue-400" />;
      case 'category': return <FileBarChart className="w-4 h-4 text-green-400" />;
      case 'evaluation': return <span className="text-base">📊</span>;
      case 'feature': return <span className="text-base">⚡</span>;
      default: return <Search className="w-4 h-4 text-zinc-400" />;
    }
  };

  const getTrendIcon = (successRate?: number) => {
    if (!successRate) return Activity;
    if (successRate >= 70) return TrendingUp;
    if (successRate < 50) return TrendingDown;
    return Activity;
  };

  const getTrendColor = (successRate?: number) => {
    if (!successRate) return 'text-gray-500';
    if (successRate >= 70) return 'text-green-500';
    if (successRate < 50) return 'text-red-500';
    return 'text-yellow-500';
  };

  const SkeletonItem = ({ index }: { index: number }) => (
    <motion.div
      className="px-4 py-2.5"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.2 }}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 bg-zinc-600/50 rounded animate-pulse" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-2">
                <div className="h-4 bg-zinc-600/50 rounded animate-pulse w-32" />
                <div className="h-3 bg-zinc-600/30 rounded animate-pulse w-12" />
              </div>
              <div className="flex items-center space-x-1.5 mt-1">
                <div className="h-3 bg-zinc-600/30 rounded animate-pulse w-20" />
                <div className="h-2 bg-zinc-600/20 rounded animate-pulse w-2" />
                <div className="h-3 bg-zinc-600/30 rounded animate-pulse w-16" />
              </div>
            </div>
          </div>
        </div>
        <div className="h-3 bg-zinc-600/30 rounded animate-pulse w-8 ml-3" />
      </div>
    </motion.div>
  );

  return (
    <div className={`relative ${className}`}>
      <motion.div 
        className="relative"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-400 w-4 h-4" />
        <div className="relative w-full">
  <input
    type="text"
    value={query}
    onChange={(e) => {
      setQuery(e.target.value);
      setIsOpen(true);
    }}
    onFocus={() => setIsOpen(true)}
    placeholder="" // remove native placeholder
    className="w-full pl-10 pr-4 py-2.5 bg-zinc-800/50 border border-zinc-600/50 rounded-lg text-white placeholder-transparent transition-colors duration-200 focus:outline-none focus:ring-0 focus:border-zinc-600"
    disabled={loading}
  />

  {/* Animated placeholder overlay */}
  {query.length === 0 && (
  <AnimatePresence mode="wait">
    <motion.span
      key={placeholder}
      className="absolute left-10 inset-y-0 flex items-center text-sm text-zinc-400 pointer-events-none"
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -5 }}
      transition={{ duration: 0.3 }}
    >
      {placeholder}
    </motion.span>
  </AnimatePresence>
)}
</div>

        {loading && (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <div className="w-4 h-4 border-2 border-zinc-600 border-t-zinc-400 rounded-full animate-spin" />
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {isOpen && query.trim() && (
          <>
            <motion.div 
              className="relative top-full left-0 right-0 mt-1 bg-zinc-800/95 backdrop-blur-xl border border-zinc-600/50 rounded-lg shadow-2xl z-50 overflow-hidden"
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              style={{
                height: searchResults.length > 0 
                  ? `${Math.min(Math.max(searchResults.length, 1), 5) * 72 + 16}px`
                  : '200px'
              }}
            >
              <div className="overflow-y-auto h-full">
                {isSearching ? (
                  <div className="py-2">
                    {[...Array(3)].map((_, index) => (
                      <SkeletonItem key={index} index={index} />
                    ))}
                  </div>
                ) : searchResults.length > 0 ? (
                  <motion.div 
                    className="py-2"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.1, duration: 0.2 }}
                  >
                    {searchResults.map((result, index) => {
                      const TrendIcon = getTrendIcon(result.successRate);

                      return (
                        <motion.div
                          key={`${result.type}-${result.url}`}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.03, duration: 0.2 }}
                        >
                          <Link
                            href={result.url}
                            onClick={() => {
                              setIsOpen(false);
                              setQuery('');
                              if (onResultClick) onResultClick(result);
                            }}
                          >
                            <motion.div
                              className={`px-4 py-2.5 cursor-pointer transition-all duration-150 ${
                                index === selectedIndex 
                                  ? 'bg-zinc-700 border-l-4 border-blue-500' 
                                  : 'hover:bg-zinc-700/50'
                              }`}
                              whileHover={{ x: 2 }}
                              transition={{ duration: 0.1 }}
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center space-x-2">
                                    <span className="text-base flex-shrink-0">{getResultIcon(result.type)}</span>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center space-x-2">
                                        <h3 className="font-medium text-white truncate text-sm">
                                          {result.type === 'evalType' ? result.evalTypeName :
                                           result.type === 'feature' ? result.featureName :
                                           result.type === 'evaluation' ? result.evaluationName :
                                           result.categoryName}
                                        </h3>
                                        {result.successRate && (
                                          <div className="flex items-center space-x-1 flex-shrink-0">
                                            <TrendIcon className={`w-3 h-3 ${getTrendColor(result.successRate)}`} />
                                            <span className="text-xs font-medium text-zinc-300">
                                              {result.successRate}%
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                      <div className="flex items-center space-x-1.5 text-xs text-zinc-400 mt-0.5">
                                        <span>{result.evalTypeName}</span>
                                        {result.type !== 'evalType' && (
                                          <>
                                            <ArrowRight className="w-2.5 h-2.5" />
                                            <span>{result.categoryName}</span>
                                          </>
                                        )}
                                        {result.type === 'feature' && (
                                          <>
                                            <ArrowRight className="w-2.5 h-2.5" />
                                            <span>{result.evaluationName}</span>
                                          </>
                                        )}
                                      </div>
                                      {result.description && (
                                        <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">
                                          {result.description}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                {result.promptCount && (
                                  <div className="text-right ml-3 flex-shrink-0">
                                    <span className="text-xs text-zinc-400">
                                      {result.promptCount.toLocaleString()}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </motion.div>
                          </Link>
                        </motion.div>
                      );
                    })}
                  </motion.div>
                ) : (
                  <motion.div 
                    className="px-4 py-8 text-center text-zinc-400"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1, duration: 0.2 }}
                  >
                    <Search className="w-8 h-8 mx-auto mb-2 text-zinc-600" />
                    <p>No results found for "{query}"</p>
                    <p className="text-sm mt-1 text-zinc-500">Try searching for evaluation types, categories, providers, or features</p>
                  </motion.div>
                )}
              </div>
            </motion.div>

            <motion.div 
              className="fixed inset-0 z-40" 
              onClick={() => setIsOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
            />
          </>
        )}
      </AnimatePresence>
    </div>
  );
}