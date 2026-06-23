"use client";

import React, { useState } from "react";
import { AiOutlineLike, AiFillLike } from "react-icons/ai";
import { FiEdit2, FiTrash2, FiMoreHorizontal } from "react-icons/fi";
import { MdReportGmailerrorred } from "react-icons/md";
import { Comment } from "../../_services/commentService";
import CommentInput from "./CommentInput";
import DOMPurify from "dompurify";
import { GlobalUserAvatar } from "@/app/components/GlobalUserAvatar";

interface CommentCardProps {
  comment: Comment;
  userProfile?: {
    uid: string;
    name: string;
    type: string;
    profileImage?: string;
    email?: string;
  } | null;
  currentUser: any;
  onUpdate: (commentId: string, content: string, mentions?: string[]) => Promise<void>;
  onDelete: (commentId: string) => Promise<void>;
  onLikeToggle: (commentId: string, isLiked: boolean) => Promise<void>;
}

export default function CommentCard({
  comment,
  userProfile,
  currentUser,
  onUpdate,
  onDelete,
  onLikeToggle
}: CommentCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Check if current user has liked this comment
  const hasLiked = currentUser && comment.likes && comment.likes[currentUser.uid];

  // Check permissions
  const canEdit = currentUser && currentUser.uid === comment.authorId;
  const canDelete = currentUser && (
    currentUser.uid === comment.authorId ||
    ["ADMIN", "Agent Trainer TL", "Domain Expert TL"].includes(localStorage.getItem("userTYPE") || "")
  );

  // Format timestamp
  const formatTimestamp = (timestamp: any): string => {
    if (!timestamp) return "Just now";

    let date;
    if (timestamp?.toDate) {
      date = timestamp.toDate();
    } else if (timestamp?.seconds) {
      date = new Date(timestamp.seconds * 1000);
    } else if (typeof timestamp === "number") {
      date = new Date(timestamp);
    } else {
      return "Just now";
    }

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString("en-GB", {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined
    });
  };

  // Handle like toggle
  const handleLike = async () => {
    if (!currentUser) return;
    await onLikeToggle(comment.commentId, !hasLiked);
  };

  // Handle edit save
  const handleEditSave = async (content: string, mentions: string[] = []) => {
    await onUpdate(comment.commentId, content, mentions);
    setIsEditing(false);
  };

  // Handle delete
  const handleDelete = async () => {
    if (!canDelete || isDeleting) return;

    const confirmed = window.confirm("Are you sure you want to delete this comment?");
    if (!confirmed) return;

    try {
      setIsDeleting(true);
      await onDelete(comment.commentId);
    } catch (error) {
      console.error("Error deleting comment:", error);
    } finally {
      setIsDeleting(false);
    }
  };

  // Sanitize comment content
  const sanitizedContent = DOMPurify.sanitize(comment.content, {
    ALLOWED_TAGS: ["p", "strong", "em", "u", "a", "br", "span"],
    ALLOWED_ATTR: ["href", "target", "rel"]
  });

  return (
    <div className="bg-zinc-800/50 rounded-lg p-4 border border-zinc-700/50">
      <div className="flex items-start gap-3">
        {/* User avatar */}
        <div className="flex-shrink-0">
          <GlobalUserAvatar
            userId={comment.authorId}
            size="md"
            showOnlineStatus={true}
          />
        </div>

        {/* Comment content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium text-zinc-200">
                {userProfile?.name || comment.authorName || "Unknown"}
              </span>
              {userProfile?.type && (
                <span className="text-zinc-500 text-xs px-2 py-0.5 bg-zinc-700 rounded">
                  {userProfile.type}
                </span>
              )}
              <span className="text-zinc-500">•</span>
              <span className="text-zinc-500">
                {formatTimestamp(comment.createdAt)}
              </span>
              {comment.isEdited && (
                <>
                  <span className="text-zinc-500">•</span>
                  <span className="text-zinc-400 text-xs">edited</span>
                </>
              )}
            </div>

            {/* Actions menu */}
            {(canEdit || canDelete) && (
              <div className="relative">
                <button
                  onClick={() => setShowActions(!showActions)}
                  className="p-1 text-zinc-500 hover:text-zinc-300 rounded"
                >
                  <FiMoreHorizontal className="w-4 h-4" />
                </button>

                {showActions && (
                  <div className="absolute right-0 top-6 bg-zinc-800 border border-zinc-700 rounded-lg shadow-lg z-10 min-w-[120px]">
                    {canEdit && (
                      <button
                        onClick={() => {
                          setIsEditing(true);
                          setShowActions(false);
                        }}
                        className="w-full px-3 py-2 text-left text-sm text-zinc-300 hover:bg-zinc-700 flex items-center gap-2"
                      >
                        <FiEdit2 className="w-3 h-3" />
                        Edit
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => {
                          handleDelete();
                          setShowActions(false);
                        }}
                        disabled={isDeleting}
                        className="w-full px-3 py-2 text-left text-sm text-red-400 hover:bg-zinc-700 flex items-center gap-2 disabled:opacity-50"
                      >
                        <FiTrash2 className="w-3 h-3" />
                        {isDeleting ? "Deleting..." : "Delete"}
                      </button>
                    )}
                    <button
                      onClick={() => setShowActions(false)}
                      className="w-full px-3 py-2 text-left text-sm text-orange-400 hover:bg-zinc-700 flex items-center gap-2"
                    >
                      <MdReportGmailerrorred className="w-3 h-3" />
                      Report
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Content */}
          {isEditing ? (
            <div className="mb-3">
              <CommentInput
                initialValue={comment.content}
                onSubmit={handleEditSave}
                onCancel={() => setIsEditing(false)}
                placeholder="Edit your comment..."
                submitLabel="Save"
              />
            </div>
          ) : (
            <div
              className="text-zinc-300 text-sm mb-3 prose prose-sm prose-invert max-w-none"
              dangerouslySetInnerHTML={{ __html: sanitizedContent }}
            />
          )}

          {/* Actions */}
          <div className="flex items-center gap-4">
            <button
              onClick={handleLike}
              disabled={!currentUser}
              className={`flex items-center gap-1 text-xs transition-colors ${
                hasLiked
                  ? "text-red-400"
                  : "text-zinc-500 hover:text-zinc-300"
              } ${!currentUser ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              {hasLiked ? <AiFillLike /> : <AiOutlineLike />}
              <span>{comment.stats?.likesCount || 0}</span>
            </button>

            {/* Reply button (placeholder for future implementation) */}
            <button
              disabled
              className="text-xs text-zinc-500 opacity-50 cursor-not-allowed"
            >
              Reply
            </button>
          </div>
        </div>
      </div>

      {/* Click outside to close actions menu */}
      {showActions && (
        <div
          className="fixed inset-0 z-0"
          onClick={() => setShowActions(false)}
        />
      )}
    </div>
  );
}