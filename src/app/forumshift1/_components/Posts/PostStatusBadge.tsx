import React from 'react';
import { motion } from 'framer-motion';
import { MdSchedule, MdPending, MdLock, MdPushPin } from 'react-icons/md';
import { IoEye, IoEyeOff } from 'react-icons/io5';
import { getPostDisplayStatus } from '../../_types/posts';
import type { Post } from '../../_types/posts';

interface PostStatusBadgeProps {
  post: Post;
  showDescription?: boolean;
}

export function PostStatusBadge({ post, showDescription = false }: PostStatusBadgeProps) {
  const { status, color, description } = getPostDisplayStatus(post);

  const getIcon = () => {
    if (post.status === 'scheduled') return <MdSchedule size={14} />;
    if (post.moderation && !post.moderation.moderatorApproved) return <MdPending size={14} />;
    if (post.privacy.isPrivate) return <IoEyeOff size={14} />;
    if (post.isPinned) return <MdPushPin size={14} />;
    if (post.isLocked) return <MdLock size={14} />;
    return <IoEye size={14} />;
  };

  const getBadgeColor = () => {
    if (post.status === 'scheduled') return 'bg-blue-600/20 text-blue-300 border-blue-600/30';
    if (post.moderation && !post.moderation.moderatorApproved) return 'bg-yellow-600/20 text-yellow-300 border-yellow-600/30';
    if (post.privacy.isPrivate) return 'bg-purple-600/20 text-purple-300 border-purple-600/30';
    if (post.isPinned) return 'bg-green-600/20 text-green-300 border-green-600/30';
    if (post.isLocked) return 'bg-red-600/20 text-red-300 border-red-600/30';
    return 'bg-emerald-600/20 text-emerald-300 border-emerald-600/30';
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium border ${getBadgeColor()}`}
      title={showDescription ? description : undefined}
    >
      {getIcon()}
      <span>{status}</span>
    </motion.div>
  );
}
