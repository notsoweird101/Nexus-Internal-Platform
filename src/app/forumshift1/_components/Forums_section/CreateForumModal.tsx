"use client";

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoClose } from 'react-icons/io5';
import { useUIStore } from '../../_stores/uiStore';
import { useForumsManagement } from '../../_hooks/useForumsManagement';
import { useCategoriesQuery } from '../../_queries/useCategoriesQuery';
import { IconPicker } from '../IconPicker';
import CustomDropdown from '../CustomDropdown';
import AnimatedPlaceholderInput from '../AnimatedPlaceholderInput';
import { useLenisContainer } from '@/app/hooks/useLenis';
import type { CreateForumData, IconConfig, AccessLevel } from '../../_types/forums';

export default function CreateForumModal() {
  const { isForumModalOpen, setForumModalOpen } = useUIStore();
  const { createForum, isLoading, error, clearError } = useForumsManagement();
  const { data: allCategoriesData } = useCategoriesQuery();
  const modalRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState<CreateForumData>({
    title: '',
    description: '',
    categoryId: '',
    accessLevel: 'public' as AccessLevel,
    order: 0,
    icon: { iconName: 'FiMessageSquare', color: '#71717A', size: 24 },
    managementNotes: ''
  });

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  useLenisContainer(scrollContainerRef.current);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      
      if (modalRef.current && !modalRef.current.contains(target)) {
        const clickedElement = document.elementFromPoint(event.clientX, event.clientY);
        const isInsidePortal = clickedElement?.closest('[style*="z-index: 9999"]');
        
        if (!isInsidePortal) {
          setForumModalOpen(false);
        }
      }
    };

    if (isForumModalOpen) {
      setTimeout(() => {
        document.addEventListener('mousedown', handleClickOutside);
      }, 0);
    }

    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isForumModalOpen, setForumModalOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title.trim() || !formData.categoryId) {
      return;
    }

    const success = await createForum(formData);
    if (success) {
      handleClose();
    }
  };

  const handleClose = () => {
    setForumModalOpen(false);
    setFormData({
      title: '',
      description: '',
      categoryId: '',
      accessLevel: 'public',
      order: 0,
      icon: { iconName: 'FiMessageSquare', color: '#71717A', size: 24 },
      managementNotes: ''
    });
    clearError();
  };

  const handleIconChange = (icon: IconConfig) => {
    setFormData(prev => ({ ...prev, icon }));
  };

  // Category options for dropdown
  const categoryOptions = allCategoriesData 
    ? Object.values(allCategoriesData).map((category) => {
        const forumCount = Object.keys(category.forums || {}).length;
        return {
          value: category.categoryId,
          label: category.displayName || category.categoryName,
          description: forumCount === 0 ? 'Empty category' : `${forumCount} forum${forumCount !== 1 ? 's' : ''}`
        };
      })
    : [];

  // Access level options for dropdown
  const accessLevelOptions = [
    {
      value: 'public',
      label: 'Public',
      description: 'All users can access'
    },
    {
      value: 'tl-only',
      label: 'TL Only',
      description: 'Team Leaders only'
    },
    {
      value: 'admin-only',
      label: 'Admin Only',
      description: 'Administrators only'
    }
  ];

  // Placeholder suggestions
  const titleSuggestions = [
    'General Discussions',
    'Announcements',
    'Feature Requests',
    'Bug Reports',
    'Team Updates'
  ];

  const descriptionSuggestions = [
    'A place for general discussions and casual conversations',
    'Important announcements and company updates',
    'Share your ideas and feature requests',
    'Report bugs and technical issues',
    'Team coordination and project updates'
  ];

  return (
    <AnimatePresence>
      {isForumModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center px-4"
        >
          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="bg-zinc-900/30 backdrop-blur-lg rounded-lg border border-white/10 p-6 w-full max-w-lg"
          >
            <div ref={scrollContainerRef}>
              {/* Header */}
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-xl font-semibold text-zinc-100">Create Forum</h2>
                <button
                  onClick={handleClose}
                  className="text-zinc-400 hover:text-zinc-200 p-1"
                >
                  <IoClose size={20} />
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3 bg-red-900/20 border border-red-700/50 rounded-lg text-red-300 text-xs">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Forum Title */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Forum Title *
                  </label>
                  <AnimatedPlaceholderInput
                    value={formData.title}
                    onChange={(value) => setFormData(prev => ({ ...prev, title: value }))}
                    suggestions={titleSuggestions}
                    required
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Category *
                  </label>
                  <CustomDropdown
                    options={categoryOptions}
                    value={formData.categoryId}
                    onChange={(value) => setFormData(prev => ({ ...prev, categoryId: value }))}
                    placeholder="Select a category"
                  />
                  {categoryOptions.length === 0 && (
                    <p className="text-xs text-zinc-500 mt-1">
                      No categories available. Create a category first.
                    </p>
                  )}
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Description
                  </label>
                  <AnimatedPlaceholderInput
                    as="textarea"
                    rows={2}
                    value={formData.description}
                    onChange={(value) => setFormData(prev => ({ ...prev, description: value }))}
                    suggestions={descriptionSuggestions}
                  />
                </div>

                {/* Access Level and Icon in One Row */}
                <div className="grid grid-cols-3 gap-3">
                  {/* Access Level */}
                  <div className="flex flex-col">
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Access Level *
                    </label>
                    <CustomDropdown
                      options={accessLevelOptions}
                      value={formData.accessLevel}
                      onChange={(value) => setFormData(prev => ({ ...prev, accessLevel: value as AccessLevel }))}
                      placeholder="Select access level"
                    />
                  </div>

                  {/* Forum Icon */}
                  <div className="flex flex-col">
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Icon
                    </label>
                    <IconPicker
                      selectedIcon={formData.icon}
                      onIconChange={handleIconChange}
                    />
                  </div>

                                  <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Display Order
                  </label>
                  <input
                    type="number"
                    value={formData.order}
                    onChange={(e) => setFormData(prev => ({ ...prev, order: parseInt(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 bg-zinc-800/40 border border-zinc-700/50 rounded-lg text-zinc-100 focus:border-zinc-600 outline-none transition-colors h-[42px] text-sm"
                    min="0"
                    placeholder="0"
                  />
                </div>
                </div>

                {/* Display Order */}


                {/* Actions */}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isLoading || categoryOptions.length === 0}
                    className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-lg border border-zinc-700 disabled:opacity-50 transition-colors font-medium text-sm"
                  >
                    {isLoading ? 'Creating...' : 'Create Forum'}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
