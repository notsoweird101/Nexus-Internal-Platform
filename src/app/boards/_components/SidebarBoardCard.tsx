'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { MoreVertical, Settings, Archive, Users, Calendar } from 'lucide-react';
import { Board } from '../_types/board.types';
import { useBoards } from '../_hooks/useBoards';
import { useCurrentUserId, useIsAdmin, useIsTeamLead } from '@/app/hooks/usePermissions';

interface SidebarBoardCardProps {
  board: Board;
}

export function SidebarBoardCard({ board }: SidebarBoardCardProps) {
   const { archiveBoard } = useBoards();
  const userId = useCurrentUserId();
  
  // ✅ FIX: Call hooks separately, never inline
  const isAdmin = useIsAdmin();
  const isTeamLead = useIsTeamLead();
  
  const [showMenu, setShowMenu] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  // ✅ COMPUTE after all hooks are called
  const isGlobalAdmin = isAdmin || isTeamLead;

  // Rest of your component remains exactly the same
  const isOwner = board.createdBy === userId;
  const memberCount = board.members?.length || 0;

  const handleArchive = async () => {
    if (!window.confirm(`Are you sure you want to archive "${board.name}"?`)) {
      return;
    }

    try {
      setIsArchiving(true);
      await archiveBoard(board.id);
      setShowMenu(false);
    } catch (error) {
      console.error('Failed to archive board:', error);
      alert('Failed to archive board. Please try again.');
    } finally {
      setIsArchiving(false);
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'Recently';
    let date: Date;
    if (timestamp instanceof Date) {
      date = timestamp;
    } else if (timestamp && typeof timestamp === 'object' && 'toDate' in timestamp) {
      date = timestamp.toDate();
    } else if (typeof timestamp === 'object' && timestamp.seconds) {
      date = new Date(timestamp.seconds * 1000);
    } else {
      date = new Date(timestamp);
    }
    const now = new Date();
    const diffInDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diffInDays === 0) return 'Today';
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays}d ago`;
    if (diffInDays < 30) return `${Math.floor(diffInDays / 7)}w ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // Calculate progress (mock data - replace with actual logic)
  const taskCount = 12; // Replace with actual task count
  const completedTasks = 9; // Replace with actual completed count
  const progressPercentage = taskCount > 0 ? Math.round((completedTasks / taskCount) * 100) : 0;

  return (
    <motion.div 
      className="group relative"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      {/* Main Card - Updated with Query Parameter Route */}
      <Link href={`/boards?boardId=${board.id}`}>
        <motion.div 
          className="relative bg-zinc-800/40 hover:bg-zinc-800/60 border border-zinc-700/40 hover:border-zinc-600/50 rounded-lg p-3 transition-all duration-200 cursor-pointer"
          whileHover={{ 
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
          }}
        >
          {/* Header */}
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1 min-w-0 pr-2">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-medium text-zinc-100 text-sm truncate">
                  {board.name}
                </h4>
              </div>
              {board.description && (
                <p className="text-xs text-zinc-400 line-clamp-1 leading-relaxed">
                  {board.description}
                </p>
              )}
            </div>
            <span className="text-xs text-zinc-500 font-medium whitespace-nowrap">
              {progressPercentage}%
            </span>
          </div>
          {/* Progress Bar */}
          <div className="mb-3">
            <div className="w-full bg-zinc-700/50 rounded-full h-1.5">
              <motion.div
                className="h-1.5 rounded-full bg-gradient-to-r from-zinc-400 to-zinc-300"
                initial={{ width: 0 }}
                animate={{ width: `${progressPercentage}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            </div>
          </div>
          {/* Footer */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-3">
              {/* Members Count */}
              <div className="flex items-center gap-1 text-zinc-400">
                <Users className="w-3 h-3" />
                <span>{memberCount}</span>
              </div>
              {/* Owner Badge */}
              {isOwner && (
                <div className="bg-zinc-600/30 border border-zinc-500/30 rounded-full px-1.5 py-0.5">
                  <span className="text-zinc-300 text-xs font-medium">Owner</span>
                </div>
              )}
            </div>
            {/* Last Updated */}
            <div className="flex items-center gap-1 text-zinc-500">
              <Calendar className="w-3 h-3" />
              <span>{formatDate(board.updatedAt)}</span>
            </div>
          </div>
        </motion.div>
      </Link>
      {/* Actions Menu - Updated Settings Link */}
      {(isOwner || isGlobalAdmin) && (
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-20">
          <div className="relative">
            <motion.button
              onClick={e => {
                e.preventDefault();
                setShowMenu(!showMenu);
              }}
              className="bg-zinc-700/80 hover:bg-zinc-600/80 border border-zinc-600/50 text-zinc-300 hover:text-zinc-100 p-1 rounded-md backdrop-blur-sm transition-colors duration-200"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
            >
              <MoreVertical className="w-3 h-3" />
            </motion.button>
            {/* Dropdown Menu */}
            <AnimatePresence>
              {showMenu && (
                <motion.div 
                  className="absolute right-0 top-full mt-1 w-40 bg-zinc-800/95 backdrop-blur-sm border border-zinc-700/50 rounded-lg shadow-xl z-50"
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="py-1">
                    {/* Updated Settings Link with Query Parameter */}
                    <Link 
                      href={`/boards?boardId=${board.id}&tab=settings`}
                      className="flex items-center gap-2 px-3 py-1.5 text-xs text-zinc-300 hover:text-zinc-100 hover:bg-zinc-700/60 transition-colors duration-150"
                    >
                      <Settings className="w-3 h-3" />
                      Settings
                    </Link>
                    <motion.button
                      onClick={handleArchive}
                      disabled={isArchiving}
                      className="w-full flex items-center gap-2 text-left px-3 py-1.5 text-xs text-red-400 hover:text-red-300 hover:bg-zinc-700/60 transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
                      whileHover={{ x: 2 }}
                    >
                      <Archive className="w-3 h-3" />
                      {isArchiving ? 'Archiving...' : 'Archive'}
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
      {/* Click Outside to Close Menu */}
      {showMenu && (
        <div 
          className="fixed inset-0 z-10" 
          onClick={() => setShowMenu(false)}
        />
      )}
    </motion.div>
  );
}
