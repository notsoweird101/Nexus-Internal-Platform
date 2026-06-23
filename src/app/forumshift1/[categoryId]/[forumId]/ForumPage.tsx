"use client";

import React, { useEffect, useRef, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLenisContainer } from "@/app/hooks/useLenis";
import { useForumQuery } from "../../_queries/useForumQuery";
import { useForumPostsQuery } from "../../_queries/useForumPostsQuery";
import { useForumPermissions, useUserMeta } from "../../../hooks/usePermissions";
import { useForumUIStore } from "../../_stores/forumUIStore";
import { ForumHeader } from "../../_components/Forums_section/ForumHeader";
import { PostsList } from "../../_components/Posts/PostsList";
import { ModerationModal } from "../../_components/ModerationModal"; // You'll need to create this
import { ForumPageSkeleton } from "../../_components/Upload/ForumPageSkeleton";
import PostModal from "../../_components/Posts/postModal";
import NotFound from "@/app/not-found";
import { canModeratePost } from "../../_types/posts";
import PostDetailView from "./[postId]/PostDetailView";

interface ForumPageProps {
  categoryId: string;
  forumId: string;
  postId?: string | null;
}

export default function ForumPage({ categoryId, forumId, postId }: ForumPageProps) {
  // Data queries
  const {
    data: forum,
    isLoading: forumLoading,
    isError: forumError,
  } = useForumQuery(categoryId, forumId);

  // UI stores
  const {
    isPostModalOpen,
    setPostModalOpen,
    searchQuery,
    setSearchQuery,
  } = useForumUIStore();

  // User permissions
  const { canModerate } = useForumPermissions();
  const { userType, isAdmin } = useUserMeta();

  // Local state for moderation modal
  const [showModerationModal, setShowModerationModal] = useState(false);

  // ✅ Always fetch published posts (no filter switching)
  const {
    data: posts,
    isLoading: postsLoading,
    isError: postsError,
    isEmpty
  } = useForumPostsQuery({
    categoryId,
    forumId,
    filter: 'published', // Always show published posts
    sort: 'newest'
  });

  // Lenis smooth-scroll
  const forumRef = useRef<HTMLDivElement>(null);
  useLenisContainer(forumRef.current);

  // Filter posts by search query
  const filteredPosts = useMemo(() => {
    if (!posts || !searchQuery.trim()) return posts || [];
    
    const query = searchQuery.toLowerCase();
    return posts.filter(post => 
      post.title.toLowerCase().includes(query) ||
      post.description.toLowerCase().includes(query) ||
      post.authorName.toLowerCase().includes(query) ||
      post.tags?.some(tag => tag.toLowerCase().includes(query))
    );
  }, [posts, searchQuery]);

  // Handle create post
  const handleCreatePost = () => {
    setPostModalOpen(true);
  };

  // Handle clear search
  const handleClearSearch = () => {
    setSearchQuery('');
  };

  // Handle show pending review
  const handleShowPendingReview = () => {
    setShowModerationModal(true);
  };

  // Debug logging
  useEffect(() => {
    console.log('🔄 ForumPage - Posts data update:', {
      postsCount: posts?.length || 0,
      filteredCount: filteredPosts?.length || 0,
      searchQuery,
      isLoading: postsLoading,
      isEmpty
    });
  }, [posts, filteredPosts, searchQuery, postsLoading, isEmpty]);

  // Error handling
  if (forumError || postsError) {
    console.error('ForumPage error:', { forumError, postsError });
    return <NotFound isForum={false} />;
  }

  // Loading state
  if (forumLoading) {
    return <ForumPageSkeleton />;
  }

  // If postId is provided, show the post detail view
  if (postId) {
    return (
      <PostDetailView
        categoryId={categoryId}
        forumId={forumId}
        postId={postId}
      />
    );
  }

  return (
    <>
      {/* Forum Header - Fixed */}
      <ForumHeader
        forum={forum || null}
        categoryId={categoryId}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onCreatePost={handleCreatePost}
        onShowPendingReview={canModerate ? handleShowPendingReview : undefined}
        onShowForumSettings={() => {
          // TODO: Implement forum settings modal
          console.log('Opening forum settings...');
        }}
        isLoading={postsLoading}
      />

      {/* Posts content */}
      <main className="flex-1 overflow-y-auto pt-[120px]" ref={forumRef}>
        <PostsList
          posts={filteredPosts || []}
          categoryId={categoryId}
          forumId={forumId}
          currentFilter="published" // Always published
          searchQuery={searchQuery}
          onCreatePost={handleCreatePost}
          onClearSearch={handleClearSearch}
          canCreatePost={true}
          isLoading={postsLoading}
        />
      </main>

      {/* Post Creation Modal */}
      <PostModal isOpen={isPostModalOpen} setIsOpen={setPostModalOpen} />

      {/* Moderation Modal (for pending posts) */}
      {showModerationModal && (
        <ModerationModal
          isOpen={showModerationModal}
          setIsOpen={setShowModerationModal}
          categoryId={categoryId}
          forumId={forumId}
        />
      )}
    </>
  );
}
