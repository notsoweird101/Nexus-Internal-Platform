export const ForumPageSkeleton = () => {
    return (
      <div className="h-[85vh] overflow-hidden text-white flex font-manrope">
        <div className="flex flex-1 flex-col">
          {/* Forum Header Skeleton */}
          <div className="bg-zinc-900/70 py-4 pt-8 px-8 shadow-sm flex justify-between items-center h-[16vh]">
            <div className="w-full max-w-[90%]">
              <div className="h-10 bg-zinc-700 w-2/3 rounded-md animate-pulse mb-3"></div>
              <div className="h-6 bg-zinc-700 w-4/5 rounded-md animate-pulse"></div>
            </div>
            <div className="bg-zinc-700 h-12 w-12 rounded-full animate-pulse"></div>
          </div>
  
          {/* Search and Filter Skeleton */}
          <div className="flex flex-col justify-end items-end gap-2 border-b border-zinc-700 px-4 py-2 bg-zinc-900/70 pl-7">
            <div className="mt-1 flex items-center gap-3 w-full justify-end relative">
              <div className="w-36 h-9 bg-zinc-800 rounded-full animate-pulse"></div>
              <div className="w-10 h-9 bg-zinc-800 rounded-md animate-pulse"></div>
              <div className="w-32 h-9 bg-zinc-800 rounded-md animate-pulse"></div>
            </div>
          </div>
  
          {/* Posts Skeleton */}
          <main className="flex-1 flex flex-col overflow-y-auto">
            <div className="flex-1 overflow-y-auto px-4">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="border-b border-zinc-600 px-4 py-6 flex justify-between items-start">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 bg-zinc-700 rounded-full animate-pulse"></div>
                    <div className="flex flex-col">
                      <div className="h-5 bg-zinc-700 w-40 rounded-md animate-pulse mb-2"></div>
                      <div className="h-3 bg-zinc-700 w-32 rounded-md animate-pulse"></div>
                    </div>
                  </div>
                  <div className="flex gap-8 text-sm text-zinc-400 mt-1 md:mt-0 ml-4 md:ml-0 pr-12">
                    <div className="text-center w-12">
                      <div className="h-4 bg-zinc-700 w-8 rounded-md animate-pulse mx-auto mb-1"></div>
                      <div className="h-3 bg-zinc-700 w-12 rounded-md animate-pulse"></div>
                    </div>
                    <div className="text-center w-12">
                      <div className="h-4 bg-zinc-700 w-8 rounded-md animate-pulse mx-auto mb-1"></div>
                      <div className="h-3 bg-zinc-700 w-12 rounded-md animate-pulse"></div>
                    </div>
                    <div className="text-center w-12">
                      <div className="h-4 bg-zinc-700 w-8 rounded-md animate-pulse mx-auto mb-1"></div>
                      <div className="h-3 bg-zinc-700 w-12 rounded-md animate-pulse"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </main>
        </div>
      </div>
    );
  };
  