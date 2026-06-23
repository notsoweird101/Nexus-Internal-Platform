import React from "react";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forums",  // Changed from "General Agents"
  description: "Discussion forums — Nexus",
  icons: {
    icon: "/vector.png",  // Changed from "/square-logo.png"
  },
};

export default function ForumLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="w-full h-[92vh] w-screen overflow-hidden bg-zinc-950/50">
      {children}
    </div>
  );
}
