import React from "react";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-4 fixed left-0 bottom-0 px-6 py-4 text-center bg-black/15 w-screen border-t border-white/10 h-[6vh] z-[51] backdrop-blur-sm" data-testid="footer">
      <div className="flex justify-start text-xs text-zinc-500">
        © Nexus 2025
      </div>
    </footer>

  );
}