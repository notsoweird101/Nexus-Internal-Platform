// src/_hooks/useSearchShortcut.ts
import { useEffect } from 'react';

interface UseSearchShortcutOptions {
  onOpen: () => void;
  disabled?: boolean;
}

export const useSearchShortcut = ({ 
  onOpen, 
  disabled = false 
}: UseSearchShortcutOptions) => {
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Cmd+K (Mac) or Ctrl+K (Windows/Linux)
      const isModifierPressed = e.metaKey || e.ctrlKey;
      const isTargetKey = e.key.toLowerCase() === 'k';
      
      if (isModifierPressed && isTargetKey) {
        e.preventDefault();
        e.stopPropagation();
        onOpen();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onOpen, disabled]);

  // Return the current shortcut for display purposes
  const getShortcutDisplay = () => {
    const isMac = typeof navigator !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    return isMac ? '⌘K' : 'Ctrl+K';
  };

  return { shortcutDisplay: getShortcutDisplay() };
};