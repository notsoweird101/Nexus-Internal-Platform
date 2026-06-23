// app/forumshift/_components/SkeletonLoading.tsx
export const SkeletonLoading = () => (
  <div className="w-full pt-8 px-4 md:px-10 animate-pulse text-zinc-500">
    {Array.from({length:4}).map((_,i)=>(
      <div key={i} className="mb-8 border border-zinc-800 rounded-lg">
        <div className="h-10 bg-zinc-800/60" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
          {Array.from({length:6}).map((_,j)=>(
            <div key={j} className="h-24 bg-zinc-800 rounded"/>
          ))}
        </div>
      </div>
    ))}
  </div>
);


