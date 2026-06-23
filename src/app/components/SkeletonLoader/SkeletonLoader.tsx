import React from "react";

interface SkeletonLoaderProps {
  width?: string;
  height?: string;
  className?: string;
  rounded?: string;
}

const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  width = "w-full",
  height = "h-4",
  className = "",
  rounded = "rounded-md",
}) => {
  return (
    <div
      className={`animate-pulse bg-zinc-700 ${width} ${height} ${rounded} ${className}`}
    ></div>
  );
};

export default SkeletonLoader;
