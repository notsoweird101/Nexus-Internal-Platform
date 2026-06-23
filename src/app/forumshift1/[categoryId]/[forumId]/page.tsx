"use client";

import React from "react";
import { use } from "react";
import ForumPage from "./ForumPage";
import { ForumPageSkeleton } from "../../_components/Upload/ForumPageSkeleton";

interface PageProps {
  params: Promise<{ 
    categoryId: string; 
    forumId: string; 
  }>;
}

export default function ForumPageWrapper({ params }: PageProps) {
  const { categoryId, forumId } = use(params);
  
  return (
    <main className="flex-1 bg-zinc-900/70 overflow-y-auto text-white">
      {categoryId && forumId ? (
        <ForumPage categoryId={categoryId} forumId={forumId} />
      ) : (
        <ForumPageSkeleton />
      )}
    </main>
  );
}
