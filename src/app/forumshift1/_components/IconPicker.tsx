import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IconRenderer } from './IconRenderer';
import useIconSelection from "../_hooks/useIconSelection";
import { IconConfig, AvailableIconName } from '../_types/forums';
import Portal from "./Portal";

export function IconPicker(
  { selectedIcon, onIconChange, className = '' }:
  { selectedIcon?: IconConfig; onIconChange: (i: IconConfig) => void; className?: string }
) {
  const {
    filteredIcons, categories, popularColors,
    searchTerm, setSearchTerm, selectedCategory, setSelectedCategory,
    selectIcon,
  } = useIconSelection();

  const current = selectedIcon ?? { iconName: 'FiMessageSquare', color: '#71717A', size: 24 };
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0, width: 240 });

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        triggerRef.current && !triggerRef.current.contains(event.target as Node) &&
        menuRef.current && !menuRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 0);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  useEffect(() => {
    if (open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setMenuPosition({
        top: rect.bottom + 4, // No window.scrollY needed for fixed positioning
        left: rect.left,
        width: rect.width || 200,
      });
    }
  }, [open]);

  // Update position on scroll and resize
  useEffect(() => {
    if (!open || !triggerRef.current) return;

    const updatePosition = () => {
      if (triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect();
        setMenuPosition({
          top: rect.bottom + 4,
          left: rect.left,
          width: rect.width || 200,
        });
      }
    };

    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);

    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open]);

  const pickIcon = (n: AvailableIconName) => {
    selectIcon(n, current.color, current.size);
    onIconChange({ ...current, iconName: n });
    setOpen(false);
  };

  return (
    <div className={`relative ${className}`}>
      {/* Trigger - Icon, name, and chevron */}
      <button
        ref={triggerRef}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
        className="flex items-center gap-2 px-3 py-2 bg-zinc-800/40 border border-zinc-700/50 rounded-lg text-zinc-100 h-[42px] w-full hover:bg-zinc-800/60 transition-colors"
        type="button"
      >
        <div className="flex-shrink-0">
          <IconRenderer config={current} />
        </div>
        <span className="text-xs truncate flex-1 text-left text-zinc-300">{current.iconName}</span>
        <motion.svg 
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/>
        </motion.svg>
      </button>

      {/* Portal menu with framer-motion */}
      <AnimatePresence>
        {open && (
          <Portal>
            <motion.div
              ref={menuRef}
              data-portal="icon-picker"
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              style={{
                position: "fixed", // Changed from absolute to fixed
                top: menuPosition.top,
                left: menuPosition.left,
                width: menuPosition.width,
                zIndex: 9999,
              }}
              className="bg-zinc-900/95 backdrop-blur-md border border-zinc-700/60 rounded-lg shadow-2xl p-2 space-y-2 max-h-[180px] overflow-hidden flex flex-col"
            >
              {/* Compact search */}
              <motion.input
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05, duration: 0.15 }}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Search icons..."
                className="w-full px-2.5 py-1.5 bg-zinc-800 border border-zinc-600 rounded text-xs text-zinc-200 placeholder-zinc-500 flex-shrink-0 focus:outline-none focus:border-zinc-500 transition-colors"
                onClick={(e) => e.stopPropagation()}
              />
              
              {/* Icon grid with scroll and staggered animation */}
              <div className="grid grid-cols-4 gap-1 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
                {filteredIcons.map((i, index) => (
                  <motion.button
                    key={i.iconName}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ 
                      delay: index * 0.01, 
                      duration: 0.15,
                      ease: "easeOut"
                    }}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    title={i.displayName}
                    onClick={(e) => {
                      e.stopPropagation();
                      pickIcon(i.iconName);
                    }}
                    className={`p-1.5 rounded hover:bg-zinc-700/80 transition-colors flex items-center justify-center ${
                      current.iconName === i.iconName ? 'bg-zinc-700 ring-1 ring-zinc-500' : ''
                    }`}
                    type="button"
                  >
                    <IconRenderer config={{ iconName: i.iconName, size: 18, color: current.color }} />
                  </motion.button>
                ))}
              </div>
            </motion.div>
          </Portal>
        )}
      </AnimatePresence>
    </div>
  );
}
