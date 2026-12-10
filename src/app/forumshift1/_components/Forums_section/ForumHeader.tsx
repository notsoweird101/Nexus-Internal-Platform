import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { Home, ChevronRight, Plus } from 'lucide-react';
import { FiSearch } from 'react-icons/fi';
import { MdMoreVert, MdPending, MdSettings } from 'react-icons/md';
import { useSearchShortcut } from '../../../Evals/_hooks/useSearchShortcut';
import { useForumPermissions, useUserMeta } from '../../../hooks/usePermissions';
import type { Forum } from '../../_types/forums';

interface ForumHeaderProps {
  forum: Forum | null;
  categoryId: string;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onCreatePost: () => void;
  onShowPendingReview?: () => void;
  onShowForumSettings?: () => void;
  isLoading?: boolean;
}

// Custom CTA Button component
function CTAButton({
  onClick,
  className = "",
  disabled = false,
}: {
  onClick?: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`
        bg-zinc-800
        hover:bg-zinc-700
        border border-white/10
        rounded-lg
        h-10 w-10
        flex items-center justify-center
        transition
        shadow
        text-white
        ${className}
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
      `}
    >
      <span><Plus className="h-5 w-5" /></span>
    </button>
  );
}

export function ForumHeader({
  forum,
  categoryId,
  searchQuery,
  setSearchQuery,
  onCreatePost,
  onShowPendingReview,
  onShowForumSettings,
  isLoading = false
}: ForumHeaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  // Use RBAC permissions
  const { canModerate, canCreatePrivatePosts } = useForumPermissions();
  const { isAdmin, isTeamLead, isGeneralAgent } = useUserMeta();

  const { shortcutDisplay } = useSearchShortcut({
    onOpen: () => inputRef.current?.focus(),
  });

  // Permission checks using RBAC
  const canAccessSettings = isAdmin || isGeneralAgent;
  const canSeePendingReview = canModerate || isAdmin || isTeamLead || isGeneralAgent;

  // Build menu items based on permissions
  const menuItems = [
    ...(canSeePendingReview ? [{
      label: 'Pending Review',
      icon: <MdPending size={16} />,
      onClick: onShowPendingReview || (() => {}),
      description: 'View posts awaiting moderation'
    }] : []),
    ...(canAccessSettings ? [{
      label: 'Forum Settings',
      icon: <MdSettings size={16} />,
      onClick: onShowForumSettings || (() => {
        console.log('Open forum settings');
      }),
      description: 'Configure forum settings'
    }] : [])
  ];

  return (
    <>
      {/* Fixed Header */}
      <div className="fixed w-[80vw] border-b border-white/10 backdrop-blur-2xl z-10 px-6 py-3">
        {/* Breadcrumbs */}
        <div className="pb-2 border-b border-white/10 mb-2">
          <nav className="flex items-center space-x-2 text-xs">
            <Link
              href="/forumshift1"
              className="flex items-center text-zinc-400 hover:text-white transition-colors"
            >
              <Home className="w-4 h-4" />
            </Link>

            <ChevronRight className="w-3 h-3 text-zinc-500" />

            <Link
              href="/forumshift1"
              className="text-zinc-400 hover:text-white transition-colors"
            >
              Forums
            </Link>

            <ChevronRight className="w-3 h-3 text-zinc-500" />

            <span className="text-white font-medium truncate max-w-44">
              {forum?.title || 'Loading...'}
              <span className="text-zinc-400 font-normal"> [{categoryId}]</span>
            </span>
          </nav>
        </div>

        {/* Title & Controls */}
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-3xl font-bold text-white"
              >
                {forum?.title || 'Loading Forum...'}
              </motion.h1>
              {isLoading && (
                <div className="w-6 h-6 border-2 border-zinc-600 border-t-white rounded-full animate-spin" />
              )}
            </div>
            {forum?.description && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="text-sm text-zinc-400 mt-1 max-w-2xl"
              >
                {forum.description}
              </motion.p>
            )}
          </div>

          <div className="flex items-center space-x-4">
            {/* Desktop Search */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="hidden md:flex items-center space-x-2 px-3 h-10 bg-zinc-800/50 border border-white/10 rounded-lg hover:bg-zinc-700/50 transition-colors text-white/70 hover:text-white min-w-[16rem]"
            >
              <FiSearch className="w-4 h-4" />
              <input
                ref={inputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent text-sm outline-none"
                placeholder="Search posts..."
              />
              <kbd className="px-2 py-1 text-xs bg-zinc-700 border border-white/20 rounded text-white/60">
                {shortcutDisplay}
              </kbd>
            </motion.div>

            {/* Mobile Search */}
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              onClick={() => inputRef.current?.focus()}
              className="md:hidden p-2 bg-zinc-800/50 border border-white/10 rounded-lg hover:bg-zinc-700/50 transition-colors text-white/70 hover:text-white"
            >
              <FiSearch className="w-5 h-5" />
            </motion.button>

            {/* Create Post Button - Using Custom CTAButton */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.4 }}
            >
              <CTAButton
                onClick={onCreatePost}
                disabled={false}
              />
            </motion.div>

            {/* Three Dots Menu - Only show if user has any menu items */}
            {menuItems.length > 0 && (
              <div className="relative">
                <motion.button
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5 }}
                  onClick={() => setShowMenu(!showMenu)}
                  className="p-2 bg-zinc-800/50 border border-white/10 rounded-lg hover:bg-zinc-700/50 transition-colors text-white/70 hover:text-white"
                >
                  <MdMoreVert className="w-5 h-5" />
                </motion.button>

                {/* Dropdown Menu */}
                <AnimatePresence>
                  {showMenu && (
                    <>
                      {/* Backdrop */}
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setShowMenu(false)}
                      />
                      
                      {/* Menu */}
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className="absolute right-0 top-full mt-2 w-56 bg-zinc-900/95 backdrop-blur-md border border-zinc-700/60 rounded-lg shadow-2xl py-2 z-20"
                      >
                        {menuItems.map((item, index) => (
                          <motion.button
                            key={item.label}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.05 }}
                            onClick={() => {
                              item.onClick();
                              setShowMenu(false);
                            }}
                            className="w-full text-left px-4 py-3 text-zinc-200 hover:bg-zinc-800/70 transition-colors flex items-center gap-3 group"
                          >
                            <span className="text-zinc-400 group-hover:text-zinc-300">
                              {item.icon}
                            </span>
                            <div>
                              <div className="text-sm font-medium group-hover:text-zinc-100">
                                {item.label}
                              </div>
                              <div className="text-xs text-zinc-500 group-hover:text-zinc-400">
                                {item.description}
                              </div>
                            </div>
                          </motion.button>
                        ))}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
