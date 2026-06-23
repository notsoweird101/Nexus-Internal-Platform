'use client';



export default function HomeLoading() {
  return (
    <>
      <style jsx global>{`
        .glass-panel {
          background: rgba(39, 39, 42, 0.4);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          border: 1px solid rgba(161, 161, 170, 0.3);
        }
      `}</style>

      <div
        className="min-h-screen bg-zinc-950/50 floating-particles flex flex-col"
        style={{
          height: '100vh',
          overflow: 'auto',
          overscrollBehavior: 'none',
        }}
      >
        <div className="flex-1 container mx-auto">
          <div className="container mx-auto px-6 py-8 pb-24 min-h-[calc(100vh)]">
            {/* Header - Centered */}
            <div
              className="mb-6 text-center"


            >
              <h1 className="text-3xl font-bold text-white mb-2">
                <span className="inline-block w-40 h-8 bg-zinc-700/20 rounded-lg animate-pulse"></span>
              </h1>
            </div>

            {/* Mission Statement Skeleton */}
            <div
              className="mb-6 bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl"

            >
              <div className="p-6">
                <div className="text-center mb-6">
                  <div className="w-44 h-6 mx-auto mb-2 bg-zinc-700/30 rounded-lg animate-pulse"></div>
                  <div className="h-4 mx-auto w-96 max-w-full bg-zinc-700/20 rounded-lg animate-pulse"></div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[...Array(3)].map((_, ix) => (
                    <div
                      className="p-6 h-full border border-white/10 rounded-xl bg-zinc-800/50"
                      key={ix}
                    >
                      <div className="w-12 h-12 bg-zinc-700/50 rounded-lg mx-auto mb-3 animate-pulse"></div>
                      <div className="h-5 bg-zinc-700/40 rounded mx-auto mb-2 animate-pulse w-3/4"></div>
                      <div className="space-y-2">
                        <div className="h-3 bg-zinc-700/20 rounded animate-pulse"></div>
                        <div className="h-3 bg-zinc-700/20 rounded w-10/12 mx-auto animate-pulse"></div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 text-center">
                  <div className="w-80 h-3 bg-zinc-800/20 mx-auto rounded animate-pulse"></div>
                </div>
              </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Tool Performance Analytics Skeleton */}
              <div className="lg:col-span-3 space-y-6">
                <div className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl">
                  <div className="p-6">
                    <div className="mb-6">
                      <div className="h-6 rounded-md bg-zinc-700/30 w-72 mb-4 animate-pulse"></div>
                      <div className="flex flex-wrap gap-2 mb-6">
                        {[1, 2, 3].map((_, ix) => (
                          <span
                            key={ix}
                            className="px-3 py-1 bg-zinc-700/30 rounded-full text-sm text-zinc-300 animate-pulse min-w-[80px] h-6"
                          ></span>
                        ))}
                      </div>
                    </div>
                    <div className="bg-zinc-800/20 rounded-lg p-6 mb-6 min-h-[250px] flex flex-col items-center justify-center">
                      <div className="w-3/4 h-24 bg-zinc-700/30 rounded-lg animate-pulse mb-6"></div>
                      <div className="w-2/3 h-8 bg-zinc-700/20 rounded-lg animate-pulse"></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Sidebar Skeleton */}
              <div className="lg:col-span-1 space-y-6">
                {/* Forum Updates */}
                <div className="bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl">
                  <div className="p-4">
                    <div className="flex justify-between items-center mb-4">
                      <div className="h-5 w-28 bg-zinc-700/30 rounded animate-pulse"></div>
                      <div className="h-5 w-28 bg-zinc-700/20 rounded animate-pulse"></div>
                    </div>
                    <div>
                      {[...Array(3)].map((_, i) => (
                        <div
                          key={i}
                          className="p-3 bg-zinc-800/20 rounded-lg border border-zinc-700/30 mb-3"
                        >
                          <div className="flex justify-between items-start mb-2">
                            <div className="h-4 bg-zinc-700/30 rounded animate-pulse w-2/3"></div>
                            <div className="h-5 w-12 bg-zinc-700/30 rounded animate-pulse ml-2"></div>
                          </div>
                          <div className="h-3 bg-zinc-700/30 rounded mb-2 w-3/4 animate-pulse"></div>
                          <div className="flex justify-between items-center text-xs">
                            <div className="h-3 w-20 bg-zinc-700/20 rounded animate-pulse"></div>
                            <div className="h-3 w-16 bg-zinc-700/20 rounded animate-pulse"></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Upcoming Tasks Widget */}
                <div className="p-0 bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl">
                  <div className="flex justify-between items-center px-4 py-3 border-b border-zinc-700/50 bg-zinc-800/50 rounded-t-xl">
                    <div className="h-5 w-28 bg-zinc-700/30 rounded animate-pulse"></div>
                    <div className="h-5 w-16 bg-zinc-700/20 rounded animate-pulse"></div>
                  </div>
                  <div className="py-3 border-b border-zinc-700/50 relative overflow-hidden">
                    <div className="flex items-center gap-2 w-max px-2">
                      {[...Array(5)].map((_, i) => (
                        <div
                          className="px-3 py-1.5 text-xs rounded-full bg-zinc-700/30 min-w-[48px] h-7 animate-pulse"
                          key={i}
                        ></div>
                      ))}
                    </div>
                  </div>
                  <div className="p-3 space-y-2">
                    {[...Array(5)].map((_, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 p-3 rounded-lg bg-zinc-800/20 border border-zinc-700/30 animate-pulse"
                      >
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="h-4 bg-zinc-700/40 rounded w-1/2"></div>
                            <div className="h-5 w-8 bg-zinc-700/30 rounded-full"></div>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <div className="h-3 w-24 bg-zinc-700/20 rounded"></div>
                            <div className="h-3 w-16 bg-zinc-700/20 rounded"></div>
                          </div>
                        </div>
                        <div className="w-4 h-4 bg-zinc-700/30 rounded"></div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
