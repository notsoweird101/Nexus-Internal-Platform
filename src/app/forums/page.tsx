"use client";

import React, { Suspense } from 'react';
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import PostModal from "./Components/postModal";
import useFirebaseData from "../hooks/useFirebaseData";
import { motion, AnimatePresence } from "framer-motion";
import { useServerSession } from "../_providers/SessionClientProvider";
import { IoCodeWorking, IoCreateOutline, IoHammerSharp, IoLogoElectron } from "react-icons/io5";
import { FiMessageSquare } from "react-icons/fi";
import {
  AiFillNotification,
  AiOutlineCoffee,
  AiFillTwitterSquare,
  AiFillSpotify,
  AiOutlineAliwangwang,
} from "react-icons/ai";
import { GiCardRandom, GiTrophyCup, GiCubes } from "react-icons/gi";
import { FaTools, FaBug, FaRegFileCode } from "react-icons/fa";
import {
  MdAddAPhoto,
  MdBuild,
  MdNewReleases,
  MdBugReport,
  MdArchitecture,
  MdCampaign,
  MdOutlineMovieCreation,
  MdBrandingWatermark,
} from "react-icons/md";
import { LuBrainCircuit } from "react-icons/lu";
import { BiSolidCool, BiSupport } from "react-icons/bi";
import { VscAzureDevops, VscReferences } from "react-icons/vsc";
import { PiBugDroidFill } from "react-icons/pi";
import aceicon from "../../../public/square-logo.png";
import { SiTestrail } from "react-icons/si";
import { GoTools } from "react-icons/go";
import { TbSocial } from "react-icons/tb";

interface Forum {
  title: string;
  description: string;
}


const categoryIcons: Record<string, JSX.Element> = {
  general: <GiCubes size={24} />,
  ace: <Image src={aceicon} alt="Ace Icon" width={24} height={24} className="object-contain" />,
  fluxe: <IoHammerSharp size={24} />,
  engine: <FaTools size={24} />,
  teachMode: <IoLogoElectron size={24} />,
  engineering: <FaTools size={24} />,
  marketing: <MdAddAPhoto size={24} />,
};

const forumIconsByCategory: Record<string, Record<string, JSX.Element>> = {
  general: {
    "# announcements": <AiFillNotification size={24} />,
    "# discussions": <AiOutlineCoffee size={24} />,
    "# introductions": <AiOutlineAliwangwang size={24} />,
    "# news": <AiFillTwitterSquare size={24} />,
    "# random": <GiCardRandom size={24} />,
    "# suggestions": <AiFillSpotify size={24} />,
  },
  ace: {
    "# cool executions": <BiSolidCool size={24} />,
    "# dev build": <IoCodeWorking size={24} />,
    "# ideation": <LuBrainCircuit size={24} />,
    "# prod build": <MdBuild size={24} />,
    "# support": <BiSupport size={24} />,
    "# usecases": <MdNewReleases size={24} />,
  },
  fluxe: {
    "# bug report": <PiBugDroidFill size={24} />,
    "# discussions": <AiOutlineCoffee size={24} />,
    "# support": <BiSupport size={24} />,
  },
  engine: {
    "# bug report": <FaBug size={24} />,
    "# discussions": <AiOutlineCoffee size={24} />,
    "# support": <BiSupport size={24} />,
  },
  teachMode: {
    "# bug report": <MdBugReport size={24} />,
    "# discussions": <AiOutlineCoffee size={24} />,
    "# support": <BiSupport size={24} />,
  },
  engineering: {
    "# discussions": <AiOutlineCoffee size={24} />,
    "# devops": <VscAzureDevops size={24} />,
    "# testing": <SiTestrail size={24} />,
    "# architecture": <MdArchitecture size={24} />,
    "# tools": <GoTools size={24} />,
    "# code-reviews": <FaRegFileCode size={24} />,
  },
  marketing: {
    "# campaigns": <MdCampaign size={24} />,
    "# social-media": <TbSocial size={24} />,
    "# content-creation": <MdOutlineMovieCreation size={24} />,
    "# branding": <MdBrandingWatermark size={24} />,
    "# references": <VscReferences size={24} />,
    "# strategies": <GiTrophyCup size={24} />,
  },
};

// Optimized Skeleton Loading Component
const SkeletonLoading = () => (
  <div className="max-h-[95vh] w-full text-white pt-8 px-4 md:px-10 font-manrope">
    <div className="md:min-w-6xl mx-auto border border-zinc-800 rounded-lg lg:min-w-8xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="bg-zinc-900/60 py-10 text-center border-b border-zinc-800"
      >
        <div className="h-10 w-40 bg-zinc-800 animate-pulse rounded-md mx-auto"></div>
      </motion.div>

      <div className="flex flex-col bg-zinc-900 max-h-[70vh] overflow-y-auto scrollbar-hide">
        {Array.from({ length: 4 }).map((_, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: idx * 0.1 }}
            className={`p-8 border-b border-zinc-800 animate-pulse ${idx > 0 ? 'border-t border-zinc-700' : ''}`}
          >
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 bg-zinc-800 rounded-xl"></div>
              <div className="h-8 w-1/4 bg-zinc-800 rounded-md"></div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 md:grid-cols-2 gap-6">
              {Array.from({ length: 6 }).map((_, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, delay: (idx * 0.1) + (index * 0.05) }}
                  className="p-8 bg-zinc-800 border border-zinc-700 rounded-lg"
                >
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 bg-zinc-700 rounded-lg"></div>
                    <div className="flex-1">
                      <div className="h-6 bg-zinc-700 rounded-md w-3/4 mb-3"></div>
                      <div className="h-4 bg-zinc-700 rounded-md w-full"></div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  </div>
);

// Enhanced Content Component with Better Zinc Theme
// Content Component with Updated Forum Table and Card Styling
function ForumsContent() {
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [forceShowContent, setForceShowContent] = useState(false);

  // ✅ FIXED: Use Realtime Database for categories
  const { data: forumData, loading } = useFirebaseData("categories", 0, "rtdb");
  const { session } = useServerSession();

  // ✅ Use server session for user type
  const userType = session?.userType || "member";

  // ✅ TIMEOUT: Force show content after 10 seconds if still loading
  React.useEffect(() => {
    const timeout = setTimeout(() => {
      if (loading && !forumData) {
        console.warn('🔧 Forums: Forcing content display after timeout');
        setForceShowContent(true);
      }
    }, 10000);

    return () => clearTimeout(timeout);
  }, [loading, forumData]);

  console.log('🔧 Forums DEBUG:', {
    userType,
    sessionUserType: session?.userType,
    loading,
    forumDataExists: !!forumData,
    forumDataKeys: forumData ? Object.keys(forumData) : null,
    forumDataSample: forumData ? JSON.stringify(forumData).substring(0, 200) : null
  });

  const filteredCategoryOrder = () => {
    // ✅ FIXED: Check for admin-level user types
    const isAdminLevel = userType === "ADMIN" || userType === "General Agents" || userType === "admin";
    if (isAdminLevel) {
      return ["general", "ace", "fluxe", "engine", "engineering", "marketing"];
    }

    // ✅ Check for TL-level user types
    const allowedUserTypes = ["Agent Trainer TL", "Domain Expert TL", "In-House Team TL"];
    const isTLLevel = allowedUserTypes.includes(userType) ||
                     userType?.toLowerCase().includes('tl') ||
                     userType?.toLowerCase().includes('team lead');

    return isTLLevel
      ? ["general", "ace", "fluxe", "engine", "engineering"] // TLs get most categories
      : ["general", "ace", "fluxe", "engine"]; // Regular users get basic categories
  };

  const categoryOrder = filteredCategoryOrder();
  const handleOpenPostModal = () => setIsPostModalOpen(true);

  // ✅ FIXED: Show loading only if actually loading and not forced
  if ((loading || !forumData) && !forceShowContent) {
    return <SkeletonLoading />;
  }

  // ✅ FALLBACK: If no data and forced, show empty state
  if (!forumData && forceShowContent) {
    return (
      <div className="max-h-[95vh] w-full text-white pt-8 px-4 md:px-10 font-manrope">
        <div className="md:min-w-6xl mx-auto border border-zinc-800 rounded-lg lg:min-w-8xl">
          <div className="bg-zinc-900/70 py-10 text-center border-b border-zinc-800">
            <h1 className="text-4xl font-bold text-zinc-100">FORUMS</h1>
          </div>
          <div className="flex flex-col bg-zinc-800/70 backdrop-blur-sm p-8 text-center">
            <p className="text-zinc-400">Unable to load forum data. Please try refreshing the page.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="max-h-[95vh] w-full text-white pt-8 px-4 md:px-10 font-manrope"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="md:min-w-6xl mx-auto border border-zinc-800 rounded-lg lg:min-w-8xl"
        >
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="bg-zinc-900/70 py-10 text-center border-b border-zinc-800"
          >
            <h1 className="text-4xl font-bold text-zinc-100">FORUMS</h1>
          </motion.div>

          {/* Updated main forum table with zinc-800/70 */}
          <div className="flex flex-col bg-zinc-800/70 backdrop-blur-sm max-h-[70vh] overflow-y-auto scrollbar-hide">
            <AnimatePresence>
              {categoryOrder.map((key, categoryIndex) => {
                const section = forumData[key];
                if (!section) {
                  return (
                    <motion.div
                      key={key}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.4, delay: categoryIndex * 0.1 }}
                      className={`p-6 border-b border-zinc-700/50 ${categoryIndex > 0 ? 'border-t border-zinc-700/50' : ''}`}
                    >
                      <div className="animate-pulse">
                        <div className="bg-zinc-700 h-6 mb-4 w-1/6 rounded-md"></div>
                        <div className="grid grid-cols-1 lg:grid-cols-3 md:grid-cols-2 gap-4">
                          {Array.from({ length: 6 }).map((_, index) => (
                            <div key={index} className="bg-zinc-700 h-20 rounded-md mb-4"></div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  );
                }

                return (
                  <motion.div
                    key={key}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.6, delay: categoryIndex * 0.1 }}
                    className={`p-8 border-b border-zinc-700/50 bg-zinc-900/20 hover:bg-zinc-800/20 transition-all duration-300 ${categoryIndex > 0 ? 'border-t border-zinc-700/50' : ''}`}
                  >
                    <motion.div
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.5, delay: categoryIndex * 0.1 + 0.2 }}
                      className="flex items-center gap-4 mb-8 text-white"
                    >
                      <motion.span
                        whileHover={{ scale: 1.1, rotate: 5 }}
                        transition={{ type: "spring", stiffness: 300, damping: 20 }}
                        className="text-2xl bg-zinc-700/80 p-3 rounded-xl border border-zinc-600/60 shadow-lg hover:border-zinc-500/70"
                      >
                        {categoryIcons[key]}
                      </motion.span>
                      <h2 className="font-semibold text-2xl text-zinc-100">
                        {section.name}
                      </h2>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.8, delay: categoryIndex * 0.1 + 0.4 }}
                      className="grid grid-cols-1 lg:grid-cols-3 md:grid-cols-2 gap-6"
                    >
                      <AnimatePresence>
                        {section.forums &&
                          Object.entries(section.forums).map(([forumKey, forum], forumIndex) => {
                            const typedForum = forum as Forum;
                            const forumIcon = forumIconsByCategory[key]?.[typedForum.title] || <FiMessageSquare size={24} />;
                            return (
                              <motion.div
                                key={forumKey}
                                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.9, y: -20 }}
                                transition={{
                                  duration: 0.5,
                                  delay: categoryIndex * 0.1 + forumIndex * 0.05,
                                  type: "spring",
                                  stiffness: 300,
                                  damping: 25
                                }}
                                whileHover={{
                                  scale: 1.02,
                                  y: -5,
                                  transition: { duration: 0.2 }
                                }}
                                whileTap={{ scale: 0.98 }}
                              >
                                <Link href={`/forums/${section.CatID}/${forumKey}`}>
                                  {/* Updated cards with darker tone */}
                                  <div className="group flex items-center gap-6 p-8 bg-zinc-950/30 border border-zinc-700/60 rounded-lg hover:bg-zinc-900/90 transition-all duration-300 hover:shadow-lg hover:shadow-zinc-900/30 hover:border-zinc-600/70 cursor-pointer">
                                    <motion.div
                                      whileHover={{ scale: 1.1, rotate: 10 }}
                                      transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                      className="bg-zinc-800/80 p-5 rounded-lg border border-zinc-700/50 group-hover:border-zinc-600/60 transition-all duration-300 shadow-sm"
                                    >
                                      <div className="text-zinc-200 group-hover:text-zinc-100 transition-colors">
                                        {forumIcon}
                                      </div>
                                    </motion.div>
                                    <div>
                                      <h3 className="font-semibold text-lg text-zinc-100 group-hover:text-white transition-colors">
                                        {typedForum.title}
                                      </h3>
                                      <p className="text-sm text-zinc-400 mt-2 line-clamp-2 group-hover:text-zinc-300 transition-colors">
                                        {typedForum.description || "Join the discussion"}
                                      </p>
                                    </div>
                                  </div>
                                </Link>
                              </motion.div>
                            );
                          })}
                      </AnimatePresence>
                    </motion.div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>

      {/* Rest of your component remains the same */}
      <motion.div
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.8, type: "spring", stiffness: 300 }}
        className="fixed bottom-6 right-6 z-50 group"
      >
        <motion.button
          type="button"
          onClick={handleOpenPostModal}
          className="bg-zinc-800 hover:bg-zinc-700 text-zinc-100 p-4 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-zinc-600 focus:ring-offset-2 focus:ring-offset-zinc-950 border border-zinc-700 hover:border-zinc-600"
          aria-label="Create a new post"
          whileHover={{ scale: 1.1, rotate: 5 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
        >
          <IoCreateOutline className="text-2xl" />
        </motion.button>

      </motion.div>

      <PostModal isOpen={isPostModalOpen} setIsOpen={setIsPostModalOpen} />
    </>
  );
}


// Main component with Suspense
export default function ForumsPage() {
  return (
    <Suspense fallback={<SkeletonLoading />}>
      <ForumsContent />
    </Suspense>
  );
}
