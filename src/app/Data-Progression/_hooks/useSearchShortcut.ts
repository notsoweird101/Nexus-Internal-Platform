// _hooks/useSearchShortcut.ts
"use client";

import { useEffect, useMemo } from 'react';

interface UseSearchShortcutProps {
  onOpen: () => void;
  disabled?: boolean;
}

export function useSearchShortcut({ onOpen, disabled = false }: UseSearchShortcutProps) {
  // Determine the shortcut display based on platform
  const shortcutDisplay = useMemo(() => {
    if (typeof window === 'undefined') return '⌘K';

    const isMac = /Mac|iPod|iPhone|iPad/.test(navigator.platform);
    return isMac ? '⌘K' : 'Ctrl+K';
  }, []);

  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Check for Cmd+K (Mac) or Ctrl+K (Windows/Linux)
      const isShortcut = (event.metaKey || event.ctrlKey) && event.key === 'k';

      if (isShortcut) {
        event.preventDefault();
        onOpen();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onOpen, disabled]);

  return {
    shortcutDisplay,
  };
}