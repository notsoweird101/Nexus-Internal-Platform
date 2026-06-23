// app/forumshift/_components/ForumCard.tsx
import Link from 'next/link';
import { motion } from 'framer-motion';
import { IconRenderer } from '../IconRenderer';
import type { Forum } from '../../_types/forums';

export function ForumCard({ f, categoryId }:{ f:Forum; categoryId:string }) {
  const url = `/forumshift1?category_id=${categoryId}&forum_id=${f.id}`;
  const icon = f.icon ? <IconRenderer config={f.icon}/> : null;

  return (
    <motion.div
      initial={{opacity:0,scale:0.9,y:20}}
      animate={{opacity:1,scale:1,y:0}}
      whileHover={{scale:1.02,y:-4}}
      transition={{type:'spring',stiffness:300,damping:25}}
    >
      <Link
        href={url}
        className="group flex items-center gap-6 p-6 bg-zinc-950/30 border border-zinc-700/60 rounded-lg hover:bg-zinc-900/90 transition"
      >
        <div className="p-4 bg-zinc-800/70 rounded-lg border border-zinc-700 group-hover:border-zinc-500">
          {icon}
        </div>
        <div>
          <h3 className="font-semibold text-zinc-100">{f.title}</h3>
          <p className="text-sm text-zinc-400 line-clamp-2">{f.description}</p>
        </div>
      </Link>
    </motion.div>
  );
}
