"use client";

import React, { useState, useEffect } from "react";
import { useServerSession } from "@/app/_providers/SessionClientProvider";
import { useCurrentUserId } from "@/app/hooks/usePermissions";
import { CommentService, Comment } from "../../_services/commentService";
import { ForumUserService } from "../../_services/forumUserService";
import CommentCard from "./CommentCard";
import { SkeletonLoading } from "../SkeletonLoading";

interface CommentsSectionProps {
  postId: string;
  isVisible: boolean;
  onCommentCountChange?: (count: number) => void;
}

interface UserProfile {
  uid: string;
  name: string;
  type: string;
  profileImage?: string;
  email?: string;
}

export default function CommentsSection({
  postId,
  isVisible,
  onCommentCountChange
}: CommentsSectionProps) {
  // ✅ Use proper session management
  const { session } = useServerSession();
  const currentUserId = useCurrentUserId();

  // Create currentUser object for compatibility
  const currentUser = session ? {
    uid: session.userId,
    email: session.email,
    displayName: session.name,
    photoURL: session.photoURL
  } : null;

  const [comments, setComments] = useState<Comment[]>([]);
  const [userProfiles, setUserProfiles] = useState<Record<string, UserProfile>>({});
  const [loading, setLoading] = useState(false);

  // Fetch comments
  const fetchComments = async () => {
    try {
      setLoading(true);
      const fetchedComments = await CommentService.getCommentsForPost(postId);
      setComments(fetchedComments);

      // Update comment count
      onCommentCountChange?.(fetchedComments.length);

      // Fetch user profiles for all comment authors
      const uniqueAuthorIds = [...new Set(fetchedComments.map(c => c.authorId))];
      const profilePromises = uniqueAuthorIds.map(async (authorId) => {
        try {
          const userData = await ForumUserService.getUserData(authorId);
          const profile = userData ? {
            uid: userData.uid,
            name: userData.name,
            type: userData.type,
            email: userData.email
          } : null;
          return { authorId, profile };
        } catch (error) {
          console.warn(`Could not fetch profile for ${authorId}:`, error);
          return { authorId, profile: null };
        }
      });

      const profileResults = await Promise.all(profilePromises);
      const profilesMap: Record<string, UserProfile> = {};

      profileResults.forEach(({ authorId, profile }) => {
        if (profile) {
          profilesMap[authorId] = profile;
        }
      });

      setUserProfiles(profilesMap);
    } catch (error) {
      console.error("Error fetching comments:", error);
    } finally {
      setLoading(false);
    }
  };

  // Handle comment update
  const handleCommentUpdate = async (commentId: string, content: string, mentions: string[] = []) => {
    try {
      await CommentService.updateComment({
        commentId,
        content: content.trim(),
        mentions
      });

      // Refresh comments list
      await fetchComments();
    } catch (error) {
      console.error("Error updating comment:", error);
    }
  };

  // Handle comment delete
  const handleCommentDelete = async (commentId: string) => {
    try {
      await CommentService.deleteComment(commentId);

      // Remove from local state
      setComments(prev => prev.filter(c => c.commentId !== commentId));

      // Update comment count
      const newCount = comments.length - 1;
      onCommentCountChange?.(newCount);
    } catch (error) {
      console.error("Error deleting comment:", error);
    }
  };

  // Handle like toggle
  const handleLikeToggle = async (commentId: string, isLiked: boolean) => {
    if (!currentUser) return;

    try {
      await CommentService.toggleLike(commentId, currentUser.uid, isLiked);

      // Update local state
      setComments(prev => prev.map(comment => {
        if (comment.commentId === commentId) {
          const newLikes = { ...comment.likes };
          if (isLiked) {
            newLikes[currentUser.uid] = true;
          } else {
            delete newLikes[currentUser.uid];
          }

          return {
            ...comment,
            likes: newLikes,
            stats: {
              ...comment.stats,
              likesCount: Object.keys(newLikes).filter(key => newLikes[key]).length
            }
          };
        }
        return comment;
      }));
    } catch (error) {
      console.error("Error toggling comment like:", error);
    }
  };

  // Load comments on mount
  useEffect(() => {
    fetchComments();
  }, [postId]);

  return (
    <div className="py-4">
      {/* Comments list */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <SkeletonLoading key={i} />
          ))}
        </div>
      ) : comments.length === 0 ? (
        <div className="text-center text-zinc-500 py-8">
          {currentUser ? "Be the first to comment!" : "No comments yet"}
        </div>
      ) : (
        <div className="space-y-4">
          {comments.map((comment) => (
            <CommentCard
              key={comment.commentId}
              comment={comment}
              userProfile={userProfiles[comment.authorId]}
              currentUser={currentUser}
              onUpdate={handleCommentUpdate}
              onDelete={handleCommentDelete}
              onLikeToggle={handleLikeToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}