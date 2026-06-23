// app/forumshift1/page.tsx
"use client";
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import ForumsContent from './_components/Forums_section/ForumsContent';
import ForumPage from './[categoryId]/[forumId]/ForumPage';
import { ForumPageSkeleton } from './_components/Upload/ForumPageSkeleton';
import Loading from './loading';

function ForumShiftContent() {
  const searchParams = useSearchParams();
  const categoryId = searchParams.get('category_id');
  const forumId = searchParams.get('forum_id');
  const postId = searchParams.get('post_id');

  // If we have category and forum IDs, show the forum page
  if (categoryId && forumId) {
    return <ForumPage categoryId={categoryId} forumId={forumId} postId={postId} />;
  }

  // Otherwise show the forums list
  return <ForumsContent />;
}

export default function ForumsHome() {
  return (
    <Suspense fallback={<Loading />}>
      <ForumShiftContent />
    </Suspense>
  );
}
