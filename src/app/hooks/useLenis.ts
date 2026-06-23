'use client';

import { useEffect, useRef, useCallback } from 'react';
import Lenis from '@studio-freight/lenis';

interface LenisOptions {
  duration?: number;
  easing?: (t: number) => number;
  wheelMultiplier?: number;
  touchMultiplier?: number;
  infinite?: boolean;
  orientation?: 'vertical' | 'horizontal';
  gestureOrientation?: 'vertical' | 'horizontal' | 'both';
}

export const useLenis = (options?: LenisOptions) => {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    // Initialize Lenis for the entire page
    const lenis = new Lenis({
      duration: options?.duration || 1.2,
      easing: options?.easing || ((t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))),
      wheelMultiplier: options?.wheelMultiplier || 1,
      touchMultiplier: options?.touchMultiplier || 2,
      infinite: options?.infinite || false,
      orientation: options?.orientation || 'vertical',
      gestureOrientation: options?.gestureOrientation || 'vertical',
    });

    lenisRef.current = lenis;

    // Animation frame function
    function raf(time: number) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }

    requestAnimationFrame(raf);

    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [
    options?.duration, 
    options?.easing, 
    options?.wheelMultiplier, 
    options?.touchMultiplier, 
    options?.infinite,
    options?.orientation,
    options?.gestureOrientation
  ]);

  const scrollTo = useCallback((target: string | number, options?: any) => {
    lenisRef.current?.scrollTo(target, options);
  }, []);

  return { lenis: lenisRef.current, scrollTo };
};

// ✅ FIXED: Enhanced container hook with better error handling and timing
export const useLenisContainer = (
  container?: HTMLElement | null, 
  options?: LenisOptions
) => {
  const lenisRef = useRef<Lenis | null>(null);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    // ✅ FIXED: Add delay to ensure container is properly mounted
    const initializeWithDelay = async () => {
      // Wait for next tick to ensure DOM is ready
      await new Promise(resolve => setTimeout(resolve, 0));
      
      if (!container) {
        // Don't log warning in development due to React Strict Mode
        if (process.env.NODE_ENV !== 'development') {
          console.warn('useLenisContainer: container is null or undefined');
        }
        return;
      }

      // Ensure container is a valid HTMLElement
      if (!(container instanceof HTMLElement)) {
        console.warn('useLenisContainer: container is not a valid HTMLElement');
        return;
      }

      // Explicitly type the container as HTMLElement
      const htmlContainer: HTMLElement = container;

      // ✅ FIXED: Check for children directly to resolve the TypeScript error.
      if (htmlContainer.children.length === 0) {
        // Only warn if container truly has no content
        console.warn('useLenisContainer: container has no content');
        return;
      }

      // ✅ FIXED: Better content detection
      const content = (htmlContainer.querySelector(':scope > *') || 
                     htmlContainer.firstElementChild || 
                     htmlContainer) as HTMLElement;

      // Cancel any existing animation frame
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }

      try {
        const lenis = new Lenis({
          wrapper: htmlContainer,
          content: content,
          duration: options?.duration || 1.0,
          easing: options?.easing || ((t) => {
            return 1 - Math.pow(1 - t, 1.5);
          }),
          wheelMultiplier: options?.wheelMultiplier || 0.8,
          touchMultiplier: options?.touchMultiplier || 1.2,
          infinite: options?.infinite || false,
          orientation: options?.orientation || 'vertical',
          gestureOrientation: options?.gestureOrientation || 'vertical',
        });

        lenisRef.current = lenis;

        function raf(time: number) {
          if (lenisRef.current) {
            lenis.raf(time);
            rafIdRef.current = requestAnimationFrame(raf);
          }
        }

        rafIdRef.current = requestAnimationFrame(raf);
      } catch (error) {
        console.error('Error initializing Lenis:', error);
      }
    };

    initializeWithDelay();

    return () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (lenisRef.current) {
        lenisRef.current.destroy();
        lenisRef.current = null;
      }
    };
  }, [container, options]);

  const scrollTo = useCallback((target: string | number, scrollOptions?: any) => {
    lenisRef.current?.scrollTo(target, scrollOptions);
  }, []);

  return { lenis: lenisRef.current, scrollTo };
};

// New hook specifically for horizontal scrolling containers
export const useHorizontalLenis = (
  container?: HTMLElement | null,
  options?: Omit<LenisOptions, 'orientation' | 'gestureOrientation'>
) => {
  return useLenisContainer(container, {
    ...options,
    orientation: 'horizontal',
    gestureOrientation: 'horizontal',
    easing: (t) => t,
    duration: options?.duration || 0.6,
    wheelMultiplier: options?.wheelMultiplier || 2.0,
    touchMultiplier: options?.touchMultiplier || 2.5,
  });
};

// Hook for containers that need both horizontal and vertical scroll
export const useBidirectionalLenis = (
  container?: HTMLElement | null,
  options?: Omit<LenisOptions, 'gestureOrientation'>
) => {
  return useLenisContainer(container, {
    ...options,
    gestureOrientation: 'both',
  });
};