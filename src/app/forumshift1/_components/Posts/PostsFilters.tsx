import React from 'react';
import { motion } from 'framer-motion';
import { IoCheckmarkCircle, IoTime, IoEye, IoPersonAdd } from 'react-icons/io5';
import { MdPending, MdSchedule } from 'react-icons/md';
import { useForumPermissions, useUserMeta } from '../../../hooks/usePermissions';
import type { PostFilter } from '../../_types/posts';

interface PostsFiltersProps {
  currentFilter: PostFilter;
  onFilterChange: (filter: PostFilter) => void;
  postCounts?: Record<PostFilter, number>;
}

export function PostsFilters({ currentFilter, onFilterChange, postCounts }: PostsFiltersProps) {
  const { canModerate, canCreateScheduledPosts } = useForumPermissions();
  const { userType } = useUserMeta();

  const filters = [
    {
      key: 'published' as PostFilter,
      label: 'Published',
      icon: <IoCheckmarkCircle size={16} />,
      color: 'text-green-400',
      description: 'Live posts visible to all users',
      showForAll: true
    },
    {
      key: 'pending' as PostFilter,
      label: 'Pending Review',
      icon: <MdPending size={16} />,
      color: 'text-yellow-400',
      description: 'Posts awaiting moderation approval',
      showForAll: false,
      requiresPermission: canModerate
    },
    {
      key: 'scheduled' as PostFilter,
      label: 'Scheduled',
      icon: <MdSchedule size={16} />,
      color: 'text-blue-400',
      description: 'Posts scheduled for future publication',
      showForAll: false,
      requiresPermission: canCreateScheduledPosts
    },
    {
      key: 'all' as PostFilter,
      label: 'All Posts',
      icon: <IoEye size={16} />,
      color: 'text-zinc-400',
      description: 'All posts regardless of status',
      showForAll: false,
      requiresPermission: canModerate
    },
    {
      key: 'my-posts' as PostFilter,
      label: 'My Posts',
      icon: <IoPersonAdd size={16} />,
      color: 'text-purple-400',
      description: 'Posts created by you',
      showForAll: true
    }
  ];

  const visibleFilters = filters.filter(filter => 
    filter.showForAll || filter.requiresPermission
  );

  return (
    <div className="bg-zinc-900/30 border-b border-white/10 px-6 py-3">
      <div className="flex items-center space-x-1 overflow-x-auto">
        {visibleFilters.map((filter, index) => (
          <motion.button
            key={filter.key}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            onClick={() => onFilterChange(filter.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 whitespace-nowrap ${
              currentFilter === filter.key
                ? 'bg-zinc-700 text-white border border-white/10 shadow-lg'
                : 'bg-zinc-800/50 border border-white/10 hover:bg-zinc-700/50 text-white/70 hover:text-white'
            }`}
            title={filter.description}
          >
            <span className={currentFilter === filter.key ? filter.color : 'text-current'}>
              {filter.icon}
            </span>
            <span>{filter.label}</span>
            {postCounts && postCounts[filter.key] > 0 && (
              <span className={`px-2 py-0.5 rounded-full text-xs ${
                currentFilter === filter.key
                  ? 'bg-white/20 text-white'
                  : 'bg-zinc-700 text-zinc-300'
              }`}>
                {postCounts[filter.key]}
              </span>
            )}
          </motion.button>
        ))}
      </div>
    </div>
  );
}
