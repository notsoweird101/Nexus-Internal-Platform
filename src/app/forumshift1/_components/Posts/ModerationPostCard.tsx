import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { IoCheckmarkCircle, IoClose, IoTime, IoText } from 'react-icons/io5';
import { MdPending } from 'react-icons/md';
import Link from 'next/link';
import { PostStatusBadge } from './PostStatusBadge';
import { PrivatePostIndicator } from './PrivatePostIndicator';
import { useModerationOperations } from '../../_hooks/useModerationOperations';
import { useUserMeta } from '../../../hooks/usePermissions';
import { useModerationStore } from '../../_stores/moderationStore';
import type { Post } from '../../_types/posts';

interface ModerationPostCardProps {
  post: Post;
  categoryId: string;
  forumId: string;
  showSelection?: boolean;
  isSelected?: boolean;
  onToggleSelection?: (postId: string) => void;
}

export function ModerationPostCard({ 
  post, 
  categoryId, 
  forumId, 
  showSelection = false,
  isSelected = false,
  onToggleSelection 
}: ModerationPostCardProps) {
  const { approvePost, rejectPost } = useModerationOperations();
  const { userId, currentUser } = useUserMeta();
  const userName = currentUser?.name || sessionStorage.getItem('userName') || '';
  const { 
    approvingPosts, 
    rejectingPosts, 
    moderationNotes, 
    setModerationNote,
    isBulkModerationMode 
  } = useModerationStore();

  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes] = useState(moderationNotes[post.postId] || '');

  const isApproving = approvingPosts.includes(post.postId);
  const isRejecting = rejectingPosts.includes(post.postId);
  const isProcessing = isApproving || isRejecting;

  const handleSelection: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    e.stopPropagation();
    onToggleSelection?.(post.postId);
  };

  const handleApprove = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const success = await approvePost(post.postId, notes);
    if (success) {
      setNotes('');
      setShowNotes(false);
    }
  };

  const handleReject = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const success = await rejectPost(post.postId, notes);
    if (success) {
      setNotes('');
      setShowNotes(false);
    }
  };

  const handleNotesChange = (value: string) => {
    setNotes(value);
    setModerationNote(post.postId, value);
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-zinc-950/30 border rounded-lg transition-all duration-300 ${
        isSelected ? 'border-blue-500/50 bg-blue-900/10' : 'border-yellow-500/30 bg-yellow-900/5'
      } ${isProcessing ? 'opacity-60' : ''}`}
    >
      {/* Processing Overlay */}
      {isProcessing && (
        <div className="absolute inset-0 bg-black/20 rounded-lg flex items-center justify-center z-10">
          <div className="flex items-center gap-2 bg-zinc-900/90 px-4 py-2 rounded-lg">
            <div className="w-4 h-4 border-2 border-zinc-400 border-t-white rounded-full animate-spin" />
            <span className="text-sm text-zinc-300">
              {isApproving ? 'Approving...' : 'Rejecting...'}
            </span>
          </div>
        </div>
      )}

      {/* Selection Checkbox */}
      {showSelection && isBulkModerationMode && (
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
        {/* Pending Badge */}
        <div className="flex items-center gap-2 mb-4">
          <div className="flex items-center gap-1.5 px-2 py-1 bg-yellow-600/20 text-yellow-300 rounded-full text-xs font-medium border border-yellow-600/30">
            <MdPending size={12} />
            <span>Pending Review</span>
          </div>
          <span className="text-xs text-zinc-500">
            Submitted {formatDate(post.createdAt)}
          </span>
        </div>

        {/* Private Post Indicator */}
        <PrivatePostIndicator post={post} currentUserId={userId || undefined} />

        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-start gap-3 flex-1">
            <div className="w-10 h-10 bg-zinc-700 rounded-full flex items-center justify-center">
              <span className="text-sm font-medium text-zinc-300">
                {post.authorName.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1">
              <h4 className="font-medium text-zinc-200 mb-1">
                {post.authorName}
              </h4>
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <IoTime size={12} />
                <span>{formatDate(post.createdAt)}</span>
                {post.priority !== 'Low' && (
                  <span className={`px-1.5 py-0.5 rounded text-xs ${
                    post.priority === 'Urgent' ? 'bg-red-600/20 text-red-300' :
                    post.priority === 'High' ? 'bg-orange-600/20 text-orange-300' :
                    'bg-yellow-600/20 text-yellow-300'
                  }`}>
                    {post.priority}
                  </span>
                )}
              </div>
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

        {/* Moderation Notes */}
        {showNotes && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-4"
          >
            <label className="block text-xs text-zinc-400 mb-2">
              Moderation Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => handleNotesChange(e.target.value)}
              placeholder="Add notes about your moderation decision..."
              className="w-full px-3 py-2 bg-zinc-800/50 border border-zinc-700 rounded-lg text-zinc-200 placeholder-zinc-500 text-sm resize-none h-16 focus:border-zinc-600 outline-none"
            />
          </motion.div>
        )}

        {/* Moderation Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-zinc-800/50">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowNotes(!showNotes)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-zinc-400 hover:text-zinc-200 text-xs transition-colors"
            >
              <IoText size={12} />
              {showNotes ? 'Hide Notes' : 'Add Notes'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleReject}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600/20 hover:bg-red-600/30 text-red-300 rounded-lg text-sm transition-colors disabled:opacity-50"
            >
              <IoClose size={14} />
              Reject
            </button>
            <button
              onClick={handleApprove}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600/20 hover:bg-green-600/30 text-green-300 rounded-lg text-sm transition-colors disabled:opacity-50"
            >
              <IoCheckmarkCircle size={14} />
              Approve
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
