import React from 'react';
import { motion } from 'framer-motion';
import { IoEyeOff, IoPersonAdd } from 'react-icons/io5';
import type { Post } from '../../_types/posts';

interface PrivatePostIndicatorProps {
  post: Post;
  currentUserId?: string;
}

export function PrivatePostIndicator({ post, currentUserId }: PrivatePostIndicatorProps) {
  if (!post.privacy.isPrivate) return null;

  const isSharedWithUser = currentUserId && post.privacy.sharedWith?.includes(currentUserId);
  const isAuthor = currentUserId === post.authorId;
  const sharedCount = post.privacy.sharedWith?.length || 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-purple-600/10 border border-purple-600/20 rounded-lg p-3 mb-4"
    >
      <div className="flex items-start gap-3">
        <div className="bg-purple-600/20 p-2 rounded-lg">
          <IoEyeOff className="text-purple-300" size={16} />
        </div>
        
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="text-sm font-medium text-purple-300">Private Post</h4>
            {isAuthor && (
              <span className="px-2 py-0.5 bg-purple-600/20 text-purple-200 text-xs rounded-full">
                Your Post
              </span>
            )}
          </div>
          
          <p className="text-xs text-purple-200/80 mb-2">
            {isAuthor 
              ? `You've shared this post with ${sharedCount} user${sharedCount !== 1 ? 's' : ''}`
              : isSharedWithUser
                ? "This post has been shared with you privately"
                : "You have access to this private post"
            }
          </p>
          
          {sharedCount > 0 && (
            <div className="flex items-center gap-1 text-xs text-purple-200/60">
              <IoPersonAdd size={12} />
              <span>Shared with {sharedCount} user{sharedCount !== 1 ? 's' : ''}</span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
