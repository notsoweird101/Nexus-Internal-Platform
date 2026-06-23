import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { MdSchedule, MdEdit, MdCancel } from 'react-icons/md';
import { IoTime, IoCalendarOutline } from 'react-icons/io5';
import Link from 'next/link';
import { PrivatePostIndicator } from './PrivatePostIndicator';
import { usePostOperations } from '../../_hooks/usePostOperations';
import { useUserMeta } from '../../../hooks/usePermissions';
import type { Post } from '../../_types/posts';

interface ScheduledPostCardProps {
  post: Post;
  categoryId: string;
  forumId: string;
  showSelection?: boolean;
  isSelected?: boolean;
  onToggleSelection?: (postId: string) => void;
}

export function ScheduledPostCard({ 
  post, 
  categoryId, 
  forumId, 
  showSelection = false,
  isSelected = false,
  onToggleSelection 
}: ScheduledPostCardProps) {
  const { updatePost, deletePost } = usePostOperations();
  const { userId, currentUser } = useUserMeta();
  const userName = currentUser?.name || sessionStorage.getItem('userName') || '';
  const [showReschedule, setShowReschedule] = useState(false);

  const handleSelection: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    e.stopPropagation();
    onToggleSelection?.(post.postId);
  };

  const handleReschedule = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowReschedule(true);
  };

  const handleCancelSchedule = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Convert to draft and remove schedule
    const success = await updatePost({
      postId: post.postId,
      scheduledFor: undefined,
      updatedBy: userId || ''
    });
    
    if (success) {
      // Optionally show success message
    }
  };

  const formatScheduledTime = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString();
  };

  const getTimeUntilPublication = (scheduledFor: any) => {
    if (!scheduledFor) return '';
    
    const now = new Date();
    const scheduled = scheduledFor.toDate ? scheduledFor.toDate() : new Date(scheduledFor);
    const diffInMs = scheduled.getTime() - now.getTime();
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInHours / 24);
    
    if (diffInMs < 0) return 'Overdue';
    if (diffInHours < 1) return 'Less than 1 hour';
    if (diffInHours < 24) return `${diffInHours} hours`;
    return `${diffInDays} days`;
  };

  const isAuthor = userId === post.authorId;
  const timeUntil = getTimeUntilPublication(post.scheduledFor);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-zinc-950/30 border rounded-lg transition-all duration-300 ${
        isSelected ? 'border-blue-500/50 bg-blue-900/10' : 'border-blue-500/30 bg-blue-900/5'
      }`}
    >
      {/* Selection Checkbox */}
      {showSelection && (
        <div className="absolute top-4 left-4 z-10">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={handleSelection}
            className="w-4 h-4 text-blue-600 bg-zinc-800 border-zinc-600 rounded focus:ring-blue-500 focus:ring-2"
          />
        </div>
      )}

      <div className="p-6">
        {/* Scheduled Badge */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2 py-1 bg-blue-600/20 text-blue-300 rounded-full text-xs font-medium border border-blue-600/30">
              <MdSchedule size={12} />
              <span>Scheduled</span>
            </div>
            <span className="text-xs text-zinc-500">
              Publishing in {timeUntil}
            </span>
          </div>
          
          {isAuthor && (
            <div className="flex items-center gap-1">
              <button
                onClick={handleReschedule}
                className="p-1.5 text-zinc-500 hover:text-blue-400 rounded transition-colors"
                title="Reschedule post"
              >
                <MdEdit size={14} />
              </button>
              <button
                onClick={handleCancelSchedule}
                className="p-1.5 text-zinc-500 hover:text-red-400 rounded transition-colors"
                title="Cancel schedule"
              >
                <MdCancel size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Schedule Info */}
        <div className="bg-blue-900/10 border border-blue-800/30 rounded-lg p-3 mb-4">
          <div className="flex items-center gap-2 mb-2">
            <IoCalendarOutline className="text-blue-400" size={16} />
            <span className="text-sm font-medium text-blue-300">
              Scheduled Publication
            </span>
          </div>
          <div className="text-sm text-blue-200">
            {formatScheduledTime(post.scheduledFor)}
          </div>
          {timeUntil === 'Overdue' && (
            <div className="text-xs text-red-400 mt-1">
              ⚠️ This post is overdue for publication
            </div>
          )}
        </div>

        {/* Private Post Indicator */}
        <PrivatePostIndicator post={post} currentUserId={userId || undefined} />

        {/* Author Info */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-zinc-700 rounded-full flex items-center justify-center">
            <span className="text-xs font-medium text-zinc-300">
              {post.authorName.charAt(0).toUpperCase()}
            </span>
          </div>
          <div>
            <h4 className="text-sm font-medium text-zinc-200">
              {post.authorName}
              {isAuthor && <span className="text-zinc-500 ml-1">(You)</span>}
            </h4>
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <IoTime size={10} />
              <span>Created {formatScheduledTime(post.createdAt)}</span>
            </div>
          </div>
        </div>

        {/* Post Content */}
        <Link
          href={`/forumshift1?category_id=${categoryId}&forum_id=${forumId}&post_id=${post.postId}`}
          className="block cursor-pointer group"
        >
          <h3 className="text-lg font-semibold text-zinc-100 mb-3 group-hover:text-white transition-colors">
            {post.title}
          </h3>
          <p className="text-zinc-400 text-sm leading-relaxed mb-4 line-clamp-3">
            {post.description}
          </p>
        </Link>

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-4">
            {post.tags.map((tag, index) => (
              <span
                key={index}
                className="px-2 py-1 bg-zinc-800/50 text-zinc-400 text-xs rounded-full"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-zinc-800/50">
          <div className="text-xs text-zinc-500">
            Priority: {post.priority || 'Low'}
          </div>
          <div className="text-xs text-zinc-500">
            ID: {post.postId.slice(-8)}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
