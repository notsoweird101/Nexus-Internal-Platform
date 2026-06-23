// /app/layout.tsx (or your homepage layout file)
import React from "react";
import { Metadata } from "next";
import QueryProvider from "./QueryProvider"; // Adjust path as needed
import { EvalProvider } from "../Evals/_context/EvalContext"; // Add this import
import "../styles/globals.css"; 

export const metadata: Metadata = {
  title: "Nexus",
  description: "Home",
  icons: {
    icon: '/vector.png',
  },
};

export default function HomeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="w-screen h-[92vh] w-[100vw]">
      <QueryProvider>
        <EvalProvider enableCache={true}>
          {children}
        </EvalProvider>
      </QueryProvider>
    </div>
  );
}
