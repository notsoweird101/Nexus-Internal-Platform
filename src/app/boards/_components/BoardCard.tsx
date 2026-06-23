'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { MoreVertical, Settings, Archive, Users, Calendar, ChevronRight } from 'lucide-react';
import { Board } from '../_types/board.types';
import { useBoards } from '../_hooks/useBoards';

import { useAuth } from '@/app/context/AuthContext'; // ✅ ADDED: For user data access
import { useCurrentUserId, useIsAdmin } from '@/app/hooks/usePermissions';

interface BoardCardProps {
  board: Board;
}

export function BoardCard({ board }: BoardCardProps) {
  const { archiveBoard } = useBoards();
  // ✅ UPDATED: Use RBAC hooks instead of useUserRole
  const userId = useCurrentUserId();
  const isGlobalAdmin = useIsAdmin();
  const { userData } = useAuth(); // Additional user context if needed
  
  const [showMenu, setShowMenu] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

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
    if (!timestamp?.seconds) return 'Recently';
    
    const date = new Date(timestamp.seconds * 1000);
    const now = new Date();
    const diffInDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffInDays === 0) return 'Today';
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays} days ago`;
    if (diffInDays < 30) return `${Math.floor(diffInDays / 7)} weeks ago`;
    
    return date.toLocaleDateString();
  };

  return (
    <motion.div 
      className="group relative"
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      style={{
        // FIXED: Force visibility
        opacity: 1,
        visibility: 'visible',
        display: 'block',
        position: 'relative'
      }}
    >
      {/* Main Card */}
      <Link href={`/boards/${board.id}`}>
        <motion.div 
          className="relative bg-gradient-to-br from-zinc-800/90 to-zinc-900/90 backdrop-blur-sm border border-zinc-700/50 rounded-2xl p-6 hover:border-zinc-600/60 transition-all duration-300 cursor-pointer min-h-[220px] flex flex-col overflow-hidden"
          whileHover={{ 
            boxShadow: "0 20px 40px rgba(0, 0, 0, 0.4)",
            transition: { duration: 0.3 }
          }}
          style={{
            // FIXED: Force solid background and visibility
            backgroundColor: '#27272a', // zinc-800 solid fallback
            borderColor: '#3f3f46', // zinc-700 solid fallback
            borderWidth: '1px',
            borderStyle: 'solid',
            borderRadius: '1rem',
            padding: '1.5rem',
            minHeight: '220px',
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            cursor: 'pointer',
            opacity: 1,
            visibility: 'visible'
          }}
        >
          {/* Header */}
          <div 
            className="relative flex items-start justify-between mb-4"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              marginBottom: '1rem',
              position: 'relative'
            }}
          >
            <div 
              className="flex-1 min-w-0"
              style={{ flex: '1 1 0%', minWidth: '0' }}
            >
              <motion.h3 
                className="text-zinc-100 font-semibold text-lg truncate mb-2 group-hover:text-white transition-colors"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                style={{
                  // FIXED: Force white text
                  color: '#f4f4f5',
                  fontSize: '1.125rem',
                  fontWeight: '600',
                  marginBottom: '0.5rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {board.name}
              </motion.h3>
              <motion.p 
                className="text-zinc-400 text-sm leading-relaxed line-clamp-2 group-hover:text-zinc-300 transition-colors"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
                style={{
                  // FIXED: Force gray text
                  color: '#a1a1aa',
                  fontSize: '0.875rem',
                  lineHeight: '1.6',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden'
                }}
              >
                {board.description || 'No description'}
              </motion.p>
            </div>
            
          </div>

          {/* Content Area */}
          <div 
            className="flex-1 relative"
            style={{ flex: '1 1 0%', position: 'relative' }}
          >
            {/* Progress Indicator */}
            <div 
              className="mb-4"
              style={{ marginBottom: '1rem' }}
            >
              <div 
                className="flex items-center justify-between text-xs text-zinc-500 mb-2"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.75rem',
                  color: '#71717a',
                  marginBottom: '0.5rem'
                }}
              >
                <span>Progress</span>
                <span>75%</span>
              </div>
              <div 
                className="w-full bg-zinc-700/50 rounded-full h-2"
                style={{
                  width: '100%',
                  backgroundColor: 'rgba(63, 63, 70, 0.5)',
                  borderRadius: '9999px',
                  height: '0.5rem'
                }}
              >
                <motion.div 
                  className="bg-gradient-to-r from-zinc-400 to-zinc-300 h-2 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: '75%' }}
                  transition={{ delay: 0.5, duration: 0.8 }}
                  style={{
                    backgroundColor: '#a1a1aa',
                    height: '0.5rem',
                    borderRadius: '9999px'
                  }}
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div 
            className="relative mt-auto pt-4 border-t border-zinc-700/40"
            style={{
              position: 'relative',
              marginTop: 'auto',
              paddingTop: '1rem',
              borderTopColor: 'rgba(63, 63, 70, 0.4)',
              borderTopWidth: '1px',
              borderTopStyle: 'solid'
            }}
          >
            <div 
              className="flex items-center justify-between text-sm"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.875rem'
              }}
            >
              <div 
                className="flex items-center gap-3"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem'
                }}
              >
                {/* Members Count */}
                <motion.div 
                  className="flex items-center gap-1 text-zinc-400 group-hover:text-zinc-300 transition-colors"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    color: '#a1a1aa'
                  }}
                >
                  <Users 
                    className="w-4 h-4" 
                    style={{ width: '1rem', height: '1rem' }}
                  />
                  <span>{memberCount}</span>
                </motion.div>

                {/* Owner Badge */}
                {isOwner && (
                  <motion.div 
                    className="bg-zinc-600/30 border border-zinc-500/30 rounded-full px-2 py-0.5"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.5, type: "spring", stiffness: 200 }}
                    style={{
                      backgroundColor: 'rgba(82, 82, 91, 0.3)',
                      borderColor: 'rgba(113, 113, 122, 0.3)',
                      borderWidth: '1px',
                      borderStyle: 'solid',
                      borderRadius: '9999px',
                      padding: '0.125rem 0.5rem'
                    }}
                  >
                    <span 
                      className="text-zinc-300 text-xs font-medium"
                      style={{
                        color: '#d4d4d8',
                        fontSize: '0.75rem',
                        fontWeight: '500'
                      }}
                    >
                      Owner
                    </span>
                  </motion.div>
                )}
              </div>

              {/* Last Updated */}
              <motion.div 
                className="flex items-center gap-1 text-zinc-500 text-xs group-hover:text-zinc-400 transition-colors"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6 }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  color: '#71717a',
                  fontSize: '0.75rem'
                }}
              >
                <Calendar 
                  className="w-3 h-3" 
                  style={{ width: '0.75rem', height: '0.75rem' }}
                />
                {formatDate(board.updatedAt)}
              </motion.div>
            </div>
          </div>

          {/* Hover Arrow */}
          <motion.div 
            className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            initial={{ x: -10 }}
            whileHover={{ x: 0 }}
            style={{
              position: 'absolute',
              top: '1rem',
              right: '1rem',
              opacity: 0
            }}
          >
            <ChevronRight 
              className="w-5 h-5 text-zinc-400" 
              style={{ width: '1.25rem', height: '1.25rem', color: '#a1a1aa' }}
            />
          </motion.div>
        </motion.div>
      </Link>

      {/* ✅ UPDATED: RBAC-based permissions check for Actions Menu */}
      {(isOwner || isGlobalAdmin) && (
        <div 
          className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-20"
          style={{
            position: 'absolute',
            top: '1rem',
            right: '1rem',
            opacity: 0,
            zIndex: 20
          }}
        >
          <div className="relative">
            <motion.button
              onClick={(e) => {
                e.preventDefault();
                setShowMenu(!showMenu);
              }}
              className="bg-zinc-700/80 hover:bg-zinc-600/80 border border-zinc-600/50 text-zinc-300 hover:text-zinc-100 p-2 rounded-lg backdrop-blur-sm transition-colors duration-200"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              style={{
                backgroundColor: 'rgba(63, 63, 70, 0.8)',
                borderColor: 'rgba(82, 82, 91, 0.5)',
                borderWidth: '1px',
                borderStyle: 'solid',
                color: '#d4d4d8',
                padding: '0.5rem',
                borderRadius: '0.5rem'
              }}
            >
              <MoreVertical 
                className="w-4 h-4" 
                style={{ width: '1rem', height: '1rem' }}
              />
            </motion.button>

            {/* Dropdown Menu */}
            <AnimatePresence>
              {showMenu && (
                <motion.div 
                  className="absolute right-0 top-full mt-2 w-48 bg-zinc-800/95 backdrop-blur-sm border border-zinc-700/50 rounded-lg shadow-xl z-50"
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  transition={{ duration: 0.2 }}
                  style={{
                    position: 'absolute',
                    right: '0',
                    top: '100%',
                    marginTop: '0.5rem',
                    width: '12rem',
                    backgroundColor: 'rgba(39, 39, 42, 0.95)',
                    borderColor: 'rgba(63, 63, 70, 0.5)',
                    borderWidth: '1px',
                    borderStyle: 'solid',
                    borderRadius: '0.5rem',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                    zIndex: 50
                  }}
                >
                  <div 
                    className="py-2"
                    style={{ padding: '0.5rem 0' }}
                  >
                    <Link 
                      href={`/boards/${board.id}/settings`}
                      className="flex items-center gap-2 px-4 py-2 text-zinc-300 hover:text-zinc-100 hover:bg-zinc-700/60 transition-colors duration-150"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.5rem 1rem',
                        color: '#d4d4d8',
                        textDecoration: 'none'
                      }}
                    >
                      <Settings 
                        className="w-4 h-4" 
                        style={{ width: '1rem', height: '1rem' }}
                      />
                      Board Settings
                    </Link>
                    
                    <motion.button
                      onClick={handleArchive}
                      disabled={isArchiving}
                      className="w-full flex items-center gap-2 text-left px-4 py-2 text-red-400 hover:text-red-300 hover:bg-zinc-700/60 transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
                      whileHover={{ x: 2 }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        textAlign: 'left',
                        padding: '0.5rem 1rem',
                        color: '#f87171',
                        backgroundColor: 'transparent',
                        border: 'none',
                        cursor: isArchiving ? 'not-allowed' : 'pointer',
                        opacity: isArchiving ? 0.5 : 1
                      }}
                    >
                      <Archive 
                        className="w-4 h-4" 
                        style={{ width: '1rem', height: '1rem' }}
                      />
                      {isArchiving ? 'Archiving...' : 'Archive Board'}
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
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 10
          }}
        />
      )}
    </motion.div>
  );
}
