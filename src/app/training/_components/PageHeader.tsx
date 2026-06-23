"use client";

import { useState } from 'react';
import { Search, BookOpen } from 'lucide-react';
import SearchModal from './SearchModal';
import { useSearchShortcut } from '../_hooks/useSearchShortcut';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
}

export default function PageHeader({ title, subtitle }: PageHeaderProps) {
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

  const { shortcutDisplay } = useSearchShortcut({
    onOpen: () => setIsSearchModalOpen(true),
  });

  return (
    <>
      <div className="bg-zinc-900/30 border-b border-white/10 px-6 py-3 fixed w-[80vw] backdrop-blur-2xl z-[10]">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <BookOpen className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">{title}</h1>
              {subtitle && (
                <p className="text-sm text-zinc-400 mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center">
            <button
              onClick={() => setIsSearchModalOpen(true)}
              className="hidden md:flex items-center space-x-2 px-3 h-10 bg-zinc-800/50 border border-white/10 rounded-lg hover:bg-zinc-700/50 transition-colors text-white/70 hover:text-white min-w-[16rem]"
            >
              <Search className="w-4 h-4" />
              <span className="flex-1 text-left text-sm">
                Search documentation...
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
        </div>
      </div>

      <SearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
      />
    </>
  );
}
