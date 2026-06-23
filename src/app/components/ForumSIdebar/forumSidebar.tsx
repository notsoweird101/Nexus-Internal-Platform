"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { get, ref, onChildAdded, off } from "firebase/database";
import Link from "next/link";
import {
  IoChevronDown,
  IoChevronForward,
  IoHammerSharp,
  IoLogoElectron,
  IoCodeWorking,
} from "react-icons/io5";
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { FiMessageSquare } from "react-icons/fi";
import Image from "next/image";
import aceicon from "../../../../public/square-logo.png";
import {
  AiFillNotification,
  AiOutlineCoffee,
  AiOutlineAliwangwang,
  AiFillTwitterSquare,
  AiFillSpotify,
  AiOutlineSetting,
} from "react-icons/ai";
import { GiCardRandom, GiCubes, GiTrophyCup } from "react-icons/gi";
import { PiBugDroidFill } from "react-icons/pi";
import { LuBrainCircuit } from "react-icons/lu";
import { FaTools, FaBug } from "react-icons/fa";
import {
  MdAddAPhoto,
  MdNewReleases,
  MdBuild,
  MdBugReport,
} from "react-icons/md";
import { VscReferences } from "react-icons/vsc";
import { BiSolidCool, BiSupport } from "react-icons/bi";
import { database } from "@/app/utils/init-firebase";
import { usePathname } from "next/navigation";
import SkeletonLoader from "../SkeletonLoader/SkeletonLoader";
import { setCache, getCache } from "@/app/utils/cacheManager";
import { useForumData } from "@/app/context/ForumContext";
import { useServerSession } from "@/app/_providers/SessionClientProvider";

interface Forum {
  title: string;
  description: string;
}

interface Category {
  CatID: any;
  name: string;
  forums: Record<string, Forum>;
}

const SkeletonChevron = () => (
  <div className="w-4 h-4 ml-16 bg-zinc-700 rounded-sm animate-pulse">
    <div className="w-2 h-2 mx-auto mt-1 border-r border-b border-zinc-600 transform rotate-45"></div>
  </div>
);

const categoryIcons: Record<string, JSX.Element> = {
  general: <GiCubes size={22} />,
  ace: (
    <Image src={aceicon} alt="Ace Icon" width={22} className="object-contain" />
  ),
  fluxe: <IoHammerSharp size={22} />,
  engine: <AiOutlineSetting size={22} />,
  TeachMod: <IoLogoElectron size={22} />,
  engineering: <FaTools size={22} />,
  marketing: <MdAddAPhoto size={22} />,
};

const forumIconsByCategory: Record<string, Record<string, JSX.Element>> = {
  general: {
    "# announcements": <AiFillNotification size={21} />,
    "# discussions": <AiOutlineCoffee size={21} />,
    "# introductions": <AiOutlineAliwangwang size={21} />,
    "# news": <AiFillTwitterSquare size={21} />,
    "# random": <GiCardRandom size={21} />,
    "# suggestions": <AiFillSpotify size={21} />,
  },
  ace: {
    "# cool executions": <BiSolidCool size={21} />,
    "# dev build": <IoCodeWorking size={21} />,
    "# ideation": <LuBrainCircuit size={21} />,
    "# prod build": <MdBuild size={21} />,
    "# support": <BiSupport size={21} />,
    "# usecases": <MdNewReleases size={21} />,
  },
  fluxe: {
    "# bug report": <PiBugDroidFill size={21} />,
    "# discussions": <AiOutlineCoffee size={21} />,
    "# support": <BiSupport size={21} />,
  },
  engine: {
    "# bug report": <FaBug size={21} />,
    "# discussions": <AiOutlineCoffee size={21} />,
    "# support": <BiSupport size={21} />,
  },
  TeachMod: {
    "# bug report": <MdBugReport size={21} />,
    "# discussions": <AiOutlineCoffee size={21} />,
    "# support": <BiSupport size={21} />,
  },
  engineering: {
    "# discussions": <AiOutlineCoffee size={21} />,
    "# placeholder_1": <FiMessageSquare size={21} />,
    "# placeholder_2": <FiMessageSquare size={21} />,
    "# placeholder_3": <FiMessageSquare size={21} />,
    "# placeholder_4": <FiMessageSquare size={21} />,
    "# placeholder_5": <FiMessageSquare size={21} />,
  },
  marketing: {
    "# placeholder_1": <FiMessageSquare size={21} />,
    "# placeholder_2": <FiMessageSquare size={21} />,
    "# placeholder_3": <FiMessageSquare size={21} />,
    "# placeholder_4": <FiMessageSquare size={21} />,
    "# references": <VscReferences size={21} />,
    "# strategies": <GiTrophyCup size={21} />,
  },
};

const categoryOrder = [
  "general",
  "ace",
  "fluxe",
  "engine",
  "TeachMod",
  "engineering",
  "marketing",
];

const ForumSidebar = () => {
  // const router = useRouter();
  // const [isPending, startTransition] = useTransition();
  const { forumData, postCounts, isLoading } = useForumData();
  const [openCategories, setOpenCategories] = useState<Set<unknown>>(new Set());
  const previousCategoryRef = useRef<string | null>(null);

  // ✅ FIXED: Use server session instead of localStorage
  const { session } = useServerSession();
  const userType = session?.userType || "member";
  // const [isLoading, setIsLoading] = useState(true);
  // const [dataFetched, setDataFetched] = useState(false); // Flag to prevent infinite fetching

  const pathname = usePathname();
  const pathSegments = pathname?.split("/") || [];
  const activeCategoryId = pathSegments[2];
  const activeForumId = pathSegments[3];


  // ✅ FIXED: Filter categories based on user type with proper admin detection
  const filteredCategoryOrder = useMemo(() => {
    // ✅ Check for admin-level user types
    const isAdminLevel = userType === "ADMIN" || userType === "General Agents" || userType === "admin";
    if (isAdminLevel) {
      return categoryOrder;
    }

    // ✅ Check for TL-level user types
    const allowedUserTypes = [
      "Agent Trainer TL",
      "Domain Expert TL",
      "In-House Team TL",
    ];
    const isTLLevel = allowedUserTypes.includes(userType) ||
                     userType?.toLowerCase().includes('tl') ||
                     userType?.toLowerCase().includes('team lead');

    if (isTLLevel) {
      return categoryOrder.filter((category) => category !== "qa_audits");
    }

    // Regular users get basic categories
    return categoryOrder.filter(
      (category) =>
        !["engineering", "marketing", "qa_audits"].includes(category)
    );
  }, [userType]); // Only recalculate when userType changes

  // Fetch forum data once
//  useEffect(() => {
//     const fetchForumData = async () => {
//       if (dataFetched) return; // Prevent multiple fetches

//       setIsLoading(true);
//       const cachedForumData = await getCache('forum_sidebar_data');
//       const cachedPostCounts = await getCache('forum_sidebar_counts');
      
//       if (cachedForumData && cachedPostCounts) {
//         setForumidData(cachedForumData);
//         setPostCounts(cachedPostCounts);
//         setIsLoading(false);
//         setDataFetched(true);
//         return;
//       }
//       try {
//         const forumDataRef = ref(database, "categories");
//         const forumDataSnapshot = await get(forumDataRef);
//         const counts: Record<string, number> = {};

//         if (forumDataSnapshot.exists()) {
//           const categories = forumDataSnapshot.val();

//           // Batch process all categories and forums
//           const fetchPromises = [];

//           for (const catKey in categories) {
//             const forums = categories[catKey].forums;
//             if (!forums) continue;

//             for (const fid in forums) {
//               const postsRef = ref(
//                 database,
//                 `post/${categories[catKey].CatID}/${fid}`
//               );

//               const promise = get(postsRef).then((postsSnap) => {
//                 const key = `${categories[catKey].CatID}_${fid}`;
//                 counts[key] = postsSnap.exists()
//                   ? Object.keys(postsSnap.val()).length
//                   : 0;
//               });

//               fetchPromises.push(promise);
//             }
//           }
//           await setCache('forum_sidebar_data', categories);
//           await setCache('forum_sidebar_counts', counts);
//           // Wait for all fetch operations to complete
//           await Promise.all(fetchPromises);

//           setForumidData(categories);
//           setPostCounts(counts);
//         }
//       } catch (error) {
//         console.error("Error fetching forum data:", error);
//       } finally {
//         setIsLoading(false);
//         setDataFetched(true); // Mark data as fetched
//       }
//     };

//     fetchForumData();
//   }, [dataFetched]);  // Only run when dataFetched changes (which is only set to true once)

  // Set open categories based on active category

  // useEffect(() => {
  //   if (Object.keys(forumData).length === 0) return;
    
  //   // On initial load, try to get from localStorage
  //   try {
  //     const savedOpenCategories = localStorage.getItem('openForumCategories');
  //     if (savedOpenCategories) {
  //       const parsed = JSON.parse(savedOpenCategories);
  //       setOpenCategories(new Set(parsed));
  //     } else if (activeCategoryId) {
  //       // If nothing in localStorage, at least open the active category
  //       setOpenCategories(new Set([activeCategoryId]));
  //     }
  //   } catch (error) {
  //     console.error('Error loading open categories:', error);
  //     if (activeCategoryId) {
  //       setOpenCategories(new Set([activeCategoryId]));
  //     }
  //   }
  // }, [forumData, activeCategoryId]);


 useEffect(() => {
    if (!activeCategoryId || !forumData[activeCategoryId]) return;
    
    // If the category has changed, update the ref
    if (previousCategoryRef.current !== activeCategoryId) {
      previousCategoryRef.current = activeCategoryId;
      
      // Ensure the new category is open without closing others
      setOpenCategories(new Set([activeCategoryId]));
      
      // Save to localStorage
      try {
        localStorage.setItem('openForumCategories', JSON.stringify([activeCategoryId]));
      } catch (error) {
        console.error('Error saving open categories:', error);
      }
    }
  }, [activeCategoryId, forumData]);



  const toggleCategory = (id: unknown) => {
    setOpenCategories(prev => {
      const updated = new Set(prev);
      if (updated.has(id)) {
        updated.delete(id);
      } else {
        updated.add(id);
      }
      
      // Save to localStorage
      try {
        localStorage.setItem('openForumCategories', JSON.stringify([...updated]));
      } catch (error) {
        console.error('Error saving open categories:', error);
      }
      
      return updated;
    });
  };

    return (
      <aside className="w-56 lg:w-64 bg-zinc-900 text-[#f0f0f0] border-r border-zinc-800 scrollbar-hide font-manrope transition-opacity duration-300 ease-in-out">
      <Link href="/forums" prefetch={true}>
        <div className="p-4 font-bold font-sans text-2xl">Forums</div>
      </Link>
      <div className="overflow-y-auto max-h-[calc(86vh-4rem)] scrollbar-hide">
        {isLoading ? (
          // Skeleton loading for categories and forums
          <>
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="mb-1">
                {/* Category skeleton */}
                <div className="px-3 py-4">
                  <div className="flex item-center justify-between">
                    <div className="flex items-center">
                      <SkeletonLoader
                        width="w-5"
                        height="h-5"
                        rounded="rounded-md"
                        className="mr-2"
                      />
                      <SkeletonLoader
                        width="w-24"
                        height="h-5"
                        rounded="rounded-md"
                      />
                      <SkeletonChevron />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </>
        ) : (
          // Actual content
          filteredCategoryOrder.map((id) => {
            const category = forumData[id];
            if (!category) return null;
            const isOpen = openCategories.has(id);

            return (
              <div key={id}>
                <button
                  className="flex items-center justify-between w-full px-3 py-4 hover:bg-zinc-800 text-base text-gray-200"
                  onClick={() => toggleCategory(id)}
                >
                  <span className="flex items-center gap-2 ">
                    {categoryIcons[id]}
                    {category.name}
                  </span>
                  {isOpen ? (
                    <IoChevronDown size={16} />
                  ) : (
                    <IoChevronForward size={16} />
                  )}
                </button>

                {isOpen && (
                  <div className="ml-5">
                    {Object.entries(category.forums || {}).map(
                      ([fid, forum]) => {
                        const key = `${category.CatID}_${fid}`;
                        const count = postCounts[key] || 0;

                        return (
                          <Link
                            key={fid}
                            href={`/forums/${category.CatID}/${fid}`}
                            className={`flex justify-between items-center gap-2 w-full text-left px-2 py-2 text-xs text-gray-200 hover:bg-zinc-700 ${
                              activeCategoryId === category.CatID &&
                              activeForumId === fid
                                ? "bg-zinc-700 text-white border-l-3 border-slate-800"
                                : ""
                            }`}
                            prefetch={true}
                          >
                            <div className="flex items-center gap-2 text-sm">
                              {forumIconsByCategory[id]?.[forum.title] || (
                                <FiMessageSquare size={16} />
                              )}
                              {forum.title}
                            </div>
                          </Link>
                        );
                      }
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      </aside>
    );
 
};

// Wrap in React.memo to prevent unnecessary rerenders
export default React.memo(ForumSidebar);