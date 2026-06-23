"use client";

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoClose } from 'react-icons/io5';
import { useUIStore } from '../../_stores/uiStore';
import { useCategoriesManagement } from '../../_hooks/useCategoriesManagement';
import { IconPicker } from '../IconPicker';
import CustomDropdown from '../CustomDropdown';
import AnimatedPlaceholderInput from '../AnimatedPlaceholderInput';
import { useLenisContainer } from '@/app/hooks/useLenis';
import type { CreateCategoryData, IconConfig, AccessLevel } from '../../_types/forums';

export default function CreateCategoryModal() {
  const { isCategoryModalOpen, setCategoryModalOpen } = useUIStore();
  const { createCategory, isLoading, error, clearError } = useCategoriesManagement();
  const modalRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState<CreateCategoryData>({
    categoryName: '',
    displayName: '',
    description: '',
    position: 0,
    accessLevel: 'public' as AccessLevel,
    icon: { iconName: 'GiCubes', color: '#71717A', size: 24 },
    managementNotes: ''
  });

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  useLenisContainer(scrollContainerRef.current);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      
      // Check if click is outside modal
      if (modalRef.current && !modalRef.current.contains(target)) {
        // Also check if click is not inside any portal (z-index 9999)
        const clickedElement = document.elementFromPoint(event.clientX, event.clientY);
        const isInsidePortal = clickedElement?.closest('[style*="z-index: 9999"]');
        
        if (!isInsidePortal) {
          setCategoryModalOpen(false);
        }
      }
    };

    if (isCategoryModalOpen) {
      // Delay to prevent immediate triggering
      setTimeout(() => {
        document.addEventListener('mousedown', handleClickOutside);
      }, 0);
    }

    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isCategoryModalOpen, setCategoryModalOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.categoryName.trim() || !formData.displayName.trim()) {
      return;
    }
    const success = await createCategory(formData);
    if (success) {
      handleClose();
    }
  };

  const handleClose = () => {
    setCategoryModalOpen(false);
    setFormData({
      categoryName: '',
      displayName: '',
      description: '',
      position: 0,
      accessLevel: 'public',
      icon: { iconName: 'GiCubes', color: '#71717A', size: 24 },
      managementNotes: ''
    });
    clearError();
  };

  const handleIconChange = (icon: IconConfig) => {
    setFormData(prev => ({ ...prev, icon }));
  };

  const accessLevelOptions = [
    { value: 'public', label: 'Public' },
    { value: 'tl-only', label: 'TL Only' },
    { value: 'admin-only', label: 'Admin Only' }
  ];

  const categoryNameSuggestions = [
    'general', 'engineering', 'marketing', 'qa_audits', 'announcements'
  ];
  const displayNameSuggestions = [
    'General Discussion', 'Engineering Team', 'Marketing Hub', 'QA & Audits', 'Company Announcements'
  ];
  const descriptionSuggestions = [
    'A place for general discussions and casual conversations',
    'Technical discussions and engineering updates',
    'Marketing strategies and campaign discussions',
    'Quality assurance and audit reports',
    'Important company-wide announcements'
  ];

  return (
    <AnimatePresence>
      {isCategoryModalOpen && (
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
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-xl font-semibold text-zinc-100">Create Category</h2>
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
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Category Name *
                  </label>
                  <AnimatedPlaceholderInput
                    value={formData.categoryName}
                    onChange={(value) => setFormData(prev => ({ ...prev, categoryName: value }))}
                    suggestions={categoryNameSuggestions}
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Display Name *
                  </label>
                  <AnimatedPlaceholderInput
                    value={formData.displayName}
                    onChange={(value) => setFormData(prev => ({ ...prev, displayName: value }))}
                    suggestions={displayNameSuggestions}
                    required
                  />
                </div>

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

                <div className="grid grid-cols-3 gap-3">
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

                  <div className="flex flex-col">
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Icon
                    </label>
                    <IconPicker
                      selectedIcon={formData.icon}
                      onIconChange={handleIconChange}
                    />
                  </div>

                  <div className="flex flex-col">
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Position
                    </label>
                    <input
                      type="number"
                      value={formData.position}
                      onChange={(e) => setFormData(prev => ({ ...prev, position: parseInt(e.target.value) || 0 }))}
                      className="w-full px-3 py-2 bg-zinc-800/40 border border-zinc-700/50 rounded-lg text-zinc-100 focus:border-zinc-600 outline-none transition-colors h-[42px] text-sm"
                      min="0"
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-lg border border-zinc-700 disabled:opacity-50 transition-colors font-medium text-sm"
                  >
                    {isLoading ? 'Creating...' : 'Create Category'}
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
