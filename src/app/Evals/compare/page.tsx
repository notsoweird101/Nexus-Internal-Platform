"use client";

import React from "react";
import PageHeader from "../_components/PageHeader";
import ComparisonPage from "../_pages/ComparisonPage";

export default function ComparePage() {
  return (
    <>
    <PageHeader 
        title="Evaluation Comparison"
      />
      <div className="flex-1 p-6 relative top-[11vh]">
      
      <ComparisonPage />
    </div>
    </>
  );
}
