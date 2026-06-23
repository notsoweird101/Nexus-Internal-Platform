import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoClose } from 'react-icons/io5';
import { MdPending } from 'react-icons/md';
import { useForumPostsQuery } from '../_queries/useForumPostsQuery';
import { ModerationPostCard } from './Posts/ModerationPostCard';
import { BulkModerationActions } from './Posts/BulkModerationActions';
import { EmptyPostsState } from './Posts/EmptyPostsState';
import { useForumUIStore } from '../_stores/forumUIStore';
import { useModerationStore } from '../_stores/moderationStore';

interface ModerationModalProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  categoryId: string;
  forumId: string;
}

export function ModerationModal({
  isOpen,
  setIsOpen,
  categoryId,
  forumId
}: ModerationModalProps) {
  const modalRef = React.useRef<HTMLDivElement>(null);
  
  // Get pending posts
  const {
    data: pendingPosts,
    isLoading,
    isError
  } = useForumPostsQuery({
    categoryId,
    forumId,
    filter: 'pending',
    sort: 'newest'
  });


React.useEffect(() => {
  if (isOpen) {
    console.log('🔍 ModerationModal Debug:', {
      categoryId,
      forumId,
      pendingPostsCount: pendingPosts?.length || 0,
      samplePost: pendingPosts?.[0] ? {
        postId: pendingPosts[0].postId,
        categoryId: pendingPosts[0].categoryId,
        forumId: pendingPosts[0].forumId,
        status: pendingPosts[0].status,
        hasModeration: !!pendingPosts[0].moderation,
        moderatorApproved: pendingPosts[0].moderation?.moderatorApproved,
        titleEncrypted: typeof pendingPosts[0].title === 'string' && pendingPosts[0].title.startsWith('FB_')
      } : null,
      isLoading,
      isError
    });
  }
}, [isOpen, pendingPosts, isLoading, isError, categoryId, forumId]);


  const { selectedPosts, clearSelection, selectAllPosts, togglePostSelection } = useForumUIStore();
  const { isBulkModerationMode } = useModerationStore();

  // Handle close modal
  const handleClose = () => {
    setIsOpen(false);
    clearSelection();
  };

  // Handle select all
  const handleSelectAll = () => {
    if (pendingPosts) {
      if (selectedPosts.length === pendingPosts.length) {
        clearSelection();
      } else {
        selectAllPosts(pendingPosts.map(p => p.postId));
      }
    }
  };

  // Handle click outside
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        handleClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="bg-zinc-900/95 backdrop-blur-md rounded-lg border border-zinc-800/50 w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-zinc-800/50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-yellow-600/20 rounded-lg">
                  <MdPending className="text-yellow-300" size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-zinc-100">
                    Pending Review
                  </h2>
                  <p className="text-sm text-zinc-400">
                    Posts awaiting moderation approval
                  </p>
                </div>
              </div>
              
              <button
                onClick={handleClose}
                className="p-2 text-zinc-400 hover:text-zinc-200 rounded-lg transition-colors"
              >
                <IoClose size={20} />
              </button>
            </div>

            {/* Bulk Actions */}
            {isBulkModerationMode && (
              <BulkModerationActions
                selectedPosts={selectedPosts}
                onSelectAll={handleSelectAll}
                onClearSelection={clearSelection}
                totalPosts={pendingPosts?.length || 0}
              />
            )}

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
              {isLoading ? (
                <div className="p-6 space-y-4">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div
                      key={index}
                      className="bg-zinc-950/30 border border-zinc-700/60 rounded-lg p-6 animate-pulse"
                    >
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
                  ))}
                </div>
              ) : isError ? (
                <div className="flex items-center justify-center h-64">
                  <div className="text-center">
                    <div className="text-red-400 text-4xl mb-4">❌</div>
                    <h3 className="text-lg font-medium text-zinc-300 mb-2">
                      Error Loading Posts
                    </h3>
                    <p className="text-zinc-500">
                      Unable to load pending posts. Please try again.
                    </p>
                  </div>
                </div>
              ) : !pendingPosts || pendingPosts.length === 0 ? (
                <EmptyPostsState
                  filter="pending"
                  onChangeFilter={() => {}}
                  canCreatePost={false}
                />
              ) : (
                <div className="p-4 space-y-4">
                  <AnimatePresence>
                    {pendingPosts.map((post, index) => (
                      <motion.div
                        key={post.postId}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <ModerationPostCard
                          post={post}
                          categoryId={categoryId}
                          forumId={forumId}
                          showSelection={isBulkModerationMode}
                          isSelected={selectedPosts.includes(post.postId)}
                          onToggleSelection={togglePostSelection}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Footer with Stats */}
            {pendingPosts && pendingPosts.length > 0 && (
              <div className="flex items-center justify-between p-4 border-t border-zinc-800/50">
                <div className="text-sm text-zinc-400">
                  {pendingPosts.length} post{pendingPosts.length !== 1 ? 's' : ''} pending review
                </div>
                
                {selectedPosts.length > 0 && (
                  <div className="text-sm text-zinc-300">
                    {selectedPosts.length} selected
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
