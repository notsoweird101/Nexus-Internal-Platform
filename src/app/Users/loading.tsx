"use client";
import { motion } from "framer-motion";

const TableSkeleton = () => {
  return (
    <tbody>
      {[...Array(20)].map((_, index) => (
        <tr
          key={index}
          className="border-b border-zinc-700/30 hover:bg-zinc-700/20 transition-all duration-300"
        >
          <td className="px-6 py-2 whitespace-nowrap">
            <div className="h-4 bg-zinc-700/50 rounded animate-pulse w-full max-w-[200px]"></div>
          </td>
          <td className="px-6 py-2 whitespace-nowrap">
            <div className="h-4 bg-zinc-700/50 rounded animate-pulse w-32"></div>
          </td>
          <td className="px-6 py-2 whitespace-nowrap">
            <div className="h-6 bg-zinc-700/50 rounded-full animate-pulse w-16"></div>
          </td>
          <td className="px-6 py-2 whitespace-nowrap">
            <div className="w-48">
              <div className="h-8 bg-zinc-700/50 rounded-lg animate-pulse"></div>
            </div>
          </td>
          <td className="px-6 py-2 whitespace-nowrap text-right">
            <div className="h-8 w-8 bg-zinc-700/50 rounded-lg animate-pulse ml-auto"></div>
          </td>
        </tr>
      ))}
    </tbody>
  );
};

export default function Loading() {
  return (
    <>
      <style jsx global>{`
        .glass-panel {
          background: rgba(39, 39, 42, 0.4);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          border: 1px solid rgba(161, 161, 170, 0.3);
        }

        .glass-panel-dark {
          background: rgba(24, 24, 27, 0.5);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(161, 161, 170, 0.2);
        }

        .floating-particles::before {
          content: "";
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-image: radial-gradient(
              circle at 20% 80%,
              rgba(161, 161, 170, 0.1) 0%,
              transparent 50%
            ),
            radial-gradient(
              circle at 80% 20%,
              rgba(161, 161, 170, 0.1) 0%,
              transparent 50%
            ),
            radial-gradient(
              circle at 40% 40%,
              rgba(161, 161, 170, 0.05) 0%,
              transparent 50%
            );
          pointer-events: none;
          z-index: -1;
        }

        .responsive-table-container {
          display: flex;
          flex-direction: column;
          min-height: 400px;
          overflow: hidden;
          border-radius: 0.5rem;
        }

        .hidden-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }

        .hidden-scrollbar::-webkit-scrollbar {
          display: none;
          width: 0;
          height: 0;
        }
      `}</style>

      <div className="min-h-screen backdrop-blur-md floating-particles">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          {/* Invite Section Skeleton */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="backdrop-blur-3xl bg-zinc-900/50 rounded-xl shadow-2xl border border-zinc-700/30 p-4 mb-6"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="h-6 w-32 bg-zinc-700/50 rounded animate-pulse"></div>
              <div className="flex gap-1">
                <div className="h-6 w-12 bg-zinc-700/50 rounded animate-pulse"></div>
                <div className="h-6 w-12 bg-zinc-700/50 rounded animate-pulse"></div>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="flex-1 h-10 bg-zinc-700/50 rounded animate-pulse"></div>
              <div className="w-40 h-10 bg-zinc-700/50 rounded animate-pulse"></div>
              <div className="w-24 h-10 bg-zinc-700/50 rounded animate-pulse"></div>
            </div>
          </motion.div>

          {/* Table Container Skeleton */}
          <div className="responsive-table-container" style={{ height: "600px" }}>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="backdrop-blur-3xl bg-zinc-900/50 rounded-xl shadow-2xl border border-zinc-700/30 overflow-hidden h-full flex flex-col"
            >
              {/* Table Header Skeleton */}
              <div className="px-6 py-5 border-b border-zinc-700/30 bg-zinc-800/20 flex-shrink-0">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="h-6 w-32 bg-zinc-700/50 rounded animate-pulse"></div>
                    <div className="h-6 w-6 bg-zinc-700/50 rounded animate-pulse"></div>
                  </div>
                  <div className="h-12 w-64 bg-zinc-700/50 rounded-lg animate-pulse"></div>
                </div>
              </div>

              {/* Table Body Skeleton */}
              <div className="flex-1 overflow-hidden">
                <div className="h-full overflow-y-auto hidden-scrollbar">
                  <table className="w-full divide-y divide-zinc-700/30">
                    <thead className="bg-zinc-800/95 sticky top-0">
                      <tr>
                        <th className="px-6 py-2 text-left">
                          <div className="h-4 w-16 bg-zinc-700/50 rounded animate-pulse"></div>
                        </th>
                        <th className="px-6 py-2 text-left">
                          <div className="h-4 w-16 bg-zinc-700/50 rounded animate-pulse"></div>
                        </th>
                        <th className="px-6 py-2 text-left">
                          <div className="h-4 w-16 bg-zinc-700/50 rounded animate-pulse"></div>
                        </th>
                        <th className="px-6 py-2 text-left">
                          <div className="h-4 w-16 bg-zinc-700/50 rounded animate-pulse"></div>
                        </th>
                        <th className="px-6 py-2 text-right">
                          <div className="h-4 w-16 bg-zinc-700/50 rounded animate-pulse ml-auto"></div>
                        </th>
                      </tr>
                    </thead>
                    <TableSkeleton />
                  </table>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </>
  );
}
