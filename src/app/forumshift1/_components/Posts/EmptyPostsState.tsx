import React from 'react';
import { motion } from 'framer-motion';
import { IoAdd, IoSearch, IoFilter } from 'react-icons/io5';
import { MdPending, MdSchedule } from 'react-icons/md';
import type { PostFilter } from '../../_types/posts';

interface EmptyPostsStateProps {
  filter: PostFilter;
  searchQuery?: string;
  onCreatePost?: () => void;
  onClearSearch?: () => void;
  onChangeFilter?: (filter: PostFilter) => void;
  canCreatePost?: boolean;
}

export function EmptyPostsState({ 
  filter, 
  searchQuery, 
  onCreatePost, 
  onClearSearch,
  onChangeFilter,
  canCreatePost = false 
}: EmptyPostsStateProps) {
  const getEmptyStateContent = () => {
    if (searchQuery) {
      return {
        icon: <IoSearch size={48} />,
        title: 'No posts found',
        description: `No posts match "${searchQuery}"`,
        action: onClearSearch ? {
          label: 'Clear search',
          onClick: onClearSearch
        } : undefined
      };
    }

    switch (filter) {
      case 'pending':
        return {
          icon: <MdPending size={48} />,
          title: 'No posts pending review',
          description: 'All posts in this forum have been reviewed',
          action: onChangeFilter ? {
            label: 'View published posts',
            onClick: () => onChangeFilter('published')
          } : undefined
        };
      
      case 'scheduled':
        return {
          icon: <MdSchedule size={48} />,
          title: 'No scheduled posts',
          description: 'There are no posts scheduled for future publication',
          action: onCreatePost && canCreatePost ? {
            label: 'Schedule a post',
            onClick: onCreatePost
          } : undefined
        };
      
      case 'my-posts':
        return {
          icon: <IoAdd size={48} />,
          title: 'You haven\'t posted yet',
          description: 'Create your first post to start the conversation',
          action: onCreatePost && canCreatePost ? {
            label: 'Create your first post',
            onClick: onCreatePost
          } : undefined
        };
      
      default: // 'published' or 'all'
        return {
          icon: <IoAdd size={48} />,
          title: 'No posts yet',
          description: 'Be the first to start a discussion in this forum',
          action: onCreatePost && canCreatePost ? {
            label: 'Create the first post',
            onClick: onCreatePost
          } : undefined
        };
    }
  };

  const { icon, title, description, action } = getEmptyStateContent();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-16 px-8 text-center"
    >
      <motion.div
        initial={{ scale: 0.8 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.1 }}
        className="text-zinc-600 mb-6 opacity-50"
      >
        {icon}
      </motion.div>

      <motion.h3
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="text-xl font-semibold text-zinc-300 mb-2"
      >
        {title}
      </motion.h3>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="text-zinc-500 mb-6 max-w-md"
      >
        {description}
      </motion.p>

      {action && (
        <motion.button
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          onClick={action.onClick}
          className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg border border-zinc-700 transition-colors"
        >
          <IoAdd size={16} />
          {action.label}
        </motion.button>
      )}
    </motion.div>
  );
}
