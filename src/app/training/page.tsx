"use client";

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Video, FileText, CheckCircle2, AlertCircle, Lightbulb, Target, Zap, Settings } from 'lucide-react';
import PageHeader from "./_components/PageHeader";
import TableOfContents from "./_components/TableOfContents";
import { useRouter } from 'next/navigation';

export default function TrainingPage() {
  const searchParams = useSearchParams();
  const [activeSection, setActiveSection] = useState('homepage');

  const sections = [
    { id: 'homepage', title: 'Welcome', icon: BookOpen },
    { id: 'intro-fluxe', title: 'Introduction to Fluxe', icon: Video },
    { id: 'intro-engine', title: 'Introduction to Engine', icon: Settings },
    { id: 'guidelines', title: 'Training Guidelines', icon: Target },
    { id: 'data-population', title: 'Data Population', icon: FileText },
    { id: 'prompts', title: 'Prompts & Annotations', icon: Lightbulb },
    { id: 'prompting-basics', title: 'Prompting Basics', icon: Zap },
    { id: 'evals', title: 'Evaluations', icon: CheckCircle2 },
    { id: 'checklist', title: 'Final Checklist', icon: AlertCircle },
  ];

  // Update active section when URL changes
  useEffect(() => {
    const section = searchParams.get('section') || 'homepage';
    setActiveSection(section);

    const scrollContainer = document.getElementById('training-content-scroll');
    if (!scrollContainer) return;

    // Check if there's a hash in the URL
    const hash = window.location.hash;

    if (hash) {
      // If there's a hash, scroll to that heading instead of top
      const timer = setTimeout(() => {
        const headingId = hash.substring(1);
        const element = document.getElementById(headingId);

        if (element) {
          const rect = element.getBoundingClientRect();
          const containerRect = scrollContainer.getBoundingClientRect();
          const scrollTop = scrollContainer.scrollTop;
          const absoluteTop = scrollTop + rect.top - containerRect.top;
          const offset = 100;

          scrollContainer.scrollTo({
            top: absoluteTop - offset,
            behavior: 'smooth'
          });
        }
      }, 350); // Wait for content animation to complete

      return () => clearTimeout(timer);
    } else {
      // No hash, scroll to top
      scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [searchParams]);

  const renderContent = () => {
    switch(activeSection) {
      case 'homepage':
        return <HomepageContent />;
      case 'intro-fluxe':
        return <IntroFluxeContent />;
      case 'intro-engine':
        return <IntroEngineContent />;
      case 'guidelines':
        return <GuidelinesContent />;
      case 'data-population':
        return <DataPopulationContent />;
      case 'prompts':
        return <PromptsContent />;
      case 'prompting-basics':
        return <PromptingBasicsContent />;
      case 'evals':
        return <EvalsContent />;
      case 'checklist':
        return <ChecklistContent />;
      default:
        return <HomepageContent />;
    }
  };

  const getCurrentSectionTitle = () => {
    const section = sections.find(s => s.id === activeSection);
    return section?.title || 'Training Documentation';
  };

  return (
    <div className="flex flex-col h-full w-full relative">
      {/* Page Header */}
      <PageHeader 
        title={getCurrentSectionTitle()}
        subtitle="Agent Training Documentation"
      />

      {/* Main Content with Scroll */}
      <main 
        id="training-content-scroll"
        className="flex-1 overflow-y-auto pt-[8vh] scrollbar-hide"
      >
        <div className="max-w-5xl mx-auto px-12 py-12">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
              className="documentation-content"
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Table of Contents - Minimal Dash Indicators */}
      <TableOfContents />

      {/* Global Documentation Styles */}
{/* Global Documentation Styles */}
<style jsx global>{`
  .scrollbar-hide {
    scrollbar-width: none;
    -ms-overflow-style: none;
  }
  .scrollbar-hide::-webkit-scrollbar {
    display: none;
  }

  /* Documentation Content Styles */
  .documentation-content {
    color: #a1a1aa;
  }

  .documentation-content h1 {
    font-size: 2.25rem;
    font-weight: 700;
    line-height: 1.2;
    margin-bottom: 1.25rem;
    color: #ffffff;
    background: linear-gradient(135deg, #fff 0%, #d4d4d8 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    letter-spacing: -0.02em;
  }

  .documentation-content h2 {
    font-size: 1.5rem;
    font-weight: 600;
    line-height: 1.3;
    margin-top: 3rem;
    margin-bottom: 1rem;
    padding-bottom: 0.5rem;
    color: #e4e4e7;
    border-bottom: 2px solid rgba(59, 130, 246, 0.3);
    scroll-margin-top: 100px;
  }

  .documentation-content h3 {
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.4;
    margin-top: 2rem;
    margin-bottom: 0.75rem;
    color: #d4d4d8;
    scroll-margin-top: 100px;
  }

  .documentation-content h4 {
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.5;
    margin-top: 1.5rem;
    margin-bottom: 0.5rem;
    color: #c4c4c8;
    scroll-margin-top: 100px;
  }

  .documentation-content p {
    color: #a1a1aa;
    line-height: 1.7;
    margin-bottom: 1rem;
    font-size: 0.9375rem;
  }

  .documentation-content ul {
    color: #a1a1aa;
    margin-bottom: 1.5rem;
    margin-left: 0;
    padding-left: 0;
    list-style: none;
  }

  .documentation-content ul > li {
    position: relative;
    padding-left: 2rem;
    margin-bottom: 0.75rem;
    line-height: 1.65;
    font-size: 0.9375rem;
  }

  .documentation-content ul > li::before {
    content: "";
    position: absolute;
    left: 0.5rem;
    top: 0.6rem;
    width: 6px;
    height: 6px;
    background: #3b82f6;
    border-radius: 50%;
  }

  .documentation-content ol {
    counter-reset: item;
    list-style: none;
    margin-bottom: 1.5rem;
    padding-left: 0;
  }

  .documentation-content ol > li {
    counter-increment: item;
    position: relative;
    padding-left: 2.5rem;
    margin-bottom: 0.75rem;
    line-height: 1.65;
    color: #a1a1aa;
    font-size: 0.9375rem;
  }

  .documentation-content ol > li::before {
    content: counter(item) ".";
    position: absolute;
    left: 0;
    color: #3b82f6;
    font-weight: 700;
    font-size: 1rem;
    width: 2rem;
    text-align: left;
  }

  /* Nested lists */
  .documentation-content li > ul,
  .documentation-content li > ol {
    margin-top: 0.75rem;
    margin-bottom: 0.75rem;
  }

  .documentation-content li > ul > li::before {
    background: #60a5fa;
    width: 5px;
    height: 5px;
  }

  .documentation-content strong {
    color: #e4e4e7;
    font-weight: 600;
  }

  .documentation-content em {
    color: #d4d4d8;
    font-style: italic;
  }

  .documentation-content a {
    color: #60a5fa;
    text-decoration: underline;
    text-decoration-color: rgba(96, 165, 250, 0.3);
    text-underline-offset: 3px;
    transition: all 0.2s ease;
  }

  .documentation-content a:hover {
    color: #93c5fd;
    text-decoration-color: rgba(147, 197, 253, 0.6);
  }

  .documentation-content code {
    background: rgba(39, 39, 42, 0.8);
    padding: 0.2rem 0.4rem;
    border-radius: 0.3rem;
    color: #fbbf24;
    font-size: 0.875rem;
    font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Fira Code', 'Consolas', monospace;
    border: 1px solid rgba(251, 191, 36, 0.2);
    font-weight: 500;
  }

  .documentation-content pre {
    background: rgba(24, 24, 27, 0.9);
    padding: 1rem;
    border-radius: 0.5rem;
    overflow-x: auto;
    margin: 1.25rem 0;
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  .documentation-content pre code {
    background: transparent;
    padding: 0;
    border: none;
    color: #e4e4e7;
    font-size: 0.875rem;
  }

  .documentation-content blockquote {
    border-left: 4px solid #3b82f6;
    padding: 0.875rem 1.25rem;
    margin: 1.5rem 0;
    color: #9ca3af;
    font-style: italic;
    background: rgba(59, 130, 246, 0.08);
    border-radius: 0 0.5rem 0.5rem 0;
    font-size: 0.9375rem;
  }

  .documentation-content blockquote p {
    margin-bottom: 0;
  }

  /* Special Boxes */
  .highlight-box {
    background: linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(147, 51, 234, 0.15) 100%);
    border-left: 4px solid #3b82f6;
    padding: 1.25rem;
    border-radius: 0 0.5rem 0.5rem 0;
    margin: 1.75rem 0;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3);
  }

  .highlight-box h3,
  .highlight-box h4 {
    margin-top: 0;
    color: #93c5fd;
  }

  .example-box {
    background: rgba(34, 197, 94, 0.12);
    border-left: 4px solid #22c55e;
    padding: 1.25rem;
    border-radius: 0 0.5rem 0.5rem 0;
    margin: 1.75rem 0;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3);
  }

  .example-box h3,
  .example-box h4 {
    margin-top: 0;
    color: #86efac;
  }

  .warning-box {
    background: rgba(239, 68, 68, 0.12);
    border-left: 4px solid #ef4444;
    padding: 1.25rem;
    border-radius: 0 0.5rem 0.5rem 0;
    margin: 1.75rem 0;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3);
  }

  .warning-box h3,
  .warning-box h4 {
    margin-top: 0;
    color: #fca5a5;
  }

  .info-box {
    background: rgba(14, 165, 233, 0.12);
    border-left: 4px solid #0ea5e9;
    padding: 1.25rem;
    border-radius: 0 0.5rem 0.5rem 0;
    margin: 1.75rem 0;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3);
  }

  .info-box h3,
  .info-box h4 {
    margin-top: 0;
    color: #7dd3fc;
  }

  /* Table Styles */
  .documentation-content table {
    width: 100%;
    border-collapse: collapse;
    margin: 1.75rem 0;
    font-size: 0.875rem;
    background: rgba(39, 39, 42, 0.4);
    border-radius: 0.5rem;
    overflow: hidden;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.2);
  }

  .documentation-content th {
    background: rgba(63, 63, 70, 0.6);
    padding: 0.875rem 1rem;
    text-align: left;
    font-weight: 600;
    color: #e4e4e7;
    border-bottom: 2px solid rgba(59, 130, 246, 0.3);
    font-size: 0.8125rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .documentation-content td {
    padding: 0.875rem 1rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    color: #a1a1aa;
  }

  .documentation-content tr:last-child td {
    border-bottom: none;
  }

  .documentation-content tr:hover {
    background: rgba(59, 130, 246, 0.05);
  }

  /* Horizontal Rule */
  .documentation-content hr {
    border: none;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    margin: 2.5rem 0;
  }

  /* Image Styles */
  .documentation-content img {
    max-width: 100%;
    height: auto;
    border-radius: 0.5rem;
    margin: 1.5rem 0;
    box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3);
  }

  /* Keyboard Key Styles */
  .documentation-content kbd {
    background: rgba(63, 63, 70, 0.6);
    padding: 0.2rem 0.4rem;
    border-radius: 0.25rem;
    border: 1px solid rgba(255, 255, 255, 0.2);
    font-family: 'SF Mono', 'Monaco', 'Consolas', monospace;
    font-size: 0.8125rem;
    color: #e4e4e7;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
  }
`}</style>

    </div>
  );
}

// Keep all your content components exactly as they are...



// ... (Keep all your content components exactly as they are)
// HomepageContent, IntroFluxeContent, IntroEngineContent, etc.


// Content Components
function HomepageContent() {
  const router = useRouter();

  const handleNavigateToSection = (sectionId: string) => {
    router.push(`/training?section=${sectionId}`);
  };

  return (
    <>
      <h1>Welcome to Nexus</h1>
      <h2>Our Mission</h2>
      <p>
        At Nexus, we are an applied research lab exploring the frontiers of autonomous intelligence. Our mission is to <strong>liberate humanity from digital labor</strong> through Ace - a realtime computer autopilot powered by our foundation video-language-action models.
      </p>

      <h2>Who We Are</h2>
      <p>
        Our team brings together researchers, engineers, and operators with expertise in machine learning, reinforcement learning, and large-scale data operations. We draw talent from prestigious institutions including MIT, CMU, IIT, Google Brain, DeepMind, Tesla Autopilot, and OpenAI. Many of our team members have contributed to seminal research projects such as Dreamer, OpenAI Codex, Github Copilot, AlphaStar, MuZero, DeepSpeech, and Generative Adversarial Networks.
      </p>

      <h2>Your Role as an Agent Trainer</h2>
      <p>
        As an Agent Trainer, you play a crucial role in Ace's development. Your expertise and the quality of training you provide directly impact Ace's ability to navigate and execute tasks efficiently across various applications and scenarios.
      </p>

      <h2>The Training Process: An Overview</h2>
      <h3>1. Data Collection with Fluxe</h3>
      <p>
        Fluxe is our screen recording tool that captures video, mouse, and keyboard actions during your task execution. This data becomes the foundation for Ace's learning.
      </p>

      <h3>2. Review and Refinement with Engine</h3>
      <p>
        Engine allows you to review, annotate, and flag your recordings, providing additional context and instructions for specific segments of your tasks.
      </p>

      <h3>3. Continuous Improvement</h3>
      <p>
        We evaluate Ace's performance weekly to identify patterns and gaps in its learning. Your feedback and recordings help us refine our instructions and improve the data collection process.
      </p>

      <h2>Key Principles for Effective Training</h2>
      <ol>
        <li><strong>Clarity</strong> - Provide clear, concise prompts that specify exactly what needs to be accomplished</li>
        <li><strong>Efficiency</strong> - Demonstrate optimal paths and shortcuts to complete tasks</li>
        <li><strong>Diversity</strong> - Vary starting conditions and create realistic work environments</li>
        <li><strong>Attention to Detail</strong> - Populate applications with realistic data that reflects actual usage</li>
        <li><strong>Quality Control</strong> - Flag recordings with significant errors to maintain high data standards</li>
      </ol>

      <h2>Getting Started</h2>
      <p>To begin training Ace, please review the following resources:</p>
      <ul>
        <li>
          <button 
            onClick={() => handleNavigateToSection('intro-fluxe')}
            className="text-blue-400 hover:text-blue-300 underline decoration-blue-400/30 hover:decoration-blue-300/60 transition-all cursor-pointer"
          >
            Introduction to Fluxe
          </button>
        </li>
        <li>
          <button 
            onClick={() => handleNavigateToSection('intro-engine')}
            className="text-blue-400 hover:text-blue-300 underline decoration-blue-400/30 hover:decoration-blue-300/60 transition-all cursor-pointer"
          >
            Introduction to Engine
          </button>
        </li>
        <li>
          <button 
            onClick={() => handleNavigateToSection('guidelines')}
            className="text-blue-400 hover:text-blue-300 underline decoration-blue-400/30 hover:decoration-blue-300/60 transition-all cursor-pointer"
          >
            Training Guidelines
          </button>
        </li>
        <li>
          <button 
            onClick={() => handleNavigateToSection('prompting-basics')}
            className="text-blue-400 hover:text-blue-300 underline decoration-blue-400/30 hover:decoration-blue-300/60 transition-all cursor-pointer"
          >
            Prompting Basics
          </button>
        </li>
        <li>
          <button 
            onClick={() => handleNavigateToSection('prompts')}
            className="text-blue-400 hover:text-blue-300 underline decoration-blue-400/30 hover:decoration-blue-300/60 transition-all cursor-pointer"
          >
            Prompts: Instructions and Annotations
          </button>
        </li>
        <li>
          <button 
            onClick={() => handleNavigateToSection('data-population')}
            className="text-blue-400 hover:text-blue-300 underline decoration-blue-400/30 hover:decoration-blue-300/60 transition-all cursor-pointer"
          >
            Data Population Guidelines
          </button>
        </li>
        <li>
          <button 
            onClick={() => handleNavigateToSection('evals')}
            className="text-blue-400 hover:text-blue-300 underline decoration-blue-400/30 hover:decoration-blue-300/60 transition-all cursor-pointer"
          >
            Evaluations
          </button>
        </li>
        <li>
          <button 
            onClick={() => handleNavigateToSection('checklist')}
            className="text-blue-400 hover:text-blue-300 underline decoration-blue-400/30 hover:decoration-blue-300/60 transition-all cursor-pointer"
          >
            Final Checklist
          </button>
        </li>
      </ul>

      <div className="highlight-box">
        <p className="mb-0">
          <strong>Ready to start training? Let's build the future together.</strong>
        </p>
      </div>

      <p className="text-sm text-zinc-500 mt-8">
        Thank you for joining us in our mission to build artificial intelligence that liberates humanity from digital labor. Your contribution is invaluable to teaching Ace how to navigate the digital world effectively.
      </p>
    </>
  );
}

function IntroFluxeContent() {
  return (
    <>
      <h1>Introduction to Fluxe</h1>
      <h2>What is Fluxe?</h2>
      <p>
        Fluxe is the essential data collection tool you'll use to train Ace. It records your screen, captures
        mouse movements, and registers keyboard actions during your data creation process, providing Ace with
        the learning material it needs to become an effective computer autopilot.
      </p>

      <h2>Installation Guide</h2>

      <h3>Download and Setup</h3>
      <ol>
        <li><a href="https://www.generalagents.training/FluxeInstaller.pkg" target="_blank" rel="noopener noreferrer">Click here to download Fluxe</a></li>
        <li>Run the installer to add Fluxe to your applications</li>
      </ol>

      <h3>Troubleshooting Installation</h3>
      <p>If you encounter issues opening the installer:</p>
      <ol>
        <li>Go to <strong>System Settings</strong> &gt; <strong>Privacy &amp; Security</strong></li>
        <li>Scroll to the bottom of the Privacy and Security section</li>
        <li>Click the <strong>Open Anyway</strong> button for Fluxe</li>
        <li>Try opening the Fluxe app again</li>
      </ol>

      <h2>Fluxe Interface</h2>

      <h3>Locating Fluxe</h3>
      <ul>
        <li>After installation, Fluxe will appear in your Applications folder</li>
        <li>When active, Fluxe displays as a screen recording icon in your toolbar</li>
      </ul>

      <h3>Using Fluxe: Step-by-Step</h3>

      <ol>
        <li>
          <strong>Launch Fluxe</strong>
          <ul>
            <li>Click on the Fluxe icon in your toolbar to open the interface</li>
          </ul>
        </li>
        <li>
          <strong>Enter Your Prompt</strong>
          <ul>
            <li>Type or paste the instruction you wish to record</li>
            <li>Example: "center align the 'next steps' section and apply green shading in project report.docx"</li>
          </ul>
        </li>
        <li>
          <strong>Choose Relevant Tags</strong>
          <ul>
            <li>Click on the "Show Settings" button to open the tags menu</li>
            <li>Select appropriate tags for your recording:
              <ul>
                <li>Tool tag (e.g., "tool-word")</li>
                <li>Operation tag (e.g., "op-word-formatting")</li>
              </ul>
            </li>
            <li>Click "Exit Settings" when finished</li>
          </ul>
        </li>
        <li>
          <strong>Start Recording</strong>
          <ul>
            <li>Click "Start Recording"</li>
            <li>A countdown will begin from 3</li>
            <li><strong>Important:</strong> Wait until the countdown finishes before moving your cursor</li>
            <li>A recording icon will appear in your toolbar while recording is active</li>
          </ul>
        </li>
        <li>
          <strong>End Recording</strong>
          <ul>
            <li>Use the keyboard shortcut: <strong>CMD+CTRL+SHIFT+R</strong></li>
            <li><strong>Critical:</strong> Always use this shortcut to end recordings, NOT the "Stop Recording" button</li>
          </ul>
        </li>
      </ol>

      <h2>Best Practices</h2>

      <ol>
        <li>
          <strong>Prompt Clarity</strong>
          <ul>
            <li>Write clear, concise prompts that specify the exact action and outcome</li>
            <li>Format as commands rather than requests</li>
          </ul>
        </li>
        <li>
          <strong>Proper Tagging</strong>
          <ul>
            <li>Each recording should have tags:
              <ul>
                <li>One tool tag - (e.g., "tool-sheets")</li>
                <li>One operation tag (optional) - (e.g., "op-sheets-formatting")</li>
              </ul>
            </li>
          </ul>
        </li>
        <li>
          <strong>Recording Quality</strong>
          <ul>
            <li>Minimize unnecessary mouse movements</li>
            <li>Follow optimal paths to complete tasks</li>
            <li>Consider varying between windowed and full-screen modes</li>
          </ul>
        </li>
        <li>
          <strong>After Recording</strong>
          <ul>
            <li>Keep your MacBook on for a while after completing recordings to ensure proper uploading</li>
            <li>Consider using an app like Caffeine to prevent your computer from sleeping during uploads</li>
          </ul>
        </li>
      </ol>

      <div className="highlight-box">
        <p><strong>What's Next?</strong></p>
        <p className="mb-0">
          After creating recordings with Fluxe, you can review, annotate, and manage them in Engine.
          See our "Introduction to Engine" guide for details on how to access and utilize your recordings effectively.
        </p>
      </div>

      <p className="text-sm text-zinc-500 mt-6">
        Remember: Your recordings are the foundation of Ace's learning. Quality matters!
      </p>
    </>
  );
}

function IntroEngineContent() {
  return (
    <>
      <h1>Introduction to Engine</h1>

      <h2>What is Engine?</h2>
      <p>
        Engine is the platform where you can access, review, annotate, and manage the data you've created
        with Fluxe. This powerful interface allows you to organize your recordings, add detailed instructions
        to specific segments, and ensure the highest quality training data for Ace.
      </p>

      <h2>Accessing Engine</h2>
      <p>
        <a href="https://engine.generalagents.co/" target="_blank" rel="noopener noreferrer">
          Click Here To Access Engine
        </a>
      </p>
      <p>
        After logging in with your credentials, you'll be presented with the Engine interface where all your
        recordings are stored and organized.
      </p>

      <h2>Navigating the Engine Interface</h2>

      <h3>Main Dashboard</h3>
      <p>
        The Engine dashboard provides access to all your recordings and gives you tools to filter and search
        through them efficiently.
      </p>

      <h3>Viewing Options</h3>
      <ul>
        <li><strong>Recordings</strong>: Click on "Recordings" to see all your screen capture sessions</li>
        <li><strong>Executions</strong>: Click on "Executions", and "Ace Fast" to view specific instances of Ace executing tasks</li>
      </ul>

      <h3>Filtering and Searching</h3>
      <p>Engine provides multiple ways to find specific recordings:</p>

      <ol>
        <li>
          <strong>Filter by Tags</strong>
          <ul>
            <li>Use the tag filter to view recordings with specific tags (e.g., tool-sheets, op-sheets-formatting)</li>
            <li>This helps you organize and group similar recordings</li>
          </ul>
        </li>
        <li>
          <strong>Search by Keywords</strong>
          <ul>
            <li>Use the "search instructions" text box to find recordings by specific keywords</li>
            <li>You can search for entire prompts or just parts of them</li>
          </ul>
        </li>
        <li>
          <strong>Filter by Date Range</strong>
          <ul>
            <li>Select a date range to narrow down recordings from specific time periods</li>
          </ul>
        </li>
      </ol>

      <h2>Working with Your Recordings</h2>

      <h3>Viewing Recordings</h3>
      <ul>
        <li>Click on any recording thumbnail to open and watch it</li>
        <li>Only you can access your recordings; other users cannot view your data</li>
      </ul>

      <h3>Flagging Recordings</h3>
      <p>If you encounter issues or errors in your recordings, you can flag them for review:</p>
      <ol>
        <li>Click the flag icon on the recording</li>
        <li>A popup will appear where you can explain your reason for flagging</li>
        <li>After flagging, the recording will appear greyed out on your recordings page</li>
        <li>Only flag the recordings if your workflow is affected during the recording</li>
      </ol>

      <div className="warning-box">
        <p><strong>When to flag a recording:</strong></p>
        <ul className="mb-0">
          <li>Major mistakes like typos or misclicks</li>
          <li>Disrupted workflows</li>
          <li>Technical issues during recording</li>
        </ul>
      </div>

      <h2>Creating Annotations</h2>
      <p>
        Annotations allow you to provide detailed instructions for specific segments of your recordings,
        which is especially valuable for longer or more complex tasks.
      </p>

      <h3>How to Add Annotations:</h3>
      <ol>
        <li>While viewing a recording, locate the timeline with red/blue dots marking events</li>
        <li>Click "Set Start" at the beginning of the segment you want to annotate</li>
        <li>Click "Set End" at the end of the segment</li>
        <li>Type your instructions for this particular segment in the text box</li>
        <li>Click "Save" to store the annotation</li>
      </ol>

      <h3>Annotation Best Practices:</h3>
      <ul>
        <li>Create separate annotations for distinct actions within a recording</li>
        <li>Use clear, concise language in your annotations</li>
      </ul>

      <h3>When to Use Annotations:</h3>
      <ul>
        <li>For recordings longer than 2 minutes</li>
        <li>When a recording involves multiple distinct tasks</li>
        <li>To highlight specific techniques or shortcuts</li>
      </ul>

      <h2>Example: Annotating a Complex Task</h2>
      <div className="example-box">
        <p>
          Imagine you've recorded a task with the instruction: "center align the 'next steps' section and
          apply green shading in project report.docx".
        </p>
        <p>You could create two annotations:</p>
        <ol className="mb-0">
          <li>First segment: "Center align the 'next steps' section"</li>
          <li>Second segment: "Apply green shading to the 'next steps' section"</li>
        </ol>
      </div>
      <p>
        This detailed breakdown helps Ace understand the specific steps needed to complete the overall task.
      </p>

      <h2>Final Tips</h2>
      <ul>
        <li>Review your recordings regularly to ensure quality</li>
        <li>Use annotations to provide context for more complex actions</li>
        <li>Flag recordings that don't meet quality standards rather than leaving them in the system</li>
        <li>Remember that your annotations directly impact how effectively Ace learns from your expertise</li>
      </ul>

      <p className="text-sm text-zinc-500 mt-6">
        By mastering Engine, you'll play a crucial role in training Ace to understand and execute tasks
        with precision and efficiency.
      </p>
    </>
  );
}

function GuidelinesContent() {
  return (
    <>
      <h1>Guidelines for Training Ace Effectively</h1>

      <p>
        This guide will help you understand our goals and processes for creating high-quality training data
        for Ace. Following these guidelines ensures that your recordings contribute effectively to Ace's learning.
      </p>

      <h2>1. Testing Ace and Addressing Failures</h2>
      <p>
        As an Agent Trainer, you play a crucial role in both testing Ace and creating targeted data to
        address its limitations.
      </p>

      <h3>Testing Process:</h3>
      <ul>
        <li>Test Ace against real-world tasks that represent common user scenarios</li>
        <li>Document both successful executions and failures in detail</li>
        <li>Use a structured approach to systematically explore Ace's capabilities</li>
      </ul>

      <h3>Handling Test Results:</h3>

      <h3>For Successful Tests:</h3>
      <ul>
        <li>Continue testing with more complex variations of the task</li>
        <li>Gradually increase difficulty to find the boundaries of Ace's capabilities</li>
        <li>Document successful strategies that Ace employs</li>
      </ul>

      <h3>For Failed Tests:</h3>
      <ul>
        <li>Create targeted training data to address specific failure points</li>
        <li><strong>Follow the 5:1 Rule</strong>: Create at least 5 distinct datapoints to teach Ace for each failure encountered</li>
        <li>Ensure these datapoints represent diverse scenarios to prevent overfitting</li>
      </ul>

      <h3>Creating Diverse Training Data:</h3>
      <p>When creating data to address failures, vary the following elements:</p>
      <ul>
        <li><strong>Starting conditions</strong>: Different initial states of applications and desktop</li>
        <li><strong>Resolutions</strong>: Various screen resolutions and aspect ratios</li>
        <li><strong>Visual elements</strong>: Different themes, color schemes, and UI layouts</li>
        <li><strong>Methods</strong>: Alternative approaches to accomplish the same task</li>
        <li><strong>Content</strong>: Varied text, files, and data structures</li>
      </ul>

      <h3>Preventing Overfitting:</h3>
      <ul>
        <li>Avoid making all training examples too similar to each other</li>
        <li>Deliberately introduce variations in environment and execution</li>
        <li>Change non-essential elements while maintaining the core task requirements</li>
        <li>Use different user accounts, window arrangements, or background applications</li>
      </ul>

      <div className="highlight-box">
        <p className="mb-0">
          This targeted approach to addressing failures helps Ace develop robust, generalizable skills rather
          than memorizing specific patterns. Remember that diversity in your training data is key to building
          an agent that can adapt to the wide range of scenarios it will encounter in real-world use.
        </p>
      </div>

      <h2>2. Prompts, Instructions &amp; Annotations</h2>

      <h3>What is a Prompt?</h3>
      <p>
        A prompt is the instruction that guides Ace on the task you want to complete. Think of it as a clear
        and complete set of directions outlining what you're doing during your recording.
      </p>

      <h3>Characteristics of Effective Prompts:</h3>
      <ul>
        <li>Short, clear, and direct</li>
        <li>Includes the intended action and expected outcome</li>
        <li>Uses straightforward, technical terms</li>
        <li>Avoids filler words</li>
      </ul>

      <h3>Types of Prompts:</h3>
      <ul>
        <li><strong>Instruction Prompts</strong>: The overall task entered into Fluxe before recording</li>
        <li><strong>Annotation Prompts</strong>: Used to break down larger recordings into smaller, focused segments</li>
      </ul>

      <h2>3. Recording Instructions</h2>

      <h3>Optimal Actions</h3>
      <p>Always aim to follow the shortest and most natural path when executing tasks.</p>
      <ul>
        <li>If an action can be completed with 3 clicks instead of 5, choose the 3-click method</li>
        <li>Incorporate keyboard shortcuts where appropriate</li>
        <li>Follow the most reliable and efficient path to complete tasks</li>
      </ul>

      <h3>Screen Size and View Modes</h3>
      <ul>
        <li>Vary the resolutions while recording</li>
        <li>Vary between windowed and full-screen modes occasionally to provide diverse data</li>
        <li>This exposure helps Ace learn to navigate consistently across various screen layouts</li>
      </ul>

      <h3>Mouse Movements</h3>
      <ul>
        <li>Keep mouse movements steady and purposeful</li>
        <li>Avoid dragging the cursor around the screen unnecessarily</li>
        <li>Clean, precise movements create recordings that are easier for Ace to learn from</li>
      </ul>

      <h2>4. Starting Conditions</h2>
      <p>The "starting condition" is the state of your system when you begin recording.</p>

      <h3>Best Practices:</h3>
      <ul>
        <li><strong>Vary the Setup</strong>: Sometimes have several applications open</li>
        <li><strong>Use different datasets</strong> or arrange windows in various layouts</li>
        <li><strong>Avoid repeating the exact same environment</strong> for every recording</li>
      </ul>

      <h2>5. Creating Realistic Accounts</h2>

      <h3>Populate with Realistic Data</h3>
      <ul>
        <li>Use "test" or "fake" data that makes your screen look authentic and varied</li>
        <li>Create multiple files with real-sounding names in boards, projects, and workspaces</li>
      </ul>

      <h3>Refresh Regularly</h3>
      <ul>
        <li>Change or add new data every day to ensure Ace sees diverse account states</li>
        <li>Regular updates keep your recordings varied and reflective of real-world usage</li>
      </ul>

      <h2>6. Tagging Your Recordings</h2>
      <ul>
        <li>Each tool gets a tag in the format "tool-(tool_name)"</li>
        <li>Each task gets a tag in the format "op-(tool_name)-(feature_name)"</li>
      </ul>

      <div className="example-box">
        <p><strong>Examples:</strong></p>
        <ul className="mb-0">
          <li>For a Background Removal task in Adobe Photoshop: "tool-ps" and "op-ps-backgroundremoval"</li>
          <li>For a Formatting task in Google Sheets: "tool-sheets" and "op-sheets-formatting"</li>
        </ul>
      </div>

      <h2>7. Your Role - Ensuring Quality &amp; Integrity</h2>
      <p>
        As a recorder, your goal is to produce clean and error-free data. Every accurate action you record
        helps Ace learn the best ways to complete various tasks effectively.
      </p>

      <h2>8. Sample Prompts</h2>
      <p>Short, direct prompts are preferred. Here are examples from different tools:</p>
      <ul>
        <li><strong>Adobe Premiere Pro</strong>: "apply a faded vintage look to wedding_ps_2009.mp4 by decreasing blacks to 20, reducing contrast to 15 and adding 5 percent noise"</li>
        <li><strong>Excel</strong>: "limit entries in h5:h20 to dates between january 1 2024 and december 31 2024"</li>
        <li><strong>Canva</strong>: "place animated fireworks in the background and overlay bold white text 'Celebrate' in the center"</li>
        <li><strong>Figma</strong>: "transform the cf1 image in order d frame by 34 and set the position to 4,407"</li>
      </ul>

      <h2>9. Final Reminders</h2>
      <ul>
        <li><strong>Teaching Ace from your Expertise</strong>: Your mission is to guide Ace step by step</li>
        <li><strong>Practice Tasks</strong>: Sample tasks help you get comfortable with our workflow</li>
        <li><strong>Quality Matters</strong>: A well-executed, clean recording is key to training Ace effectively</li>
        <li><strong>When in Doubt</strong>: If unsure about a recording's quality, it's better to re-record</li>
      </ul>
    </>
  );
}

function DataPopulationContent() {
  return (
    <>
      <h1>Data Population and Its Importance</h1>

      <p>
        When creating data to train Ace, it is essential to have a full-fledged, realistic workspace or account
        on your tool of choice. Ensure that your workspace is populated as if it were a personal account that
        you've been using regularly.
      </p>

      <h2>Objective</h2>
      <p>
        The goal of data population is to expose Ace to a wide range of user scenarios by emulating realistic
        workspaces, accounts, and usage patterns. This diversity is critical for Ace to learn how to navigate
        and manage the varying complexities found in real-life setups.
      </p>

      <h2>Rationale</h2>

      <h3>Emulating Complexity</h3>
      <p>
        Creating accounts with rich, diverse data allows Ace to understand and process the intricate
        configurations that different individuals and organizations may have.
      </p>
      <p>
        Take time to customize your workspace to be representative of a normal user. Do not leave fields blank
        or skip over subtle settings that would tailor the tool to your ways of working.
      </p>

      <h3>Avoiding Data Homogeneity</h3>
      <p>
        Relying on minimal or repetitive data entries does not adequately represent real user environments,
        potentially limiting Ace's ability to handle varied contexts.
      </p>
      <div className="highlight-box">
        <p className="mb-0">
          Think of yourself as a coach who will guide Ace to its goal through complex scenarios. If Ace faces
          no complications when executing actions, it will develop into a weak agent. We want Ace to be a
          robust, goal-driven agent equipped to handle any situation.
        </p>
      </div>

      <h3>Emulating Different Users</h3>
      <p>
        Leverage online tutorials, templates, and role-based examples (such as project managers, dieticians,
        or UX experts) to ensure Ace is trained on comprehensive and realistic datasets.
      </p>

      <h2>Data Population Checklist</h2>

      <h3>Account Setup</h3>
      <ul>
        <li>Ensure your accounts across various platforms mimic a broad spectrum of real user accounts</li>
        <li>Customize these accounts using diverse fields to reflect different roles and contexts</li>
      </ul>

      <h3>Workspace Customization</h3>
      <ul>
        <li>Tailor workspaces or boards to represent multiple user types and scenarios</li>
        <li>Utilize online resources and existing templates to guide the customization process</li>
      </ul>

      <h2>Best Practices</h2>

      <h3>Regular Updates</h3>
      <ul>
        <li>Periodically refresh and update your account data to expose Ace to evolving user states</li>
        <li>Avoid learning from static, repetitive data</li>
        <li>A basic rule: refresh or realign the data every day before you start recording</li>
      </ul>

      <h3>Attention to Detail</h3>
      <ul>
        <li>Avoid filling in generic keywords</li>
        <li>Invest time in curating detailed, role-specific, and contextually rich data</li>
        <li>In text boxes or address bars, fill in unique values that you can execute in your recordings</li>
      </ul>

      <h3>Use the Internet to Help with Data Population</h3>
      <ul>
        <li>Use LLMs like ChatGPT to generate large datasets (e.g., Excel spreadsheets)</li>
        <li>Use Stack Overflow to find code examples for debugging scenarios</li>
        <li>Use Reddit to understand different types of user challenges</li>
        <li>Research to ensure the data you add is relevant and representative of real-world usage</li>
      </ul>

      <h2>Illustrative Examples</h2>

      <h3>Google Sheets Example</h3>
      <div className="example-box">
        <p><strong>Prompt</strong>: "Remove the rows where the Sales date is before 2024"</p>
        <p><strong>Well-Populated Google Sheet</strong>:</p>
        <ul>
          <li>Contains multiple columns with dates</li>
          <li>Has a complex dataset with various data types</li>
          <li>Includes realistic business information</li>
        </ul>
        <p><strong>Poorly Populated Google Sheet</strong>:</p>
        <ul className="mb-0">
          <li>Contains only one column with dates</li>
          <li>Has minimal data</li>
          <li>Presents an overly simple task for Ace</li>
        </ul>
      </div>

      <h3>Trello Example</h3>
      <div className="example-box">
        <p><strong>Prompt</strong>: "Move the card expense reports from Q2 key initiatives to the short-term priorities list"</p>
        <p><strong>Well-Populated Board</strong>:</p>
        <ul>
          <li>Multiple lists with fully developed content</li>
          <li>Requires Ace to search and find the correct card</li>
          <li>Challenges Ace to determine where the card needs to be moved</li>
        </ul>
        <p><strong>Poorly Populated Board</strong>:</p>
        <ul className="mb-0">
          <li>Just one card under the Q2 Key Initiatives list</li>
          <li>Straightforward and obvious task</li>
          <li>No complexity to navigate</li>
        </ul>
      </div>

      <h2>Implications for Ace Training</h2>

      <h3>Enhanced Adaptability</h3>
      <p>
        Exposure to a wide array of data setups and user environments enables Ace to better adapt to
        real-world challenges.
      </p>

      <h3>Improved Navigation</h3>
      <p>
        The diversity in data fields and user scenarios trains Ace to efficiently manage and operate within
        complex digital ecosystems.
      </p>

      <h3>Robust Learning</h3>
      <p>
        A well-rounded dataset that accurately reflects the diversity of user interactions helps prevent
        potential oversights in Ace's learning process.
      </p>

      <div className="highlight-box">
        <p className="mb-0">
          By focusing on creating rich, diverse data environments, you're not just filling in boxes - you're
          setting up Ace to tackle real-world challenges effectively. Every thoughtful detail you add helps
          build an agent that's ready to adapt and thrive in any situation.
        </p>
      </div>
    </>
  );
}

function PromptsContent() {
  return (
    <>
      <h1>Prompts: Instructions and Annotations</h1>

      <p>
        For Trainers working with Fluxe and Engine, understanding the difference between Instructional
        Prompts and Annotation Prompts is essential. This guide will clarify how and when to use each type of
        prompt in your recording process.
      </p>

      <h2>Understanding the Types of Prompts</h2>

      <h3>Instruction Prompts</h3>
      <p>
        Instruction Prompts are what you enter into Fluxe before you start recording. They represent the
        overall task you'll be demonstrating.
      </p>

      <div className="highlight-box">
        <p><strong>Key Characteristics:</strong></p>
        <ul className="mb-0">
          <li>Entered in Fluxe before starting the recording</li>
          <li>Represent the complete task from beginning to end</li>
          <li>Appear under the "Instruction" section on Engine</li>
          <li>Required for every recording</li>
        </ul>
      </div>

      <div className="example-box">
        <p><strong>Example:</strong></p>
        <p className="mb-0">
          For the task of organizing project dependencies in Asana, your Instruction Prompt might be:
          "Establish dependencies and timeline view for a multi-step project"
        </p>
      </div>

      <h3>Annotation Prompts</h3>
      <p>
        Annotation Prompts are added after recording when reviewing your content in Engine. They allow you to
        break down a larger recording into smaller, more specific segments.
      </p>

      <div className="highlight-box">
        <p><strong>Key Characteristics:</strong></p>
        <ul className="mb-0">
          <li>Added in Engine after the recording is complete</li>
          <li>Break down complex tasks into smaller components</li>
          <li>Help Ace understand specific steps within a larger process</li>
          <li>Particularly useful for recordings longer than 2 minutes</li>
        </ul>
      </div>

      <div className="example-box">
        <p><strong>Example:</strong></p>
        <p>
          For the Instruction Prompt "Establish dependencies and timeline view for a multi-step project,"
          you might add these Annotation Prompts to specific segments:
        </p>
        <ol className="mb-0">
          <li>"Create task dependencies between the research and design phases"</li>
          <li>"Set up timeline view to display all project tasks chronologically"</li>
          <li>"Adjust task durations to reflect accurate workload"</li>
        </ol>
      </div>

      <h2>When to Use Each Type of Prompt</h2>

      <h3>When to Use Only Instruction Prompts:</h3>
      <ul>
        <li>For shorter recordings (under 2 minutes)</li>
        <li>When the task is straightforward with a single clear objective</li>
        <li>When the process doesn't involve multiple distinct operations</li>
      </ul>

      <h3>When to Add Annotation Prompts:</h3>
      <ul>
        <li>For longer recordings (over 2 minutes)</li>
        <li>When a recording involves multiple distinct actions or techniques</li>
        <li>When different parts of the recording demonstrate different features</li>
        <li>When you want to highlight specific methodologies or approaches</li>
      </ul>

      <h2>Best Practices</h2>
      <ol>
        <li><strong>Be Consistent</strong>: Make sure every recording has an Instruction Prompt</li>
        <li><strong>Be Specific</strong>: Each prompt should clearly describe the exact action being performed</li>
        <li><strong>Be Concise</strong>: Use direct, command-style language
          <ul>
            <li>Ideal Instruction Prompts are approximately 6 words in length</li>
            <li>Focus on essential information only</li>
          </ul>
        </li>
        <li><strong>Break Down Complex Tasks</strong>: Use Annotations to segment recordings appropriately</li>
        <li><strong>Maintain Clarity</strong>: Ensure Annotation Prompts clearly relate to their specific segments</li>
      </ol>

      <h2>Step-by-Step Process</h2>

      <h3>1. Before Recording:</h3>
      <ul>
        <li>Craft a clear Instruction Prompt that covers the entire task</li>
        <li>Enter this prompt in Fluxe before starting your recording</li>
      </ul>

      <h3>2. During Recording:</h3>
      <ul>
        <li>Complete the task as efficiently as possible</li>
        <li>Consider which segments might benefit from annotations</li>
      </ul>

      <h3>3. After Recording in Engine:</h3>
      <ul>
        <li>Review your recording to identify distinct segments</li>
        <li>For longer or complex recordings, add Annotation Prompts to appropriate segments</li>
        <li>Set start and end points for each annotation carefully</li>
        <li>Write clear, concise Annotation Prompts for each segment</li>
      </ul>

      <div className="highlight-box">
        <p className="mb-0">
          By effectively using both Instruction Prompts and Annotation Prompts, Trainers can create
          training data that gives Ace a clear understanding of both overall tasks and the specific steps
          required to complete them.
        </p>
      </div>
    </>
  );
}

function PromptingBasicsContent() {
  return (
    <>
      <h1>Prompting Basics</h1>

      <h2>Objective: Mastering Prompt Creation</h2>
      <p>
        This guide will help Trainers understand how to craft clear, effective, and executable prompts
        for Ace. Following these guidelines will help you refine your prompt-writing skills and create
        high-quality training data.
      </p>

      <h2>Understanding Prompts for Computer Use Agents</h2>

      <h3>Definition and Purpose</h3>
      <p>
        Prompts designed for computer use agents are the digital equivalent of clear, concise instructions
        given to a highly skilled personal assistant. These prompts serve as the bridge between human intent
        and AI execution.
      </p>

      <h3>Key Aspects:</h3>
      <ol>
        <li><strong>Task-oriented</strong> - Each prompt is focused on accomplishing a specific, actionable task</li>
        <li><strong>Precise language</strong> - Uses clear, direct language and action verbs (e.g., "schedule", "send", "organize")</li>
        <li><strong>Context-aware</strong> - Includes the necessary environmental or situational details</li>
        <li><strong>Parameter-driven</strong> - Specifies required inputs, constraints, or conditions</li>
        <li><strong>Platform-specific</strong> - Tailored to work within the confines of particular software systems</li>
      </ol>

      <h2>Basic Prompt Structure</h2>
      <div className="highlight-box">
        <p className="mb-0 text-lg font-semibold">
          [Action Verb] + [Task Object] + [Location/Platform] + [Timing] + [Additional Parameters]
        </p>
      </div>

      <h3>Key Prompt Elements</h3>
      <table className="w-full border-collapse border border-zinc-700 my-6">
        <thead>
          <tr className="bg-zinc-800">
            <th className="border border-zinc-700 p-3 text-left">Element</th>
            <th className="border border-zinc-700 p-3 text-left">Intention</th>
            <th className="border border-zinc-700 p-3 text-left">Example</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-zinc-700 p-3">Action</td>
            <td className="border border-zinc-700 p-3">Clearly define the task to be performed</td>
            <td className="border border-zinc-700 p-3">"Send a payment reminder email..."</td>
          </tr>
          <tr className="bg-zinc-800/30">
            <td className="border border-zinc-700 p-3">Context</td>
            <td className="border border-zinc-700 p-3">Provide relevant environmental information</td>
            <td className="border border-zinc-700 p-3">"...using HubSpot templates, targeting overdue invoices"</td>
          </tr>
          <tr>
            <td className="border border-zinc-700 p-3">Constraints</td>
            <td className="border border-zinc-700 p-3">Specify limitations or requirements</td>
            <td className="border border-zinc-700 p-3">"Exclude clients with pending disputes"</td>
          </tr>
        </tbody>
      </table>

      <h2>Examples by Task Type</h2>

      <h3>Scheduling</h3>
      <div className="example-box">
        <p><strong className="text-green-400">✓ Good:</strong> "schedule a team meeting for next tuesday at 2 PM on Zoom."</p>
        <p className="mb-0"><strong className="text-red-400">✗ Bad:</strong> "set up a meeting on Zoom."</p>
      </div>

      <h3>Reminders</h3>
      <div className="example-box">
        <p><strong className="text-green-400">✓ Good:</strong> "remind me to call mom tomorrow at 6 pm."</p>
        <p className="mb-0"><strong className="text-red-400">✗ Bad:</strong> "remind me about the call later."</p>
      </div>

      <h3>File Management</h3>
      <div className="example-box">
        <p><strong className="text-green-400">✓ Good:</strong> "move all pdf files from downloads folder to work documents folder."</p>
        <p className="mb-0"><strong className="text-red-400">✗ Bad:</strong> "organize all of my files."</p>
      </div>

      <h3>Emails</h3>
      <div className="example-box">
        <p><strong className="text-green-400">✓ Good:</strong> "send a thank you email to matthewjohn09@gmail.com for the dolphin project proposal."</p>
        <p className="mb-0"><strong className="text-red-400">✗ Bad:</strong> "email John about the proposal."</p>
      </div>

      <h2>Best Practices</h2>

      <h3>Do's:</h3>
      <ul>
        <li>Use simple, natural and conversational prompts</li>
        <li>Use tool-specific jargon and syntax (e.g., @mention in Slack, #tags in Asana)</li>
        <li>Name files or folders exactly: "Q4_Report.docx" not just "the report"</li>
      </ul>

      <h3>Don'ts:</h3>
      <ul>
        <li>Use vague terms: ❌ "Handle files sometime today" → ✅ "Move *.csv files to Backup folder by 5 PM"</li>
        <li>Assume the agent knows context without specifying it</li>
      </ul>

      <h2>Contextual vs. Non-Contextual Actions</h2>

      <h3>Contextual Tasks</h3>
      <p>
        Tasks you can start working on immediately in your current view or screen. No extra steps are required
        before you can begin the task.
      </p>

      <h3>Non-Contextual Tasks</h3>
      <p>
        Tasks that require setup or navigation first. You have to go to another page, change a mode, or perform
        certain preliminary steps before you can start the task.
      </p>

      <h2>Examples of Contextual vs. Non-Contextual Tasks</h2>

      <h3>Canva Example</h3>
      <div className="example-box">
        <p><strong>Contextual</strong></p>
        <ul>
          <li>Prompt: "Change the font of eco-conscious heading to sigher"</li>
          <li>Starting condition: Design is already open in Canva</li>
        </ul>
        <p><strong>Non-Contextual</strong></p>
        <ul className="mb-0">
          <li>Prompt: "Change the font of eco-conscious heading to sigher <strong>on canva</strong>"</li>
          <li>Starting condition: Starting from desktop or anywhere outside the design</li>
          <li>Note the addition of "on canva" to help Ace understand navigation is needed</li>
        </ul>
      </div>

      <h3>Trello Example</h3>
      <div className="example-box">
        <p><strong>Contextual</strong></p>
        <ul>
          <li>Prompt: "Mark as complete the refactor api error handling card under to-do list"</li>
          <li>Starting condition: Already on the board</li>
        </ul>
        <p><strong>Non-Contextual</strong></p>
        <ul className="mb-0">
          <li>Prompt: "Mark as complete the refactor api error handling card <strong>in seasonal promotions board</strong>"</li>
          <li>Starting condition: Starting from the Home section of Trello</li>
          <li>Note the addition of "in seasonal promotions board" to specify where to navigate</li>
        </ul>
      </div>

      <h2>The Importance of Non-Contextual Recordings</h2>
      <div className="highlight-box">
        <p className="mb-0">
          Non-contextual recordings play a key role in teaching Ace navigation on complex UI, or even from
          complicated starting conditions. As an Agent Trainer, ensuring you create both contextual and
          non-contextual recordings will help Ace develop a more robust understanding of how to navigate and
          execute tasks in various scenarios.
        </p>
      </div>

      <h2>Conclusion</h2>
      <p>
        Creating clear, effective prompts is essential for training Ace successfully. By following these
        guidelines, Trainers can craft prompts that are specific, actionable, and lead to high-quality
        training data.
      </p>
    </>
  );
}

function EvalsContent() {
  return (
    <>
      <h1>Evals: Evaluating Ace's Performance</h1>

      <h2>Purpose of Evals</h2>
      <p>
        As an Agent Trainer, you play a crucial role not only in creating training data but also in evaluating
        how well Ace performs on domain-specific tools or softwares. Evaluations (Evals) help us measure Ace's
        capabilities, identify gaps in training, and prioritize areas for improvement.
      </p>

      <h2>Creating Effective Evaluation Sets</h2>
      <p>An effective evaluation set should:</p>
      <ol>
        <li><strong>Be Comprehensive</strong>: Cover the full range of tasks users might perform with the tool</li>
        <li><strong>Include Varying Complexity</strong>: From basic operations to complex workflows</li>
        <li><strong>Reflect Real-World Usage</strong>: Represent tasks that actual users would perform</li>
        <li><strong>Test Edge Cases</strong>: Include less common but important scenarios</li>
      </ol>

      <h2>Evaluation Structure</h2>
      <p>
        Each evaluation set should consist of 10-20 prompts that collectively test Ace's ability to navigate
        and use your tool effectively. Your evaluation prompts should:
      </p>
      <ul>
        <li>Be clear and specific</li>
        <li>Ideally cover multiple features in each prompt</li>
        <li>Include success criteria</li>
        <li>Cover different starting conditions</li>
      </ul>

      <h2>Designing Your Evaluation Set</h2>
      <p>When designing your evaluation set, ask yourself:</p>
      <ul>
        <li>What would I expect Ace to be able to do with this tool?</li>
        <li>What are the most common tasks users perform?</li>
        <li>What are the more complex operations that demonstrate mastery?</li>
        <li>What edge cases should Ace be able to handle?</li>
        <li>Is there a tutorial or video guide for this task?</li>
      </ul>

      <div className="highlight-box">
        <p className="mb-0">
          <strong>Pro Tip:</strong> Tasks that have tutorials available often indicate that many users find them
          challenging, making them good benchmarks for evaluating Ace's capabilities.
        </p>
      </div>

      <h2>Coverage Requirements</h2>
      <p>Your evaluation set should ideally cover:</p>
      <ol>
        <li><strong>Core Functionality</strong>: The primary features that define the tool</li>
        <li><strong>Navigation</strong>: Moving between different parts of the interface</li>
        <li><strong>Tool-Specific Features</strong>: Specialized capabilities unique to your tool</li>
        <li><strong>Common Workflows</strong>: Typical sequences of actions users perform</li>
        <li><strong>Edge Cases</strong>: Unusual or challenging scenarios like weird resolutions or uncommon starting states</li>
      </ol>

      <h2>Recording Your Evaluations</h2>
      <p>For each evaluation prompt:</p>
      <ol>
        <li>Document your expectations clearly</li>
        <li>Note any specific starting conditions</li>
        <li>Record your own completion of the task as a reference</li>
        <li>When testing Ace, use the exact prompt text consistently</li>
      </ol>

      <h2>Evaluation Metrics</h2>
      <p>Consider these aspects when evaluating Ace's performance:</p>
      <ol>
        <li><strong>Success Rate</strong>: Did Ace complete the task correctly?</li>
        <li><strong>Efficiency</strong>: Did Ace follow an optimal path?</li>
        <li><strong>Recovery</strong>: Could Ace recover from errors or unexpected states?</li>
        <li><strong>Adaptability</strong>: Did Ace handle variations in the environment?</li>
      </ol>

      <h2>Feedback Loop</h2>
      <p>After conducting evaluations:</p>
      <ol>
        <li>Document which prompts Ace handled successfully</li>
        <li>Identify patterns in failures</li>
        <li>Create targeted training data to address specific failures</li>
        <li>Re-evaluate after new training to measure improvement</li>
      </ol>

      <div className="example-box">
        <p><strong>Example Evaluation Workflow:</strong></p>
        <ol className="mb-0">
          <li>Test Ace with 15 evaluation prompts</li>
          <li>Document results (e.g., 10 successful, 5 failed)</li>
          <li>Analyze failure patterns (e.g., all failures involve navigation)</li>
          <li>Create 25 training recordings focused on navigation (5 per failure × 5:1 rule)</li>
          <li>Re-test with same evaluation set after training</li>
          <li>Measure improvement and iterate</li>
        </ol>
      </div>

      <h2>Conclusion</h2>
      <div className="highlight-box">
        <p className="mb-0">
          Your evaluation sets are vital to ensuring Ace becomes proficient in your area of expertise. By
          creating comprehensive and thoughtful evaluations, you help us identify where Ace excels and where
          it needs additional training. Remember: The goal is to build an agent that can reliably perform the
          full range of tasks that users expect, from basic operations to complex workflows.
        </p>
      </div>
    </>
  );
}

function ChecklistContent() {
  return (
    <>
      <h1>Final Checklist</h1>

      <p>
        This checklist serves as a final verification tool for Trainers to ensure their recordings meet
        all quality standards before submission. Review these points before and after each recording session
        to maintain high data quality.
      </p>

      <h2>Recording Content Guidelines</h2>

      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-1" />
          <div>
            <p className="font-semibold text-white mb-1">References</p>
            <p className="text-zinc-400">
              Avoid referring to the platform by name in your recordings. A good recording is representative of
              real-world use cases.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-1" />
          <div>
            <p className="font-semibold text-white mb-1">Accuracy</p>
            <p className="text-zinc-400">
              Avoid typos. Although they are not a deal breaker, typos generally reduce the quality of your
              recordings.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-1" />
          <div>
            <p className="font-semibold text-white mb-1">Data Population</p>
            <p className="text-zinc-400">
              Before recording, ask yourself: Is the recording you are about to execute complex enough? Are
              the workspaces or accounts populated sufficiently to emulate a real-world use case?
            </p>
          </div>
        </div>
      </div>

      <h2>Prompt Requirements</h2>

      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-blue-500 flex-shrink-0 mt-1" />
          <div>
            <p className="font-semibold text-white mb-1">Instructional Prompts</p>
            <p className="text-zinc-400">
              Ensure your recordings include instructional prompts every time.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-blue-500 flex-shrink-0 mt-1" />
          <div>
            <p className="font-semibold text-white mb-1">Annotation Prompts</p>
            <p className="text-zinc-400">
              Use annotation prompts when the recording is longer and more complex, especially when you are
              doing multiple tasks as part of one longer task.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-blue-500 flex-shrink-0 mt-1" />
          <div>
            <p className="font-semibold text-white mb-1">Style</p>
            <p className="text-zinc-400">
              Prompts should be in the form of commands rather than requests. They must be concise and to
              the point.
            </p>
          </div>
        </div>
      </div>

      <h2>Technical Requirements</h2>

      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-purple-500 flex-shrink-0 mt-1" />
          <div>
            <p className="font-semibold text-white mb-1">Tagging</p>
            <p className="text-zinc-400 mb-2">
              Add relevant tags to your recordings. Every recording should have at least two tags:
            </p>
            <ul className="text-zinc-400 space-y-1">
              <li>• One tool-tag (e.g., "tool-sheets")</li>
              <li>• One op-tool-operation tag (e.g., "op-sheets-formatting")</li>
              <li>• Additional relevant tags as needed</li>
            </ul>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-purple-500 flex-shrink-0 mt-1" />
          <div>
            <p className="font-semibold text-white mb-1">Ending Recordings</p>
            <p className="text-zinc-400">
              Always end your recordings using the shortcut <code>CMD+CTRL+SHIFT+R</code> rather than by
              clicking the "Stop Recording" button on Fluxe.
            </p>
          </div>
        </div>
      </div>

      <h2>System Requirements</h2>

      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-orange-500 flex-shrink-0 mt-1" />
          <div>
            <p className="font-semibold text-white mb-1">macOS</p>
            <p className="text-zinc-400">
              Ensure that your MacBook is updated to the latest macOS version.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-orange-500 flex-shrink-0 mt-1" />
          <div>
            <p className="font-semibold text-white mb-1">Upload Time</p>
            <p className="text-zinc-400">
              Install an app like Caffeine, and keep your MacBook on for a while to allow your recordings to
              finish uploading. Sometimes, due to slow upload speeds, some recordings might not be fully
              uploaded to Engine.
            </p>
          </div>
        </div>
      </div>

      <h2>Final Verification</h2>
      <div className="warning-box">
        <p className="font-semibold text-white mb-2">Before concluding your recording session, verify that:</p>
        <ul className="mb-0 space-y-1">
          <li>✓ All recordings have been properly tagged</li>
          <li>✓ Recordings have been ended with the correct keyboard shortcut</li>
          <li>✓ Complex tasks have appropriate annotations added in Engine</li>
          <li>✓ Any problematic recordings have been flagged</li>
          <li>✓ Your Mac remains on long enough to complete uploads</li>
        </ul>
      </div>

      <div className="highlight-box mt-6">
        <p className="mb-0">
          Following this checklist will help maintain the high quality of training data needed for Ace to
          learn effectively from your expertise.
        </p>
      </div>

      <h2>Questions or Concerns?</h2>
      <p>
        If you have any questions or need clarification about any part of the training process, please reach
        out to <a href="mailto:training.queries@generalagents.com">training.queries@generalagents.com</a> for
        assistance.
      </p>
    </>
  );
}
