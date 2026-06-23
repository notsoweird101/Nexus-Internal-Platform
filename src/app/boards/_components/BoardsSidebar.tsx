'use client';

import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Plus, Folder, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useBoards } from '../_hooks/useBoards';
import { useIsAdmin, useIsTeamLead } from '@/app/hooks/usePermissions'; // ✅ UPDATED: Use RBAC hook
import { CreateBoard } from './CreateBoard';
import { SidebarBoardCard } from './SidebarBoardCard';
import { SidebarTasksSection } from './SidebarTasksSection';
import { useLenisContainer } from "@/app/hooks/useLenis";

export function BoardsSidebar() {
  const { boards, loading, isCreateModalOpen, setCreateModalOpen } = useBoards();
  const isAdmin = useIsAdmin();
  const isTeamLead = useIsTeamLead();
  const isGlobalAdmin = isAdmin || isTeamLead; // ✅ UPDATED: Use RBAC hook instead of useUserRole
  const [searchQuery, setSearchQuery] = useState('');
  const boardScrollRef = useRef<HTMLDivElement>(null);
  useLenisContainer(boardScrollRef.current);

  // Filter boards based on search
  const filteredBoards = React.useMemo(() => {
    if (!searchQuery.trim()) return boards;
    return boards.filter(board => 
      board.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      board.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [boards, searchQuery]);

  return (
    <motion.div
      className={'bg-zinc-900/50 border-r border-zinc-800 flex flex-col transition-all duration-300 w-[20vw]'}
      animate={{ width:'20vw' }}
      style={{
        minWidth: '320px',
        maxWidth: '20vw'
      }}
    >
      {/* Header - Fixed Height */}
      <div className="p-4 border-b border-zinc-800 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Folder className="w-5 h-5 text-zinc-400" />
            <h2 className="font-semibold text-zinc-100">Boards</h2>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mt-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input
              type="text"
              placeholder="Search boards..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-500/50 text-sm"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 text-zinc-400 hover:text-zinc-300"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Content Area - Dynamic Split */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Priority Tasks Section - Dynamic height up to 50% */}
        <div 
          className="flex flex-col border-b border-zinc-800"
          style={{ 
            maxHeight: '50%',
            minHeight: 'auto'
          }}
        >
          <div className="p-4 pb-2 flex-shrink-0">
            <h3 className="text-sm font-medium text-zinc-300">Priority Tasks</h3>
          </div>
          <div 
            className="flex-1 px-4 pb-4 overflow-y-auto"
          >
            <SidebarTasksSection />
          </div>
        </div>

        {/* Boards Section - Takes remaining space */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-4 pb-2 flex-shrink-0">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-zinc-300">All Boards</h3>
              {/* ✅ UPDATED: RBAC-based permission check */}
              {isGlobalAdmin && (
                <button
                  onClick={() => setCreateModalOpen?.(true)}
                  className="p-1 hover:bg-zinc-800 rounded-md transition-colors"
                  title="Create new board"
                >
                  <Plus className="w-4 h-4 text-zinc-400" />
                </button>
              )}
            </div>
          </div>

          <div 
            className="flex-1 px-4 pb-4 overflow-y-auto"
            ref={boardScrollRef}
          >
            <div className="space-y-2">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-16 bg-zinc-800/30 rounded-lg animate-pulse" />
                ))
              ) : filteredBoards.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-zinc-600 text-2xl mb-2">
                    {searchQuery ? '🔍' : '📋'}
                  </div>
                  <p className="text-zinc-500 text-xs">
                    {searchQuery ? 'No boards found' : 'No boards yet'}
                  </p>
                  {/* ✅ ADDED: Permission-aware create board hint */}
                  {!searchQuery && isGlobalAdmin && (
                    <p className="text-zinc-600 text-xs mt-2">
                      Click the + button to create your first board
                    </p>
                  )}
                </div>
              ) : (
                filteredBoards.map((board) => (
                  <SidebarBoardCard key={board.id} board={board} />
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ✅ UPDATED: Permission-aware Create Board Modal */}
      <AnimatePresence>
        {isCreateModalOpen && isGlobalAdmin && (
          <CreateBoard
            isOpen={isCreateModalOpen}
            onClose={() => setCreateModalOpen?.(false)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
