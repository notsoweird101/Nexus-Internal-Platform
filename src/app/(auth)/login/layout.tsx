import React from "react";
import type { Metadata } from "next";
import { AuthProvider } from "@/app/context/AuthContext";

export const metadata: Metadata = {
  title: "Nexus",
  description: "Sign in to Nexus",
  icons: {
    icon: "/square-logo.png",
  },
};


export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (

        <AuthProvider>
          <div>{children}</div>
        </AuthProvider>
  );
}
