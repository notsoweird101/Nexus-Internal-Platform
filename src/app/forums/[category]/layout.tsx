"use client"
import ForumSidebar from "@/app/components/ForumSIdebar/forumSidebar";

import React, { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import ScheduledPostsChecker from '../Components/ScheduledPostsChecker';

export default function CategoryLayout({
    children,
}: {
    children: React.ReactNode;
}) {

  const prevPathRef = useRef<string | null>(null);
  const pathname = usePathname();
  
  // Create a ref to store the sidebar element
  const sidebarRef = useRef<React.ReactElement | null>(null);
  
  // Only re-render the sidebar if we're navigating to a different category
  useEffect(() => {
    const pathParts = pathname?.split('/') || [];
    const categoryPath = pathParts.slice(0, 3).join('/');
    
    // If this is the first render or we've changed categories
    if (!prevPathRef.current || !prevPathRef.current.startsWith(categoryPath)) {
      // Store the sidebar element
      sidebarRef.current = <ForumSidebar />;
    }
    
    prevPathRef.current = pathname;
  }, [pathname]);
  
  return (
    <div className="min-h-screen overflow-auto w-full">


      <div className="flex h-[94vh] overflow-hidden">
        {/* Use the memoized sidebar */}
        {sidebarRef.current || <ForumSidebar />}
        <ScheduledPostsChecker />
        {children}
      </div>
    </div>
  );
}