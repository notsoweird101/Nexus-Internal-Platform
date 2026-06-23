"use client";

import { ReactNode, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ForumsProviders } from "./_providers/ForumsProviders";
import ForumSidebar from "./_components/Forums_section/forumSidebar"
import ScheduledPostsChecker from "./_components/Posts/ScheduledPostsChecker";

function LayoutContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isHomePage = pathname === "/forumshift1" || pathname === "/forumshift1/";
  const isForumPage = pathname.includes("/forumshift1/") && !isHomePage;
  const isForumWithParams = pathname === "/forumshift1" &&
    searchParams.has('category_id') && searchParams.has('forum_id');

  // Show sidebar on forum pages and post pages (when viewing specific forum or post)
  const showSidebar = isForumPage || isForumWithParams;

  return (
    <div className="flex h-[92vh] w-screen overflow-hidden bg-zinc-950/70 text-zinc-200">
      {/* Sidebar on forum/post pages only, NOT on homepage */}
      {showSidebar && <ForumSidebar />}

      <main className="flex-1 h-full overflow-y-auto relative">
        <ScheduledPostsChecker />
        {children}
      </main>
    </div>
  );
}

export default function ForumLayout({ children }: { children: ReactNode }) {
  return (
    <ForumsProviders>
      <Suspense fallback={
        <div className="flex h-[92vh] w-screen overflow-hidden bg-zinc-950/70 text-zinc-200">
          <main className="flex-1 h-full overflow-y-auto relative">
            {children}
          </main>
        </div>
      }>
        <LayoutContent>{children}</LayoutContent>
      </Suspense>
    </ForumsProviders>
  );
}
