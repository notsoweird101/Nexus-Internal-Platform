"use client";

import { useState, useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Video,
  FileText,
  CheckCircle2,
  AlertCircle,
  Lightbulb,
  Target,
  Zap,
  Settings,
  ChevronRight
} from 'lucide-react';

export default function TrainingSidebar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeSection, setActiveSection] = useState('homepage');
  const [isLoading, setIsLoading] = useState(true);

  const sections = [
    { id: 'intro-fluxe', title: 'Introduction to Fluxe', icon: Video },
    { id: 'intro-engine', title: 'Introduction to Engine', icon: Settings },
    { id: 'guidelines', title: 'Training Guidelines', icon: Target },
    { id: 'data-population', title: 'Data Population', icon: FileText },
    { id: 'prompts', title: 'Prompts & Annotations', icon: Lightbulb },
    { id: 'prompting-basics', title: 'Prompting Basics', icon: Zap },
    { id: 'evals', title: 'Evaluations', icon: CheckCircle2 },
    { id: 'checklist', title: 'Final Checklist', icon: AlertCircle },
  ];

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 600);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const section = searchParams.get('section') || 'homepage';
    setActiveSection(section);
  }, [searchParams]);

  const handleSectionClick = (sectionId: string) => {
    setActiveSection(sectionId);
    router.push(`/training?section=${sectionId}`);
  };

  const handleHeaderClick = () => {
    setActiveSection('homepage');
    router.push('/training');
  };

  return (
    <aside className="w-[20vw] h-[92vh] bg-zinc-900/10 backdrop-blur-md border-r border-white/10 overflow-y-auto scrollbar-hide">
      <div className="p-4">
        <div className="mb-6 px-3">
          <button
            onClick={handleHeaderClick}
            className="text-sm font-semibold text-zinc-400 uppercase tracking-wide hover:text-zinc-300 transition-colors"
          >
            Training Modules
          </button>
        </div>

        <nav className="space-y-1">
          {isLoading ? (
            <>
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="px-4 py-3 rounded-lg bg-zinc-800/30 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="w-5 h-5 bg-zinc-700/50 rounded"></div>
                    <div className="h-4 bg-zinc-700/50 rounded flex-1"></div>
                  </div>
                </div>
              ))}
            </>
          ) : (
            sections.map((section) => {
              const Icon = section.icon;
              const isActive = activeSection === section.id;

              return (
                <motion.button
                  key={section.id}
                  onClick={() => handleSectionClick(section.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                    isActive
                      ? 'bg-zinc-800/50 text-white'
                      : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-white'
                  }`}
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  <span className="text-sm font-medium text-left flex-1">{section.title}</span>
                  {isActive && (
                    <ChevronRight className="w-4 h-4 ml-auto" />
                  )}
                </motion.button>
              );
            })
          )}
        </nav>
      </div>
    </aside>
  );
}
