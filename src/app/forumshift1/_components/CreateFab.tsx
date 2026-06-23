"use client";

import { useState } from 'react';
import { IoAdd, IoCreateOutline, IoChatbubbleOutline, IoFolderOutline } from 'react-icons/io5';
import { motion, AnimatePresence } from 'framer-motion';
import { useUIStore } from '../_stores/uiStore';
import { useForumPermissions, useUserMeta } from '../../hooks/usePermissions';

export default function CreateFab() {
  const { 
    setPostModalOpen, 
    setForumModalOpen, 
    setCategoryModalOpen 
  } = useUIStore();
  const { canCreate: canCreateForum, canCreateCategories } = useForumPermissions();
  const { userType } = useUserMeta();
  const [isOpen, setIsOpen] = useState(false);

  // Don't render if no user type available
  if (!userType) {
    return null;
  }

  const menuItems = [
        {
      label: "Create Category",
      onClick: () => setCategoryModalOpen(true),
      hasPermission: canCreateCategories,
      icon: IoFolderOutline,
      description: "Add a new category"
    },
        {
      label: "Create Forum",
      onClick: () => setForumModalOpen(true),
      hasPermission: canCreateForum,
      icon: IoChatbubbleOutline,
      description: "Add a new forum"
    },
    {
      label: "Create Post",
      onClick: () => setPostModalOpen(true),
      hasPermission: true, // Everyone can create posts
      icon: IoCreateOutline,
      description: "Write a new post"
    }

  ];

  // Filter items based on RBAC permissions
  const filteredItems = menuItems.filter(item => item.hasPermission);

  const handleItemClick = (onClick: () => void) => {
    // Immediately close the menu
    setIsOpen(false);
    // Small delay before triggering the action to ensure smooth close animation
    setTimeout(() => {
      onClick();
    }, 100);
  };

  const handleBackdropClick = () => {
    setIsOpen(false);
  };

  const handleToggleMenu = () => {
    setIsOpen(prev => !prev);
  };

  return (
    <>
      {/* Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleBackdropClick}
            className="fixed inset-0 bg-transparent z-40"
          />
        )}
      </AnimatePresence>

      {/* FAB Container */}
      <div className="fixed bottom-6 right-6 z-50">
        {/* Floating menu */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute bottom-12 right-0"
            >
              <div className="bg-zinc-900/95 backdrop-blur-md border border-zinc-700/60 rounded-xl shadow-2xl  min-w-[200px] overflow-hidden">
                {filteredItems.map((item, index) => (
                  <div key={item.label}>
                    <motion.button
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05, duration: 0.2 }}
                      onClick={() => handleItemClick(item.onClick)}
                      className="w-full text-left px-4 py-3 text-zinc-200 hover:bg-zinc-800/70 transition-all duration-200 flex items-center gap-3 group"
                    >
                      <span className="text-lg group-hover:scale-110 transition-transform">
                        <item.icon className="w-4 h-4" />
                      </span>
                      <div className="flex-1">
                        <div className="text-sm font-medium group-hover:text-zinc-100 transition-colors">
                          {item.label}
                        </div>
                        <div className="text-xs text-zinc-500 group-hover:text-zinc-400 transition-colors">
                          {item.description}
                        </div>
                      </div>
                    </motion.button>
                    {/* Separator between items */}
                    {index < filteredItems.length - 1 && (
                      <div className="mx-3 h-px bg-white/10" />
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Chip Button */}
        <motion.button
          onClick={handleToggleMenu}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className={`relative px-4 py-2 rounded-full bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 hover:border-zinc-600 text-zinc-100 shadow-lg hover:shadow-xl transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-zinc-600/50 focus:ring-offset-1 focus:ring-offset-zinc-950 flex items-center gap-2 text-sm font-medium ${
            isOpen ? 'bg-zinc-700' : ''
          }`}
          aria-label={isOpen ? "Close create menu" : "Open create menu"}
        >
          <IoAdd className={`text-lg transition-transform duration-200 ${isOpen ? 'rotate-45' : ''}`} />
          <span className="hidden sm:inline">Create</span>
        </motion.button>

        {/* Tooltip for first-time users */}

      </div>
    </>
  );
}
