"use client";

import React from "react";
import { ForumsProviders } from "../_providers/ForumsProviders";
import ScheduledPostsChecker from '../_components/Posts/ScheduledPostsChecker';

export default function CategoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ForumsProviders>
      <div className="min-h-screen overflow-auto w-full">
        <div className="flex h-[92vh] overflow-hidden">
          <ScheduledPostsChecker />
          {children}
        </div>
      </div>
    </ForumsProviders>
  );
}
