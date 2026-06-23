"use client";

import React, { use } from "react";
import PostDetailView from "./PostDetailView";
import { ForumPageSkeleton } from "../../../_components/Upload/ForumPageSkeleton";

interface PageProps {
  params: Promise<{
    categoryId: string;
    forumId: string;
    postId: string;
  }>;
}

export default function PostPageWrapper({ params }: PageProps) {
  const { categoryId, forumId, postId } = use(params);

  return categoryId && forumId && postId ? (
    <PostDetailView
      categoryId={categoryId}
      forumId={forumId}
      postId={postId}
    />
  ) : (
    <ForumPageSkeleton />
  );
}