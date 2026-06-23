"use client";

import React, { useState, useEffect } from "react";
import { useServerSession } from "@/app/_providers/SessionClientProvider";
import { useCurrentUserId, useUserMeta } from "@/app/hooks/usePermissions";
import { PostService } from "../../../_services/postService";
import { ForumUserService } from "../../../_services/forumUserService";
import { Post } from "../../../_types/posts";
import { AiOutlineLike, AiFillLike } from "react-icons/ai";
import { FaRegComment, FaComment } from "react-icons/fa";
import { MdReportGmailerrorred } from "react-icons/md";
import { FiTrash2, FiEdit2 } from "react-icons/fi";
import Link from "next/link";
import DOMPurify from "dompurify";
import { ForumPageSkeleton } from "../../../_components/Upload/ForumPageSkeleton";
import AttachmentSection from "../../../_components/Upload/previewfile";
import DeleteConfirmationModal from "@/app/components/DeleteConfirmationModal";
import ReportDialog from "@/app/components/ReportDialog";
import NotFound from "@/app/not-found";
import CommentsSection from "../../../_components/Comments/CommentsSection";
import { GlobalUserAvatar } from "@/app/components/GlobalUserAvatar";
import CommentInput from "../../../_components/Comments/CommentInput";
import { CommentService } from "../../../_services/commentService";

interface PostDetailViewProps {
  categoryId: string;
  forumId: string;
  postId: string;
}

interface UserProfile {
  uid: string;
  name: string;
  type: string;
  profileImage?: string;
  email?: string;
}

export default function PostDetailView({
  categoryId,
  forumId,
  postId,
}: PostDetailViewProps) {
  // ✅ Use proper session management
  const { session } = useServerSession();
  const currentUserId = useCurrentUserId();
  const { userType: currentUserType } = useUserMeta();

  // Create currentUser object for compatibility
  const currentUser = session ? {
    uid: session.userId,
    email: session.email,
    displayName: session.name,
    photoURL: session.photoURL
  } : null;

  const [post, setPost] = useState<Post | null>(null);
  const [postAuthor, setPostAuthor] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasLiked, setHasLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [viewsCount, setViewsCount] = useState(0);
  const [showComments, setShowComments] = useState(true); // Always show comments by default
  const [commentsCount, setCommentsCount] = useState(0);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportDialogProps, setReportDialogProps] = useState({
    title: "",
    message: "",
    type: "info" as "success" | "error" | "info",
  });
  const [isNotFound, setIsNotFound] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  // Fetch post + author — does not depend on currentUserId so it runs once
  useEffect(() => {
    const fetchPost = async () => {
      try {
        setLoading(true);

        const postData = await PostService.getPost(postId);

        if (!postData) {
          setIsNotFound(true);
          return;
        }

        if (postData.categoryId !== categoryId || postData.forumId !== forumId) {
          setIsNotFound(true);
          return;
        }

        setPost(postData);
        setLikesCount(postData.stats?.likesCount || Object.keys(postData.likes || {}).length);
        setViewsCount(postData.stats?.viewsCount || postData.views?.count || 0);

        if (postData.authorId) {
          try {
            const authorData = await ForumUserService.getUserData(postData.authorId);
            if (authorData) {
              setPostAuthor({
                uid: authorData.uid,
                name: authorData.name,
                type: authorData.type,
                email: authorData.email
              });
            }
          } catch (error) {
            console.warn("Could not fetch author data:", error);
          }
        }
      } catch (error) {
        console.error("Error fetching post:", error);
        setIsNotFound(true);
      } finally {
        setLoading(false);
      }
    };

    fetchPost();
  }, [postId, categoryId, forumId]);

  // User-specific side-effects: like status + view tracking (non-blocking)
  useEffect(() => {
    if (!currentUserId || !post) return;

    if (post.likes) {
      setHasLiked(!!post.likes[currentUserId]);
    }

    const hasViewed = post.views?.viewedBy?.[currentUserId];
    if (!hasViewed) {
      PostService.incrementViews(postId, currentUserId)
        .then(() => setViewsCount(prev => prev + 1))
        .catch(e => console.warn("Could not increment views:", e));
    }
  }, [currentUserId, post, postId]);

  // Handle like toggle
  const handleLikeToggle = async () => {
    if (!currentUser || !post) return;

    try {
      const newLikedState = !hasLiked;

      // Optimistic update
      setHasLiked(newLikedState);
      setLikesCount(prev => newLikedState ? prev + 1 : prev - 1);

      await PostService.toggleLike(postId, currentUser.uid, newLikedState);
    } catch (error) {
      console.error("Error toggling like:", error);
      // Revert optimistic update
      setHasLiked(!hasLiked);
      setLikesCount(prev => hasLiked ? prev + 1 : prev - 1);
    }
  };

  // Handle delete post
  const handleDeletePost = async () => {
    if (!currentUser || !post) return;

    try {
      await PostService.deletePost(postId);
      // Redirect back to forum
      window.location.href = `/forumshift1?category_id=${categoryId}&forum_id=${forumId}`;
    } catch (error) {
      console.error("Error deleting post:", error);
      showReportDialog("Error", "Failed to delete post", "error");
    }
  };

  // Report dialog helper
  const showReportDialog = (
    title: string,
    message: string,
    type: "success" | "error" | "info"
  ) => {
    setReportDialogProps({ title, message, type });
    setReportDialogOpen(true);
  };

  // Handle comment count change
  const handleCommentCountChange = (count: number) => {
    setCommentsCount(count);
  };

  // Handle new comment submission
  const handleCommentSubmit = async (content: string, mentions: string[] = []) => {
    if (!currentUser || !content.trim()) return;

    try {
      setSubmittingComment(true);

      const commentId = await CommentService.createComment(
        {
          postId,
          content: content.trim(),
          mentions
        },
        currentUser.uid,
        currentUser.displayName || currentUser.email || "Anonymous"
      );

      // Increment comment count
      setCommentsCount(prev => prev + 1);

      console.log("Comment created successfully:", commentId);
    } catch (error) {
      console.error("Error creating comment:", error);
      showReportDialog("Error", "Failed to create comment", "error");
    } finally {
      setSubmittingComment(false);
    }
  };

  // Format timestamp
  const formatTimestamp = (timestamp: any): string => {
    if (!timestamp) return "Unknown date";

    let date;
    if (timestamp?.toDate) {
      date = timestamp.toDate();
    } else if (timestamp?.seconds) {
      date = new Date(timestamp.seconds * 1000);
    } else if (typeof timestamp === "number") {
      date = new Date(timestamp);
    } else {
      return "Unknown date";
    }

    return date.toLocaleDateString("en-GB", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Check if current user can delete post
  const canDeletePost = () => {
    if (!currentUser || !post) return false;
    return (
      currentUser.uid === post.authorId ||
      currentUserType === "ADMIN" ||
      currentUserType === "Agent Trainer TL" ||
      currentUserType === "Domain Expert TL"
    );
  };

  // Check if current user can edit post
  const canEditPost = () => {
    if (!currentUser || !post) return false;
    return currentUser.uid === post.authorId;
  };

  if (loading) {
    return <ForumPageSkeleton />;
  }

  if (isNotFound || !post) {
    return <NotFound isForum={true} />;
  }

  // Sanitize content for display
  const sanitizedContent = DOMPurify.sanitize(post.content || post.description || "", {
    ALLOWED_TAGS: [
      "p", "h1", "h2", "h3", "h4", "strong", "em", "u",
      "ul", "ol", "li", "a", "blockquote", "span", "br",
      "div", "img", "pre", "code"
    ],
    ALLOWED_ATTR: [
      "href", "target", "class", "data-list", "src", "alt",
      "style", "align", "contenteditable", "rel", "data-*"
    ],
  });

  return (
    <>
      {loading ? (
        <ForumPageSkeleton />
      ) : (
        <div className="h-full flex flex-col bg-zinc-900 font-manrope">
          <div className="flex-1 overflow-y-auto pr-1">
            <div className="mb-4">
                {/* Post Header - Breadcrumb */}
                <div className="flex items-center justify-between border-b border-white/10 py-2 mt-2 text-sm text-gray-400 px-8">
                  <div>
                    <Link href={"/forumshift1"}>ForumShift</Link> &gt;{" "}
                    <Link href={`/forumshift1?category_id=${categoryId}&forum_id=${forumId}`}>
                      # {forumId}
                    </Link>{" "}
                    &gt; {post.title}
                  </div>
                </div>

                {/* Main Post */}
                <div className="bg-zinc-900 flex flex-row py-4 px-8 items-start justify-between gap-8">
                  <div className="flex flex-col flex-1">
                    <div className="flex items-center justify-between text-sm text-[#f0f0f0]">
                      <div className="flex gap-4">
                        <GlobalUserAvatar
                          userId={post.authorId}
                          size="md"
                          showOnlineStatus={false}
                        />
                        <div className="flex w-36 justify-between items-center">
                          <div className="flex flex-col">
                            <span className="font-semibold text-white">
                              {postAuthor?.name || "Unknown"}
                            </span>
                            <span>{postAuthor?.type || ""}</span>
                          </div>
                          <div className="relative">
                            <button
                              className="hover:text-white report-button"
                              title="Report this post"
                              onClick={(e) => {
                                e.stopPropagation();
                                showReportDialog("Report Post", "Report functionality coming soon", "info");
                              }}
                            >
                              <MdReportGmailerrorred className="text-xl" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <h2 className="text-3xl text-[#f0f0f0] font-semibold mb-2 ml-14 pt-2">
                      {post.title}
                    </h2>
                    <p className="text-sm text-gray-400 ml-14">
                      {formatTimestamp(post.createdAt)}
                    </p>

                    <div className="mt-3 ml-14 text-sm leading-relaxed text-gray-200">
                      <div
                        className="rich-text-content"
                        dangerouslySetInnerHTML={{ __html: sanitizedContent }}
                      />
                    </div>

                    <div className="flex gap-4 mt-4 ml-14 text-gray-300 text-sm items-center">
                      <button
                        onClick={handleLikeToggle}
                        disabled={!currentUser}
                        className={`hover:text-white ${hasLiked ? "text-blue-400" : "text-gray-300"} ${!currentUser ? "opacity-50 cursor-not-allowed" : ""}`}
                      >
                        <div className="flex items-center gap-1">
                          <span className="text-lg">
                            {hasLiked ? <AiFillLike /> : <AiOutlineLike />}
                          </span>
                          {likesCount}
                        </div>
                      </button>
                      <button
                        onClick={() => setShowComments(!showComments)}
                        className="hover:text-white"
                      >
                        <div className="flex items-center gap-1">
                          <span className="text-base">
                            <FaRegComment />
                          </span>
                          {commentsCount}
                        </div>
                      </button>
                      <div className="flex items-center gap-1 text-gray-400">
                        <span>{viewsCount} views</span>
                      </div>
                    </div>
                  </div>
                  <AttachmentSection attachmentData={post.attachment} />
                </div>

                {/* Comments Section - Always visible like forums */}
                <div className="bg-zinc-900 px-8 text-sm pl-24">
                  <CommentsSection
                    postId={postId}
                    isVisible={true}
                    onCommentCountChange={handleCommentCountChange}
                  />
                </div>
              </div>
            </div>

            {/* Sticky Comment Input at Bottom - Always visible like forums */}
            {currentUser && post && (
              <div className="bg-zinc-900 px-3 py-2 border-t border-white/10 sticky bottom-0 z-10">
                <CommentInput
                  onSubmit={handleCommentSubmit}
                  submitting={submittingComment}
                  placeholder="Add a comment..."
                />
              </div>
            )}
        </div>
      )}

      {/* Modals */}
      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeletePost}
        title="Delete Post"
        message="Are you sure you want to delete this post? This action cannot be undone."
      />

      <ReportDialog
        isOpen={reportDialogOpen}
        onClose={() => setReportDialogOpen(false)}
        title={reportDialogProps.title}
        message={reportDialogProps.message}
        type={reportDialogProps.type}
      />
    </>
  );
}