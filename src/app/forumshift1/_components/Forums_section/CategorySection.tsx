import { motion, AnimatePresence } from 'framer-motion';
import { IconRenderer } from '../IconRenderer';
import Link from 'next/link';
import { useUserMeta } from '../../../hooks/usePermissions';
import type { Category, Forum } from '../../_types/forums';

interface CategorySectionProps {
  cat: Category;
  idx: number;
}

const AccessLevelBadge = ({ accessLevel }: { accessLevel: string }) => {
  const badges = {
    'public': { label: 'Public', color: 'bg-emerald-600/20 text-emerald-300 border-emerald-600/30' },
    'tl-only': { label: 'TL Only', color: 'bg-amber-600/20 text-amber-300 border-amber-600/30' },
    'admin-only': { label: 'Admin Only', color: 'bg-red-600/20 text-red-300 border-red-600/30' }
  };

  const badge = badges[accessLevel as keyof typeof badges] || badges['public'];

  return (
    <span className={`px-2 py-1 text-xs font-medium rounded-full border ${badge.color}`}>
      {badge.label}
    </span>
  );
};

export function CategorySection({ cat, idx }: CategorySectionProps) {
  const { isAdmin } = useUserMeta();
  const forumCount = Object.keys(cat.forums || {}).length;

  return (
    <motion.div
      className={`border-b border-zinc-700/50 bg-zinc-900/20 hover:bg-zinc-800/20 transition-all duration-300 ${
        idx > 0 ? "border-t border-zinc-700/50" : ""
      }`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.6, delay: idx * 0.1 }}
    >
      <div className="p-6 lg:p-8">
        {/* Category Header */}
        <motion.div
          className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: idx * 0.1 + 0.2 }}
        >
          <div className="flex items-center gap-4">
            {/* Category Icon */}
            <motion.div
              whileHover={{ scale: 1.1, rotate: 5 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="flex-shrink-0 bg-zinc-700/80 p-3 rounded-xl border border-zinc-600/60 shadow-lg hover:border-zinc-500/70"
            >
              {cat.icon ? (
                <IconRenderer config={cat.icon} />
              ) : (
                <span className="text-2xl text-zinc-300">📁</span>
              )}
            </motion.div>

            <div>
              <div className="flex items-center gap-3 mb-1">
                <h2 className="font-semibold text-xl lg:text-2xl text-zinc-100">
                  {cat.displayName || cat.categoryName}
                </h2>
                {cat.accessLevel && (
                  <AccessLevelBadge accessLevel={cat.accessLevel} />
                )}
              </div>
              {cat.description && (
                <p className="text-sm text-zinc-400 max-w-md">
                  {cat.description}
                </p>
              )}
            </div>
          </div>

          {/* Category Stats */}
          <div className="flex items-center gap-4 text-xs text-zinc-500">
            <span>{forumCount} forum{forumCount !== 1 ? 's' : ''}</span>
            {cat.stats?.totalPosts > 0 && (
              <>
                <span>•</span>
                <span>{cat.stats.totalPosts} posts</span>
              </>
            )}
          </div>
        </motion.div>

        {/* Forums Grid or Empty State */}
        {forumCount === 0 ? (
          <motion.div
            className="text-center py-16 text-zinc-500"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: idx * 0.1 + 0.4 }}
          >
            <div className="text-6xl mb-4 opacity-30">💬</div>
            <h3 className="text-lg font-medium text-zinc-400 mb-2">No forums yet</h3>
            <p className="text-sm max-w-md mx-auto">
              {isAdmin 
                ? "Create the first forum in this category using the + button in the bottom right." 
                : "This category doesn't have any forums yet. Check back later!"}
            </p>
          </motion.div>
        ) : (
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: idx * 0.1 + 0.4 }}
          >
            <AnimatePresence>
              {Object.entries(cat.forums || {})
                .sort(([, a], [, b]) => (a.order || 0) - (b.order || 0))
                .map(([forumKey, forum], forumIndex) => (
                  <motion.div
                    key={forumKey}
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: -20 }}
                    transition={{
                      duration: 0.5,
                      delay: idx * 0.1 + forumIndex * 0.05,
                      type: "spring",
                      stiffness: 300,
                      damping: 25,
                    }}
                    whileHover={{
                      scale: 1.02,
                      y: -5,
                      transition: { duration: 0.2 },
                    }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Link
                      href={`/forumshift1?category_id=${cat.categoryId}&forum_id=${forumKey}`}
                      className="group flex flex-col gap-4 p-6 bg-zinc-950/30 border border-zinc-700/60 rounded-lg hover:bg-zinc-900/90 transition-all duration-300 hover:shadow-lg hover:shadow-zinc-900/30 hover:border-zinc-600/70 cursor-pointer h-full"
                    >
                      <div className="flex items-start gap-4">
                        {/* Forum Icon */}
                        <motion.div
                          whileHover={{ scale: 1.1, rotate: 10 }}
                          transition={{ type: "spring", stiffness: 400, damping: 25 }}
                          className="flex-shrink-0 bg-zinc-800/80 p-3 rounded-lg border border-zinc-700/50 group-hover:border-zinc-600/60 transition-all duration-300 shadow-sm"
                        >
                          {forum.icon ? (
                            <IconRenderer config={forum.icon} className="text-zinc-200 group-hover:text-zinc-100 transition-colors" />
                          ) : (
                            <span className="text-zinc-200 group-hover:text-zinc-100 transition-colors text-xl">
                              💬
                            </span>
                          )}
                        </motion.div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-base text-zinc-100 group-hover:text-white transition-colors truncate">
                              {forum.title}
                            </h3>
                            {forum.accessLevel && forum.accessLevel !== 'public' && (
                              <AccessLevelBadge accessLevel={forum.accessLevel} />
                            )}
                          </div>
                          <p className="text-sm text-zinc-400 group-hover:text-zinc-300 transition-colors line-clamp-2">
                            {forum.description || "Join the discussion"}
                          </p>
                        </div>
                      </div>

                      {/* Forum Stats */}
                      <div className="flex items-center justify-between text-xs text-zinc-500 pt-2 border-t border-zinc-800/50">
                        <span>{forum.stats?.postsCount || 0} posts</span>
                        {forum.requiresModeration && (
                          <span className="px-2 py-1 bg-amber-600/20 text-amber-300 rounded-full">
                            Moderated
                          </span>
                        )}
                      </div>
                    </Link>
                  </motion.div>
                ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
