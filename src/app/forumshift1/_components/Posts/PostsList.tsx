import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PostCard } from './PostCard';
import { ModerationPostCard } from './ModerationPostCard';
import { ScheduledPostCard } from './ScheduledPostCard';
import { EmptyPostsState } from './EmptyPostsState';
import { useForumUIStore } from '../../_stores/forumUIStore';
import { useModerationStore } from '../../_stores/moderationStore';
import type { Post, PostFilter } from '../../_types/posts';

interface PostsListProps {
  posts: Post[];
  categoryId: string;
  forumId: string;
  currentFilter: PostFilter;
  searchQuery?: string;
  onCreatePost?: () => void;
  onClearSearch?: () => void;
  onChangeFilter?: (filter: PostFilter) => void;
  canCreatePost?: boolean;
  isLoading?: boolean;
}

export function PostsList({
  posts,
  categoryId,
  forumId,
  currentFilter,
  searchQuery,
  onCreatePost,
  onClearSearch,
  onChangeFilter,
  canCreatePost = true,
  isLoading = false
}: PostsListProps) {
  const {
    selectedPosts,
    togglePostSelection,
    selectAllPosts,
    clearSelection
  } = useForumUIStore();
  
  const { isBulkModerationMode } = useModerationStore();

  // Handle select all posts
  const handleSelectAll = () => {
    if (selectedPosts.length === posts.length) {
      clearSelection();
    } else {
      selectAllPosts(posts.map(p => p.postId));
    }
  };

  // Show loading skeleton
  if (isLoading) {
    return (
      <div className="space-y-4 p-4">
        {Array.from({ length: 5 }).map((_, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="bg-zinc-950/30 border border-zinc-700/60 rounded-lg p-6"
          >
            <div className="animate-pulse">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-zinc-700 rounded-full"></div>
                <div className="flex-1">
                  <div className="h-4 bg-zinc-700 rounded w-32 mb-2"></div>
                  <div className="h-3 bg-zinc-700 rounded w-20"></div>
                </div>
              </div>
              <div className="h-6 bg-zinc-700 rounded w-3/4 mb-3"></div>
              <div className="space-y-2">
                <div className="h-4 bg-zinc-700 rounded w-full"></div>
                <div className="h-4 bg-zinc-700 rounded w-5/6"></div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    );
  }

  // Show empty state if no posts
  if (posts.length === 0) {
    return (
      <EmptyPostsState
        filter={currentFilter}
        searchQuery={searchQuery}
        onCreatePost={onCreatePost}
        onClearSearch={onClearSearch}
        onChangeFilter={onChangeFilter}
        canCreatePost={canCreatePost}
      />
    );
  }

  // Render appropriate card type based on filter
  const renderPostCard = (post: Post, index: number) => {
    const commonProps = {
      post,
      categoryId,
      forumId,
      showSelection: currentFilter === 'pending' && isBulkModerationMode,
      isSelected: selectedPosts.includes(post.postId),
      onToggleSelection: togglePostSelection
    };

    switch (currentFilter) {
      case 'pending':
        return (
          <ModerationPostCard
            key={post.postId}
            {...commonProps}
          />
        );
      
      case 'scheduled':
        return (
          <ScheduledPostCard
            key={post.postId}
            {...commonProps}
          />
        );
      
      default:
        return (
          <PostCard
            key={post.postId}
            {...commonProps}
          />
        );
    }
  };

  return (
    <div className="space-y-4 p-4">
      <AnimatePresence mode="popLayout">
        {posts.map((post, index) => (
          <motion.div
            key={post.postId}
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{
              duration: 0.3,
              delay: index * 0.05,
              layout: { duration: 0.3 }
            }}
          >
            {renderPostCard(post, index)}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Load More Button (for future pagination) */}
      {posts.length > 0 && posts.length % 10 === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex justify-center py-8"
        >
          <button
            onClick={() => {
              // TODO: Implement load more functionality
            }}
            className="px-6 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg border border-zinc-700 transition-colors"
          >
            Load More Posts
          </button>
        </motion.div>
      )}
    </div>
  );
}
