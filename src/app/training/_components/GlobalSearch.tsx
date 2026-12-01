'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, BookOpen, FileText, Hash } from 'lucide-react';

interface SearchResult {
  type: 'module' | 'heading';
  moduleId: string;
  moduleName: string;
  headingId?: string;
  headingTitle?: string;
  url: string;
  matchReason: string;
}

interface GlobalSearchProps {
  onClose: () => void;
  placeholder?: string;
  className?: string;
}

// Training data structure
const trainingModules = [
  { id: 'intro-fluxe', name: 'Introduction to Fluxe' },
  { id: 'intro-engine', name: 'Introduction to Engine' },
  { id: 'guidelines', name: 'Training Guidelines' },
  { id: 'data-population', name: 'Data Population' },
  { id: 'prompts', name: 'Prompts & Annotations' },
  { id: 'prompting-basics', name: 'Prompting Basics' },
  { id: 'evals', name: 'Evaluations' },
  { id: 'checklist', name: 'Final Checklist' },
];

// Complete headings map extracted from all training sections
const headingsMap: Record<string, { id: string; title: string }[]> = {
  homepage: [
    { id: 'our-mission', title: 'Our Mission' },
    { id: 'who-we-are', title: 'Who We Are' },
    { id: 'your-role-as-an-agent-trainer', title: 'Your Role as an Agent Trainer' },
    { id: 'the-training-process-an-overview', title: 'The Training Process: An Overview' },
    { id: '1-data-collection-with-fluxe', title: '1. Data Collection with Fluxe' },
    { id: '2-review-and-refinement-with-engine', title: '2. Review and Refinement with Engine' },
    { id: '3-continuous-improvement', title: '3. Continuous Improvement' },
    { id: 'key-principles-for-effective-training', title: 'Key Principles for Effective Training' },
    { id: 'getting-started', title: 'Getting Started' },
  ],
  'intro-fluxe': [
    { id: 'what-is-fluxe-', title: 'What is Fluxe?' },
    { id: 'installation-guide', title: 'Installation Guide' },
    { id: 'download-and-setup', title: 'Download and Setup' },
    { id: 'troubleshooting-installation', title: 'Troubleshooting Installation' },
    { id: 'fluxe-interface', title: 'Fluxe Interface' },
    { id: 'locating-fluxe', title: 'Locating Fluxe' },
    { id: 'using-fluxe-step-by-step', title: 'Using Fluxe: Step-by-Step' },
    { id: 'best-practices', title: 'Best Practices' },
  ],
  'intro-engine': [
    { id: 'what-is-engine-', title: 'What is Engine?' },
    { id: 'accessing-engine', title: 'Accessing Engine' },
    { id: 'navigating-the-engine-interface', title: 'Navigating the Engine Interface' },
    { id: 'main-dashboard', title: 'Main Dashboard' },
    { id: 'viewing-options', title: 'Viewing Options' },
    { id: 'filtering-and-searching', title: 'Filtering and Searching' },
    { id: 'working-with-your-recordings', title: 'Working with Your Recordings' },
    { id: 'viewing-recordings', title: 'Viewing Recordings' },
    { id: 'flagging-recordings', title: 'Flagging Recordings' },
    { id: 'creating-annotations', title: 'Creating Annotations' },
    { id: 'how-to-add-annotations-', title: 'How to Add Annotations:' },
    { id: 'annotation-best-practices-', title: 'Annotation Best Practices:' },
    { id: 'when-to-use-annotations-', title: 'When to Use Annotations:' },
    { id: 'example-annotating-a-complex-task', title: 'Example: Annotating a Complex Task' },
    { id: 'final-tips', title: 'Final Tips' },
  ],
  guidelines: [
    { id: '1-testing-ace-and-addressing-failures', title: '1. Testing Ace and Addressing Failures' },
    { id: 'testing-process-', title: 'Testing Process:' },
    { id: 'handling-test-results-', title: 'Handling Test Results:' },
    { id: 'for-successful-tests-', title: 'For Successful Tests:' },
    { id: 'for-failed-tests-', title: 'For Failed Tests:' },
    { id: 'creating-diverse-training-data-', title: 'Creating Diverse Training Data:' },
    { id: 'preventing-overfitting-', title: 'Preventing Overfitting:' },
    { id: '2-prompts-instructions-annotations', title: '2. Prompts, Instructions & Annotations' },
    { id: 'what-is-a-prompt-', title: 'What is a Prompt?' },
    { id: 'characteristics-of-effective-prompts-', title: 'Characteristics of Effective Prompts:' },
    { id: 'types-of-prompts-', title: 'Types of Prompts:' },
    { id: '3-recording-instructions', title: '3. Recording Instructions' },
    { id: 'optimal-actions', title: 'Optimal Actions' },
    { id: 'screen-size-and-view-modes', title: 'Screen Size and View Modes' },
    { id: 'mouse-movements', title: 'Mouse Movements' },
    { id: '4-starting-conditions', title: '4. Starting Conditions' },
    { id: 'best-practices-', title: 'Best Practices:' },
    { id: '5-creating-realistic-accounts', title: '5. Creating Realistic Accounts' },
    { id: 'populate-with-realistic-data', title: 'Populate with Realistic Data' },
    { id: 'refresh-regularly', title: 'Refresh Regularly' },
    { id: '6-tagging-your-recordings', title: '6. Tagging Your Recordings' },
    { id: '7-your-role-ensuring-quality-integrity', title: '7. Your Role - Ensuring Quality & Integrity' },
    { id: '8-sample-prompts', title: '8. Sample Prompts' },
    { id: '9-final-reminders', title: '9. Final Reminders' },
  ],
  'data-population': [
    { id: 'objective', title: 'Objective' },
    { id: 'rationale', title: 'Rationale' },
    { id: 'emulating-complexity', title: 'Emulating Complexity' },
    { id: 'avoiding-data-homogeneity', title: 'Avoiding Data Homogeneity' },
    { id: 'emulating-different-users', title: 'Emulating Different Users' },
    { id: 'data-population-checklist', title: 'Data Population Checklist' },
    { id: 'account-setup', title: 'Account Setup' },
    { id: 'workspace-customization', title: 'Workspace Customization' },
    { id: 'best-practices', title: 'Best Practices' },
    { id: 'regular-updates', title: 'Regular Updates' },
    { id: 'attention-to-detail', title: 'Attention to Detail' },
    { id: 'use-the-internet-to-help-with-data-population', title: 'Use the Internet to Help with Data Population' },
    { id: 'illustrative-examples', title: 'Illustrative Examples' },
    { id: 'google-sheets-example', title: 'Google Sheets Example' },
    { id: 'trello-example', title: 'Trello Example' },
    { id: 'implications-for-ace-training', title: 'Implications for Ace Training' },
    { id: 'enhanced-adaptability', title: 'Enhanced Adaptability' },
    { id: 'improved-navigation', title: 'Improved Navigation' },
    { id: 'robust-learning', title: 'Robust Learning' },
  ],
  prompts: [
    { id: 'understanding-the-types-of-prompts', title: 'Understanding the Types of Prompts' },
    { id: 'instruction-prompts', title: 'Instruction Prompts' },
    { id: 'annotation-prompts', title: 'Annotation Prompts' },
    { id: 'when-to-use-each-type-of-prompt', title: 'When to Use Each Type of Prompt' },
    { id: 'when-to-use-only-instruction-prompts-', title: 'When to Use Only Instruction Prompts:' },
    { id: 'when-to-add-annotation-prompts-', title: 'When to Add Annotation Prompts:' },
    { id: 'best-practices', title: 'Best Practices' },
    { id: 'step-by-step-process', title: 'Step-by-Step Process' },
    { id: '1-before-recording-', title: '1. Before Recording:' },
    { id: '2-during-recording-', title: '2. During Recording:' },
    { id: '3-after-recording-in-engine-', title: '3. After Recording in Engine:' },
  ],
  'prompting-basics': [
    { id: 'objective-mastering-prompt-creation', title: 'Objective: Mastering Prompt Creation' },
    { id: 'understanding-prompts-for-computer-use-agents', title: 'Understanding Prompts for Computer Use Agents' },
    { id: 'definition-and-purpose', title: 'Definition and Purpose' },
    { id: 'key-aspects-', title: 'Key Aspects:' },
    { id: 'basic-prompt-structure', title: 'Basic Prompt Structure' },
    { id: 'key-prompt-elements', title: 'Key Prompt Elements' },
    { id: 'examples-by-task-type', title: 'Examples by Task Type' },
    { id: 'scheduling', title: 'Scheduling' },
    { id: 'reminders', title: 'Reminders' },
    { id: 'file-management', title: 'File Management' },
    { id: 'emails', title: 'Emails' },
    { id: 'best-practices', title: 'Best Practices' },
    { id: 'do-s-', title: "Do's:" },
    { id: 'don-ts-', title: "Don'ts:" },
    { id: 'contextual-vs-non-contextual-actions', title: 'Contextual vs. Non-Contextual Actions' },
    { id: 'contextual-tasks', title: 'Contextual Tasks' },
    { id: 'non-contextual-tasks', title: 'Non-Contextual Tasks' },
    { id: 'examples-of-contextual-vs-non-contextual-tasks', title: 'Examples of Contextual vs. Non-Contextual Tasks' },
    { id: 'canva-example', title: 'Canva Example' },
    { id: 'trello-example', title: 'Trello Example' },
    { id: 'the-importance-of-non-contextual-recordings', title: 'The Importance of Non-Contextual Recordings' },
    { id: 'conclusion', title: 'Conclusion' },
  ],
  evals: [
    { id: 'purpose-of-evals', title: 'Purpose of Evals' },
    { id: 'creating-effective-evaluation-sets', title: 'Creating Effective Evaluation Sets' },
    { id: 'evaluation-structure', title: 'Evaluation Structure' },
    { id: 'designing-your-evaluation-set', title: 'Designing Your Evaluation Set' },
    { id: 'coverage-requirements', title: 'Coverage Requirements' },
    { id: 'recording-your-evaluations', title: 'Recording Your Evaluations' },
    { id: 'evaluation-metrics', title: 'Evaluation Metrics' },
    { id: 'feedback-loop', title: 'Feedback Loop' },
    { id: 'conclusion', title: 'Conclusion' },
  ],
  checklist: [
    { id: 'recording-content-guidelines', title: 'Recording Content Guidelines' },
    { id: 'prompt-requirements', title: 'Prompt Requirements' },
    { id: 'technical-requirements', title: 'Technical Requirements' },
    { id: 'system-requirements', title: 'System Requirements' },
    { id: 'final-verification', title: 'Final Verification' },
    { id: 'questions-or-concerns-', title: 'Questions or Concerns?' },
  ],
};

export default function GlobalSearch({
  onClose,
  placeholder = "Search modules, headings...",
  className = ""
}: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const router = useRouter();

  const searchResults = useMemo(() => {
    if (!query.trim()) return [];

    setIsSearching(true);

    const results: SearchResult[] = [];
    const searchTerm = query.toLowerCase().trim();

    // Search modules
    trainingModules.forEach(module => {
      if (module.name.toLowerCase().includes(searchTerm) || module.id.toLowerCase().includes(searchTerm)) {
        results.push({
          type: 'module',
          moduleId: module.id,
          moduleName: module.name,
          url: `/training?section=${module.id}`,
          matchReason: `Module name matches "${query}"`
        });
      }
    });

    // Search headings across all modules
    Object.keys(headingsMap).forEach(moduleId => {
      const headings = headingsMap[moduleId];
      const trainingModule = trainingModules.find(m => m.id === moduleId);
      
      headings.forEach(heading => {
        if (heading.title.toLowerCase().includes(searchTerm) || heading.id.toLowerCase().includes(searchTerm)) {
          results.push({
            type: 'heading',
            moduleId,
            moduleName: trainingModule?.name || 'Homepage',
            headingId: heading.id,
            headingTitle: heading.title,
            url: `/training?section=${moduleId}#${heading.id}`,
            matchReason: `Heading matches "${query}"`
          });
        }
      });
    });

    // Remove duplicates
    const uniqueResults = results.filter((result, index, self) =>
      index === self.findIndex(r => r.url === result.url)
    );

    // Sort by relevance (modules first, then headings)
    const sortedResults = uniqueResults.sort((a, b) => {
      const typeOrder = { module: 0, heading: 1 };
      return typeOrder[a.type] - typeOrder[b.type];
    });

    setTimeout(() => setIsSearching(false), 150);
    return sortedResults.slice(0, 15);
  }, [query]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => prev < searchResults.length - 1 ? prev + 1 : 0);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => prev > 0 ? prev - 1 : searchResults.length - 1);
          break;
        case 'Enter':
          e.preventDefault();
          if (searchResults[selectedIndex]) {
            const selected = searchResults[selectedIndex];
            router.push(selected.url);
            setIsOpen(false);
            setQuery('');
            onClose();
          }
          break;
        case 'Escape':
          setIsOpen(false);
          setQuery('');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, searchResults, selectedIndex, onClose, router]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [searchResults]);

  const getResultIcon = (type: string) => {
    switch (type) {
      case 'module': return <BookOpen className="w-4 h-4 text-blue-400" />;
      case 'heading': return <Hash className="w-4 h-4 text-purple-400" />;
      default: return <Search className="w-4 h-4 text-zinc-400" />;
    }
  };

  const SkeletonItem = ({ index }: { index: number }) => (
    <motion.div
      className="px-4 py-2.5"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.2 }}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 bg-zinc-600/50 rounded animate-pulse" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-2">
                <div className="h-4 bg-zinc-600/50 rounded animate-pulse w-32" />
                <div className="h-3 bg-zinc-600/30 rounded animate-pulse w-12" />
              </div>
              <div className="flex items-center space-x-1.5 mt-1">
                <div className="h-3 bg-zinc-600/30 rounded animate-pulse w-20" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className={`relative ${className}`}>
      <motion.div
        className="relative"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-400 w-4 h-4" />
        <div className="relative w-full">
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder=""
            className="w-full pl-10 pr-4 py-2.5 bg-zinc-800/50 border border-zinc-600/50 rounded-lg text-white placeholder-transparent transition-colors duration-200 focus:outline-none focus:ring-0 focus:border-zinc-600"
          />

          {/* Animated placeholder overlay */}
          {query.length === 0 && (
            <AnimatePresence mode="wait">
              <motion.span
                key={placeholder}
                className="absolute left-10 inset-y-0 flex items-center text-sm text-zinc-400 pointer-events-none"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.3 }}
              >
                {placeholder}
              </motion.span>
            </AnimatePresence>
          )}
        </div>
      </motion.div>

      <AnimatePresence>
        {isOpen && query.trim() && (
          <>
            <motion.div
              className="relative top-full left-0 right-0 mt-1 bg-zinc-800/95 backdrop-blur-xl border border-zinc-600/50 rounded-lg shadow-2xl z-50 overflow-hidden"
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              style={{
                height: searchResults.length > 0
                  ? `${Math.min(Math.max(searchResults.length, 1), 5) * 72 + 16}px`
                  : '200px'
              }}
            >
              <div className="overflow-y-auto h-full">
                {isSearching ? (
                  <div className="py-2">
                    {[...Array(3)].map((_, index) => (
                      <SkeletonItem key={index} index={index} />
                    ))}
                  </div>
                ) : searchResults.length > 0 ? (
                  <motion.div
                    className="py-2"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.1, duration: 0.2 }}
                  >
                    {searchResults.map((result, index) => (
                      <motion.div
                        key={`${result.type}-${result.url}`}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.03, duration: 0.2 }}
                      >
                        <button
                          onClick={() => {
                            router.push(result.url);
                            setIsOpen(false);
                            setQuery('');
                            onClose();
                          }}
                          className="w-full text-left"
                        >
                          <motion.div
                            className={`px-4 py-2.5 cursor-pointer transition-all duration-150 ${
                              index === selectedIndex
                                ? 'bg-zinc-700 border-l-4 border-blue-500'
                                : 'hover:bg-zinc-700/50'
                            }`}
                            whileHover={{ x: 2 }}
                            transition={{ duration: 0.1 }}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center space-x-2">
                                  <span className="text-base flex-shrink-0">{getResultIcon(result.type)}</span>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center space-x-2">
                                      <h3 className="font-medium text-white truncate text-sm">
                                        {result.type === 'module' ? result.moduleName : result.headingTitle}
                                      </h3>
                                    </div>
                                    <div className="flex items-center space-x-1.5 text-xs text-zinc-400 mt-0.5">
                                      <span>{result.moduleName}</span>
                                      {result.type === 'heading' && (
                                        <>
                                          <span>•</span>
                                          <span>Heading</span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        </button>
                      </motion.div>
                    ))}
                  </motion.div>
                ) : (
                  <motion.div
                    className="px-4 py-8 text-center text-zinc-400"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1, duration: 0.2 }}
                  >
                    <Search className="w-8 h-8 mx-auto mb-2 text-zinc-600" />
                    <p>No results found for "{query}"</p>
                    <p className="text-sm mt-1 text-zinc-500">Try searching for modules or headings</p>
                  </motion.div>
                )}
              </div>
            </motion.div>

            <motion.div
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
            />
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
