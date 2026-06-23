// src/_components/SearchModal.tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import GlobalSearch from './GlobalSearch';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onResultClick?: (result: any) => void;
}

export default function SearchModal({ isOpen, onClose, onResultClick }: SearchModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(false);

  // Handle responsive behavior
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Handle escape key and click outside
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  // Auto-focus search input when modal opens
  useEffect(() => {
    if (isOpen) {
      const searchInput = modalRef.current?.querySelector('input[type="text"]') as HTMLInputElement;
      if (searchInput) {
        setTimeout(() => searchInput.focus(), 150);
      }
    }
  }, [isOpen]);

  const handleResultClick = (result: any) => {
    if (onResultClick) {
      onResultClick(result);
    } else {
      window.location.href = result.url;
    }
    onClose();
  };

  // Get responsive styles
  const getModalStyles = () => {
    if (isMobile) {
      return {
        container: "fixed inset-0 z-50 flex items-end justify-center",
        modal: "relative w-full h-[65vh] bg-zinc-800/95 backdrop-blur-xl rounded-t-2xl shadow-2xl overflow-hidden border-t border-zinc-600/30",
        content: "p-4 pb-safe",
        header: "flex items-center justify-between p-4 pb-3 border-b border-zinc-600/30"
      };
    } else {
      return {
        container: "fixed inset-0 z-50 flex items-start justify-center pt-8 md:pt-16 px-4",
        modal: "relative w-full max-w-2xl lg:max-w-3xl bg-zinc-800/60 backdrop-blur-xl rounded-xl shadow-2xl overflow-hidden border border-zinc-600/30",
        content: "p-4 md:p-6",
        header: "flex items-center justify-between p-4 md:p-6 pb-4 border-b border-zinc-600/30"
      };
    }
  };
  const rotatingPlaceholders = [
    "Search Evaluations...",
    "Search Categories...",
    "Search Features...",
    "Search Tools..."
  ];
  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIndex((prevIndex) => (prevIndex + 1) % rotatingPlaceholders.length);
    }, 4000); // 5 seconds

    return () => clearInterval(interval); // cleanup on unmount
  }, []);

  const styles = getModalStyles();

  // Mobile-specific animations
  const mobileAnimations = {
    initial: { opacity: 0, y: "100%" },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: "100%" },
    transition: { 
      duration: 0.3, 
      ease: [0.32, 0.72, 0, 1] // iOS-like easing
    }
  };

  // Desktop animations
  const desktopAnimations = {
    initial: { opacity: 0, scale: 0.95, y: -20 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 0.95, y: -20 },
    transition: { 
      duration: 0.2, 
      ease: "easeOut",
      type: "spring",
      stiffness: 300,
      damping: 30
    }
  };

  const modalAnimations = isMobile ? mobileAnimations : desktopAnimations;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          className={styles.container}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {/* Backdrop */}
          <motion.div 
            className="fixed inset-0 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          
          {/* Modal */}
          <motion.div 
            ref={modalRef}
            className={styles.modal}
            {...modalAnimations}
          >
            {/* Header */}
            <motion.div 
              className={styles.header}
              initial={{ opacity: 0, y: isMobile ? 10 : -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.2 }}
            >
              <h2 className="text-lg md:text-xl font-semibold text-white">
                Search Evaluations
              </h2>
              <motion.button
                onClick={onClose}
                className="text-zinc-400 hover:text-white transition-colors p-1.5 md:p-1 rounded-md hover:bg-zinc-700/50 touch-manipulation"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                transition={{ duration: 0.1 }}
                style={{ WebkitTapHighlightColor: 'transparent' }}
              >
                <X className="w-5 h-5 md:w-5 md:h-5" />
              </motion.button>
            </motion.div>

            {/* Search Content */}
            <motion.div 
              className={styles.content}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.2 }}
            >
              <GlobalSearch
                placeholder={rotatingPlaceholders[placeholderIndex]}
                onResultClick={handleResultClick}
                className="w-full"
              />
            </motion.div>

            {/* Footer with shortcuts - Hidden on mobile for cleaner UI */}
            {!isMobile && (
              <motion.div 
                className="px-4 md:px-6 py-3 bg-zinc-900/50 border-t border-zinc-600/30"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.2 }}
              >
                <div className="flex items-center justify-between text-sm text-zinc-400">
                  <div className="flex items-center space-x-4">
                    <motion.span 
                      className="flex items-center space-x-1"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.25, duration: 0.2 }}
                    >
                      <kbd className="px-2 py-1 text-xs bg-zinc-700/80 border border-zinc-600/50 rounded text-zinc-300 shadow-sm">↑</kbd>
                      <kbd className="px-2 py-1 text-xs bg-zinc-700/80 border border-zinc-600/50 rounded text-zinc-300 shadow-sm">↓</kbd>
                      <span className="hidden sm:inline">to navigate</span>
                      <span className="sm:hidden">navigate</span>
                    </motion.span>
                    <motion.span 
                      className="flex items-center space-x-1"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3, duration: 0.2 }}
                    >
                      <kbd className="px-2 py-1 text-xs bg-zinc-700/80 border border-zinc-600/50 rounded text-zinc-300 shadow-sm">Enter</kbd>
                      <span className="hidden sm:inline">to select</span>
                      <span className="sm:hidden">select</span>
                    </motion.span>
                  </div>
                  <motion.span 
                    className="flex items-center space-x-1"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.25, duration: 0.2 }}
                  >
                    <kbd className="px-2 py-1 text-xs bg-zinc-700/80 border border-zinc-600/50 rounded text-zinc-300 shadow-sm">Esc</kbd>
                    <span className="hidden sm:inline">to close</span>
                    <span className="sm:hidden">close</span>
                  </motion.span>
                </div>
              </motion.div>
            )}

            {/* Mobile Pull Indicator */}
            {isMobile && (
              <motion.div 
                className="absolute top-2 left-1/2 transform -translate-x-1/2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2, duration: 0.2 }}
              >
                <div className="w-10 h-1 bg-zinc-600 rounded-full" />
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}