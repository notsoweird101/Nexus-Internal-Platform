import React from "react";
import SkeletonLoader from "./SkeletonLoader";

const ChannelListSkeletonLoader: React.FC = () => {
  // Generate 2-4 random categories with 2-5 channels each
  const categories = Array.from({ length: 3 }).map((_, i) => ({
    name: `category-${i}`,
    channelCount: Math.floor(Math.random() * 3) + 2 // 2-5 channels
  }));

  return (
    <div style={{ padding: "1.5vh", height: "85.1vh" }}>
      {categories.map((category, categoryIndex) => (
        <div key={categoryIndex} className="mb-4">
          {/* Category name */}
          <SkeletonLoader 
            width="w-32" 
            height="h-4" 
            className="mb-2" 
          />
          
          {/* Channels */}
          {Array.from({ length: category.channelCount }).map((_, channelIndex) => (
            <div 
              key={channelIndex} 
              className="flex justify-between items-center mb-2 px-2 py-1 rounded-md"
            >
              <div className="flex items-center gap-2">
                {/* Channel icon */}
                <SkeletonLoader 
                  width="w-4" 
                  height="h-4" 
                  rounded="rounded-full" 
                />
                
                {/* Channel name */}
                <SkeletonLoader 
                  width={`w-${Math.floor(Math.random() * 16) + 20}`} 
                  height="h-4" 
                />
              </div>
              
              {/* Optional invite button space */}
              <div className="w-[42px] h-4"></div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};

export default ChannelListSkeletonLoader;