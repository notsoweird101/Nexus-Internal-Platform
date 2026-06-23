// app/components/PersistentHeaderWrapper.tsx
"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import Header from "./Header/Header";

export default function PersistentHeaderWrapper() {
  const pathname = usePathname();
  
  // ✅ DETERMINE: Should header be visible on current route
  const showHeader = useMemo(() => {
    const disableNavbarPath = ["/", "/register"];
    return !disableNavbarPath.includes(pathname);
  }, [pathname]);

  // ✅ ALWAYS RENDER: Header stays mounted, just hide/show with CSS
  return (
    <div className={`fixed top-0 left-0 right-0 z-50 transition-transform duration-300 ${
      showHeader ? 'translate-y-0' : '-translate-y-full'
    }`}>
      <Header />
    </div>
  );
}
