import React from "react";
import SkeletonLoader from "./SkeletonLoader";

interface ChatSkeletonLoaderProps {
  count?: number;
}

const ChatSkeletonLoader: React.FC<ChatSkeletonLoaderProps> = ({ count = 5 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => {
        // Create a variety of message sizes to mimic real conversations
        const isLongMessage = index % 3 === 0;
        const isMediumMessage = index % 3 === 1;
        
        // Create alternating message blocks (new user vs same user)
        const isNewUserBlock = index === 0 || index % 2 === 0;
        
        return (
          <div 
            key={index} 
            className={`relative flex mb-2 items-start rounded-xl p-3 ${
              index % 2 === 0 ? 'opacity-90' : 'opacity-80'
            }`}
          >
            {/* Avatar placeholder or space for continuing messages */}
            {isNewUserBlock ? (
              <div className="w-10 h-10 mr-3">
                <SkeletonLoader 
                  width="w-10" 
                  height="h-10" 
                  rounded="rounded-full" 
                />
              </div>
            ) : (
              <div className="w-10 mr-3" />
            )}
            
            <div className="flex flex-col">
              {/* User info placeholders for new blocks */}
              {isNewUserBlock && (
                <>
                  <SkeletonLoader 
                    width="w-32" 
                    height="h-4" 
                    className="mb-1" 
                  />
                  <SkeletonLoader 
                    width="w-24" 
                    height="h-3" 
                    className="mb-1" 
                  />
                </>
              )}
              
              {/* Message content placeholder with variable sizes */}
              {isLongMessage && (
                <SkeletonLoader 
                  width="w-60" 
                  height="h-20" 
                  rounded="rounded-xl"
                  className="p-3" 
                />
              )}
              {isMediumMessage && (
                <SkeletonLoader 
                  width="w-full" 
                  height="h-12" 
                  rounded="rounded-xl"
                  className="p-3" 
                />
              )}
              {!isLongMessage && !isMediumMessage && (
                <SkeletonLoader 
                  width="w-full" 
                  height="h-8" 
                  rounded="rounded-xl"
                  className="p-3" 
                />
              )}
              
              {/* Reaction placeholder (randomly) */}
              {index % 4 === 0 && (
                <div className="flex gap-2 mt-1">
                  <SkeletonLoader 
                    width="w-16" 
                    height="h-6" 
                    rounded="rounded-full" 
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
};

export default ChatSkeletonLoader;