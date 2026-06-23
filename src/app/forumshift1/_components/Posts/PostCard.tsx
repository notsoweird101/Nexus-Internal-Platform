import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { MessageSquare, Eye, Heart, AlertCircle, ChevronUp } from 'lucide-react';
import { usePostOperations } from '../../_hooks/usePostOperations';
import { useUserMeta } from '../../../hooks/usePermissions';
import { useModerationStore } from '../../_stores/moderationStore';
import type { Post } from '../../_types/posts';

interface PostCardProps {
  post: Post;
  categoryId: string;
  forumId: string;
  showSelection?: boolean;
  isSelected?: boolean;
  onToggleSelection?: (postId: string) => void;
}

const PRIORITY_STYLES: Record<string, string> = {
  Urgent: 'bg-red-500/15 text-red-400 border-red-500/30',
  High: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  Medium: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  Low: 'bg-zinc-700/50 text-zinc-400 border-zinc-600/50',
};

function getRelativeTime(timestamp: any): string {
  if (!timestamp) return '';

  let date: Date;
  if (timestamp?.toDate) {
    date = timestamp.toDate();
  } else if (timestamp?.seconds) {
    date = new Date(timestamp.seconds * 1000);
  } else if (typeof timestamp === 'number') {
    date = new Date(timestamp);
  } else {
    return '';
  }

  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function PostCard({
  post,
  categoryId,
  forumId,
  showSelection = false,
  isSelected = false,
  onToggleSelection,
}: PostCardProps) {
  const { incrementViews } = usePostOperations();
  const { userId } = useUserMeta();
  const { isBulkModerationMode } = useModerationStore();
  const [isLiked, setIsLiked] = useState(false);

  useEffect(() => {
    if (userId && post.likes) {
      setIsLiked(!!post.likes[userId]);
    }
  }, [userId, post.likes]);

  useEffect(() => {
    if (userId && post.postId) {
      incrementViews(post.postId);
    }
  }, [userId, post.postId, incrementViews]);

  const viewedBy = post.views?.viewedBy || {};
  const viewsCount = Object.keys(viewedBy).length || post.stats?.viewsCount || 0;
  const likesCount = post.likes
    ? Object.keys(post.likes).filter(k => post.likes![k]).length
    : (post.stats?.likesCount || 0);
  const repliesCount = post.stats?.repliesCount || 0;

  const priorityStyle = post.priority ? PRIORITY_STYLES[post.priority] : null;

  const plainDescription = post.description
    ? post.description.replace(/<[^>]+>/g, '').trim()
    : '';

  return (
    <div className="relative">
      {showSelection && isBulkModerationMode && (
        <div className="absolute top-4 left-4 z-10">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelection?.(post.postId)}
            className="w-4 h-4 text-blue-600 bg-zinc-800 border-zinc-600 rounded focus:ring-blue-500 focus:ring-2"
          />
        </div>
      )}

      <Link
        href={`/forumshift1?category_id=${categoryId}&forum_id=${forumId}&post_id=${post.postId}`}
        className="block group"
      >
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 hover:border-zinc-600 hover:bg-zinc-800/40 transition-all duration-200">

          {/* Top row: author + time + priority */}
          <div className="flex items-center gap-2 mb-3">
            <div className="w-6 h-6 bg-zinc-700 rounded-full flex items-center justify-center text-[11px] font-semibold text-zinc-200 shrink-0">
              {post.authorName?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <span className="text-xs text-zinc-400 font-medium">
              {post.authorName || 'Unknown'}
            </span>
            <span className="text-zinc-700">·</span>
            <span className="text-xs text-zinc-600">
              {getRelativeTime(post.createdAt)}
            </span>
            {post.isEdited && (
              <span className="text-[10px] text-zinc-700 italic">edited</span>
            )}
            {priorityStyle && (
              <span className={`ml-auto text-[10px] px-2 py-0.5 rounded-full font-medium border ${priorityStyle}`}>
                {post.priority}
              </span>
            )}
          </div>

          {/* Title */}
          <h3 className="text-sm font-semibold text-zinc-100 group-hover:text-white leading-snug mb-1.5 line-clamp-2">
            {post.title || <em className="text-zinc-500 font-normal">Untitled</em>}
          </h3>

          {/* Description excerpt */}
          {plainDescription && (
            <p className="text-xs text-zinc-500 line-clamp-2 mb-3 leading-relaxed">
              {plainDescription}
            </p>
          )}

          {/* Tags */}
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {post.tags.slice(0, 4).map(tag => (
                <span
                  key={tag}
                  className="text-[10px] px-2 py-0.5 bg-zinc-800 text-zinc-400 rounded-md border border-zinc-700/70"
                >
                  {tag}
                </span>
              ))}
              {post.tags.length > 4 && (
                <span className="text-[10px] text-zinc-600 self-center">
                  +{post.tags.length - 4}
                </span>
              )}
            </div>
          )}

          {/* Stats row */}
          <div className="flex items-center gap-5 text-xs text-zinc-600">
            <span className="flex items-center gap-1.5">
              <MessageSquare size={11} />
              {repliesCount}
            </span>
            <span className="flex items-center gap-1.5">
              <Eye size={11} />
              {viewsCount}
            </span>
            <span className={`flex items-center gap-1.5 ${isLiked ? 'text-blue-400' : ''}`}>
              <Heart size={11} />
              {likesCount}
            </span>
            {(post.isPinned || post.isLocked) && (
              <span className="ml-auto flex items-center gap-2 text-zinc-600">
                {post.isPinned && <span className="text-[10px]">📌</span>}
                {post.isLocked && <span className="text-[10px]">🔒</span>}
              </span>
            )}
          </div>
        </div>
      </Link>
    </div>
  );
}
