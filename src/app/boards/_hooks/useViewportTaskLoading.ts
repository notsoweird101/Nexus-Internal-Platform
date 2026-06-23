/**
 * LAZY LOADING HOOK: Load tasks only when list is in viewport
 * PURPOSE: Progressive loading for better performance
 * PERFORMANCE: Only loads visible tasks, saves memory and bandwidth
 */

import { useEffect, useState, RefObject } from 'react';

interface UseViewportTaskLoadingOptions {
  enabled?: boolean;
  threshold?: number; // 0 to 1, how much of element must be visible
  rootMargin?: string; // e.g., "100px" to load before entering viewport
}

interface UseViewportTaskLoadingReturn {
  isVisible: boolean;
  shouldLoadTasks: boolean;
}

export function useViewportTaskLoading(
  elementRef: RefObject<HTMLElement>,
  options: UseViewportTaskLoadingOptions = {}
): UseViewportTaskLoadingReturn {
  const {
    enabled = true,
    threshold = 0.1, // Load when 10% visible
    rootMargin = '200px' // Pre-load 200px before entering viewport
  } = options;

  const [isVisible, setIsVisible] = useState(false);
  const [shouldLoadTasks, setShouldLoadTasks] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setShouldLoadTasks(true); // Load immediately if not using lazy loading
      return;
    }

    const element = elementRef.current;
    if (!element) return;

    // Use Intersection Observer for efficient viewport detection
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsVisible(entry.isIntersecting);

          // Once visible, always load tasks (don't unload when scrolling away)
          if (entry.isIntersecting && !shouldLoadTasks) {
            setShouldLoadTasks(true);
          }
        });
      },
      {
        threshold,
        rootMargin
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [elementRef, enabled, threshold, rootMargin, shouldLoadTasks]);

  return {
    isVisible,
    shouldLoadTasks
  };
}

/**
 * Batch viewport loading for multiple lists
 * Prioritizes visible lists and loads nearby lists preemptively
 */
export function useBatchViewportLoading(
  listRefs: Map<string, RefObject<HTMLElement>>,
  options: UseViewportTaskLoadingOptions = {}
): Map<string, boolean> {
  const [loadingStates, setLoadingStates] = useState<Map<string, boolean>>(new Map());

  useEffect(() => {
    if (!options.enabled) {
      // Load all if lazy loading disabled
      const allLoaded = new Map();
      listRefs.forEach((_, listId) => allLoaded.set(listId, true));
      setLoadingStates(allLoaded);
      return;
    }

    const observers = new Map<string, IntersectionObserver>();
    const newLoadingStates = new Map(loadingStates);

    listRefs.forEach((ref, listId) => {
      const element = ref.current;
      if (!element) return;

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && !newLoadingStates.get(listId)) {
              newLoadingStates.set(listId, true);
              setLoadingStates(new Map(newLoadingStates));
            }
          });
        },
        {
          threshold: options.threshold || 0.1,
          rootMargin: options.rootMargin || '200px'
        }
      );

      observer.observe(element);
      observers.set(listId, observer);
    });

    return () => {
      observers.forEach(observer => observer.disconnect());
    };
  }, [listRefs, options.enabled, options.threshold, options.rootMargin]);

  return loadingStates;
}
