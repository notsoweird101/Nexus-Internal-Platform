"use client";
import { FiSearch } from "react-icons/fi";
import React, { use, useEffect, useState, useRef } from "react";
import Footer from "@/app/components/Footer/Footer";
import CTAButton from "../../../components/CTAButton/ctaButton";
import { get, ref, onChildAdded, off, onChildRemoved } from "firebase/database";
import { database } from "../../../utils/init-firebase";
import Link from "next/link";
import PostModal from "../../Components/postModal";
import { decryptObject } from "@/app/utils/encryption";
import { getAuth } from "firebase/auth";
import SkeletonLoader from "@/app/components/SkeletonLoader/SkeletonLoader";
import { setCache, getCache } from "@/app/utils/cacheManager";
import FilterDropdown from "@/app/components/FilterDropdown/filterdropdown";
import { useForumData } from "@/app/context/ForumContext";
import { IoIosRefresh } from "react-icons/io";
import { ForumPageSkeleton } from "@/app/forums/Components/Upload/ForumPageSkeleton";
import NotFound from "@/app/not-found";

interface ForumPageProps {
  categoryId?: string;
  forumId?: string;
  postId?: string;
}

// You can keep these interfaces here or move them to a shared types file
interface Forum {
  title: string;
  description: string;
  SubID?: string;
}

interface Post {
  userID: any;
  postId: string;
  title: string;
  description: string;
  date: string;
  time: string;
  likes: number;
  views: { count: number };
}

interface Category {
  CatID: any;
  name: string;
  forums: Record<string, Forum>;
}

const formatTimestamp = (timestamp: number): string => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  // Format as YYYY-MM-DD • HH:MM
  const formattedDate = date.toISOString().split("T")[0]; // YYYY-MM-DD
  const formattedTime = date.toTimeString().split(" ")[0].slice(0, 5); // HH:MM
  return `${formattedDate} • ${formattedTime}`;
};

const ForumPage = ({ categoryId, forumId, postId }: ForumPageProps) => {
  // Get forum data from context
  const { forumData, postCounts } = useForumData();

  const [decryptedPosts, setDecryptedPosts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [currentForumData, setCurrentForumData] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [categoryName, setCategoryName] = useState<string | null>(null);
  const [catID, setcatID] = useState("");
  const [subID, setsubID] = useState<string | null>(null);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [userInfoMap, setUserInfoMap] = useState<{ [key: string]: any }>({});
  const [allPosts, setAllPosts] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState("newest");
  const auth = getAuth();
  const currentUser = auth.currentUser;
  const [showSearch, setShowSearch] = useState(false);
  const [deletedPostIds, setDeletedPostIds] = useState<Set<string>>(new Set());
  const [isInvalidIds, setIsInvalidIds] = useState(false);

  const refreshUserData = async (userIds: string[]) => {
    if (!userIds || userIds.length === 0) return;

    try {
      // First check if we need to refresh the cache
      const usersCacheKey = `users_forum`;
      const cacheTimestampKey = `users_forum_timestamp`;

      const cachedUsers = await getCache(usersCacheKey);
      const cachedTimestamp = await getCache(cacheTimestampKey);

      // If cache is older than 5 minutes or doesn't exist, refresh it
      const now = Date.now();
      const cacheAge = cachedTimestamp ? now - cachedTimestamp : Infinity;
      const needsRefresh = !cachedUsers || cacheAge > 5 * 60 * 1000; // 5 minutes

      if (needsRefresh) {
        // Fetch fresh user data
        const invitedUsersRef = ref(database, "invitedUsers");
        const invitedUsersSnap = await get(invitedUsersRef);

        if (invitedUsersSnap.exists()) {
          const invitedUsers = invitedUsersSnap.val();

          // Update the cache with fresh data
          await setCache(usersCacheKey, invitedUsers);
          await setCache(cacheTimestampKey, now);

          // Update the user info map
          const userMap: { [key: string]: any } = {};

          // Only include required users in the map
          userIds.forEach(userId => {
            if (invitedUsers[userId]) {
              userMap[userId] = invitedUsers[userId];
            }
          });

          setUserInfoMap(userMap);
        }
      } else {
        // If we don't need a full refresh, just make sure all required users are in the map
        if (cachedUsers) {
          const updatedMap = { ...userInfoMap };
          let updatedAny = false;

          userIds.forEach(userId => {
            if (cachedUsers[userId] && !updatedMap[userId]) {
              updatedMap[userId] = cachedUsers[userId];
              updatedAny = true;
            }
          });

          if (updatedAny) {
            setUserInfoMap(updatedMap);
          }
        }
      }
    } catch (error) {
      console.error("Error refreshing user data:", error);
    }
  };

  // Add this function to your ForumPage component
  const removePostFromCache = async (postId: string) => {
    if (!categoryId || !forumId || !postId) return;

    try {
      // Mark as deleted in our local state first
      setDeletedPostIds(prev => {
        const updated = new Set(prev);
        updated.add(postId);
        return updated;
      });

      // Remove from our state arrays
      setDecryptedPosts(prev => prev.filter(p => p?.postId !== postId));
      setPosts(prev => prev.filter(p => p?.postId !== postId));
      setAllPosts(prev => prev.filter(p => p?.postId !== postId));

      // Get and update the cache
      const postsCacheKey = `posts_${categoryId}_${forumId}`;
      const cachedPosts = await getCache(postsCacheKey);

      if (cachedPosts && cachedPosts[postId]) {
        // Remove the post from the cached data
        delete cachedPosts[postId];

        // Update the cache with the post removed
        await setCache(postsCacheKey, cachedPosts);
        console.log(`Removed post ${postId} from cache`);
      }
    } catch (error) {
      console.error(`Error removing post ${postId} from cache:`, error);
    }
  };
  const fetchForumData = async () => {
      if (!categoryId || !forumId) {
        setIsLoading(false);
        return;
      }

    // Set loading states
    setIsLoading(true);
    setIsDecrypting(true);
    setIsInvalidIds(false); 

    // Define the cache keys
    const forumCacheKey = `forum_${categoryId}_${forumId}`;
    const postsCacheKey = `posts_${categoryId}_${forumId}`;
    const usersCacheKey = `users_forum`;

    try {
      // 1. Try to get forum data from cache or context 
      // first
      let foundForum = false;
      if (forumData && Object.keys(forumData).length > 0) {
        // Find the category that contains this forum
        for (const catKey in forumData) {
          const category = forumData[catKey];
          if (category.CatID === categoryId) {
            const forums = category.forums;
            if (forums && forums[forumId]) {
              foundForum = true;
              const forum = forums[forumId];

              // Set forum data from context
              setCurrentForumData(forum);
              setCategoryName(catKey);
              setcatID(category.CatID);
              setsubID(forum.SubID);
              break;
            }
          }
        }
      } else {
        // If not in context, try cache
        let cachedForumData = await getCache(forumCacheKey);

        // If not in cache, fetch from Firebase
        if (!cachedForumData) {
          const categoriesRef = ref(database, "categories");
          const snapshot = await get(categoriesRef);

          if (snapshot.exists()) {
            const categories = snapshot.val();
            for (const catKey in categories) {
              const forums = categories[catKey].forums;
              if (forums && forums[forumId]) {
                foundForum = true;
                const forum = forums[forumId];

                // Save forum data to state and cache
                setCurrentForumData(forum);
                setCategoryName(catKey);
                setcatID(categories[catKey].CatID);
                setsubID(forum.SubID);

                // Cache the forum data
                await setCache(forumCacheKey, {
                  forum,
                  categoryName: catKey,
                  catID: categories[catKey].CatID,
                  subID: forum.SubID
                });

                break;
              }
            }
          }
        } else {
          // Use cached forum data
          foundForum = true;
          setCurrentForumData(cachedForumData.forum);
          setCategoryName(cachedForumData.categoryName);
          setcatID(cachedForumData.catID);
          setsubID(cachedForumData.subID);
        }
      }

      if (!foundForum) {
        console.log("Invalid category or forum ID");
        setIsInvalidIds(true);
        setIsLoading(false);
        setIsDecrypting(false);
        return;
      }
      // 2. Get user data
      let cachedUsers = await getCache(usersCacheKey);

      if (!cachedUsers) {
        const invitedUsersRef = ref(database, "invitedUsers");
        const invitedUsersSnap = await get(invitedUsersRef);
        const invitedUsers = invitedUsersSnap.exists() ? invitedUsersSnap.val() : {};

        // Cache user data
        await setCache(usersCacheKey, invitedUsers);
        cachedUsers = invitedUsers;
      }

      // 3. Try to get posts from cache
      let cachedPosts = await getCache(postsCacheKey);
      let postsArray: any[] = [];

      if (cachedPosts) {
        // Use cached posts
        postsArray = Object.entries(cachedPosts).map(
          ([postId, postData]: [string, any]) => ({
            postId,
            ...postData,
          })
        );
      }

      // 4. Set up real-time listener for posts and merge with cache
      const postsRef = ref(database, `post/${categoryId}/${forumId}`);

      // Load posts from Firebase and update cache
      const postsSnap = await get(postsRef);
      if (postsSnap.exists()) {
        const firebasePosts = postsSnap.val();

        // Update the cache with the latest Firebase data
        await setCache(postsCacheKey, firebasePosts);

        // Convert to array and prepare for decryption
        postsArray = Object.entries(firebasePosts).map(
          ([postId, postData]: [string, any]) => ({
            postId,
            ...postData,
          })
        );
      }

      // 5. Decrypt all posts
      const decryptedPosts = await Promise.all(
        postsArray.map(async (post) => {
          try {
            // Check if post still exists (might have been deleted)
            if (!post || Object.keys(post).length === 0) {
              // Mark as deleted
              setDeletedPostIds(prev => {
                const updated = new Set(prev);
                updated.add(post.postId);
                return updated;
              });
              return null; // Return null for deleted posts
            }

            // Decrypt the post
            const decryptedData = await decryptObject(post);
            return {
              ...post,
              ...decryptedData,
            };
          } catch (error) {
            console.error(`Error decrypting post ${post.postId}:`, error);
            // Mark problematic posts to be filtered out
            setDeletedPostIds(prev => {
              const updated = new Set(prev);
              updated.add(post.postId);
              return updated;
            });
            return null; // Return null for posts that can't be decrypted
          }
        })
      );
      const validDecryptedPosts = decryptedPosts.filter(post =>
        post !== null && post !== undefined && post.title !== undefined && post.title !== null
      );
      const userIds = validDecryptedPosts
        .map(post => post?.userID)
        .filter((id, index, self) =>
          id && id !== "anonymous" && self.indexOf(id) === index
        );
      setAllPosts(validDecryptedPosts);
      setDecryptedPosts(validDecryptedPosts || []);

      if (userIds.length > 0) {
        await refreshUserData(userIds);
      }
      // Build user info map
      const userMap: { [key: string]: any } = {};
      decryptedPosts.forEach((post) => {
        if (post && post.userID && cachedUsers[post.userID]) {
          userMap[post.userID] = cachedUsers[post.userID];
        }
      });
      setUserInfoMap(userMap);

      // 7. Set up real-time listener for new posts
      const handleNewPost = async (snapshot: any) => {
        try {
          if (deletedPostIds.has(snapshot.key)) return;
          if (!snapshot.exists() || !snapshot.val()) return;

          const newPostRaw = { postId: snapshot.key, ...snapshot.val() };
          if (Object.keys(newPostRaw).length <= 1) return;

          const newPostDecrypted = await decryptObject(newPostRaw);
          const newPost = { ...newPostRaw, ...newPostDecrypted };

          // Update cache with the new post
          const currentCache = await getCache(postsCacheKey) || {};
          currentCache[snapshot.key] = snapshot.val();
          await setCache(postsCacheKey, currentCache);

          // Update states with the new post
          setDecryptedPosts((prev) => {
            const exists = prev.find((p) => p?.postId === newPost.postId);
            return exists ? prev : [newPost, ...prev];
          });

          setPosts((prev) => {
            const exists = prev.find((p) => p?.postId === newPost.postId);
            return exists ? prev : [newPost, ...prev];
          });

          setAllPosts((prev) => {
            const exists = prev.find((p) => p?.postId === newPost.postId);
            return exists ? prev : [newPost, ...prev];
          });

          // Update user info if needed
          if (newPost.userID && cachedUsers[newPost.userID]) {
            setUserInfoMap((prev) => ({
              ...prev,
              [newPost.userID]: cachedUsers[newPost.userID],
            }));
          }
        } catch (error) {
          console.error("Error processing new post:", error);
        }
      };

      // Attach the listener
      onChildAdded(postsRef, handleNewPost);

      const handlePostRemoved = async (snapshot: any) => {
        try {
          if (snapshot.key) {
            console.log(`Post removed from database: ${snapshot.key}`);

            // Remove from cache and state
            await removePostFromCache(snapshot.key);
          }
        } catch (error) {
          console.error(`Error handling post removal: ${snapshot.key}`, error);
        }
      };
      onChildRemoved(postsRef, handlePostRemoved);

      // Cleanup function
      return () => {
        off(postsRef, "child_added", handleNewPost);
        off(postsRef, "child_removed", handlePostRemoved);
      };
    } catch (error) {
      console.error("Error fetching forum data:", error);
      setIsInvalidIds(true);
    } finally {
      setIsLoading(false);
      setIsDecrypting(false);
    }
  };

  useEffect(() => {


    fetchForumData();
  }, [categoryId, forumId, forumData, deletedPostIds]);

  // Ref for the search container
  const searchRef = useRef<HTMLDivElement | null>(null);

  // Close the search bar if clicked outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current?.contains(event.target as Node)
      ) {
        setShowSearch(false);
      }
    };

    // Attach the event listener
    document.addEventListener("mousedown", handleClickOutside);

    // Cleanup the event listener on component unmount
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!decryptedPosts || decryptedPosts.length === 0) {
      setPosts([]);
      return;
    }

    const filteredPosts = decryptedPosts.filter((post) => {
      // Safety check for null/undefined post
      if (!post) {
        console.log("Skipping null post");
        return false;
      }

      // Check if post is in deleted list
      if (deletedPostIds.has(post.postId)) {
        console.log("Skipping deleted post:", post.postId);
        return false;
      }

      // Check for title existence
      if (!post.title) {
        console.log("Skipping post with no title:", post.postId);
        return false;
      }

      // Check title type
      if (typeof post.title !== 'string') {
        console.log("Skipping post with non-string title:", post.postId, typeof post.title);
        return false;
      }

      // Check if title matches search query
      const matchesSearch = post.title.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch && searchQuery) {
        console.log("Post doesn't match search:", post.postId, post.title);
      }
      return matchesSearch;
    });

    console.log("Filtered posts count:", filteredPosts.length); // Debugging

    // If no posts match the filter, check if we have a search query
    if (filteredPosts.length === 0 && searchQuery) {
      console.log("No posts match search query:", searchQuery);
      setPosts([]);
      return;
    }

    // Sorting based on selected filter
    let sortedPosts = [...filteredPosts];
    if (filter === "newest") {
      sortedPosts.sort((a, b) => {
        if (a.timestamp && b.timestamp) {
          return b.timestamp - a.timestamp;
        }
        const dateA = new Date(`${a.date} ${a.time}`).getTime(); // Combine date and time
        const dateB = new Date(`${b.date} ${b.time}`).getTime();
        return dateB - dateA; // Newest first
      });
    } else if (filter === "oldest") {
      sortedPosts.sort((a, b) => {
        if (a.timestamp && b.timestamp) {
          return a.timestamp - b.timestamp;
        }
        const dateA = new Date(`${a.date} ${a.time}`).getTime();
        const dateB = new Date(`${b.date} ${b.time}`).getTime();
        return dateA - dateB; // Oldest first
      });
    } else if (filter === "mostLiked") {
      sortedPosts.sort(
        (a, b) =>
          Object.keys(b.likes || {}).length - Object.keys(a.likes || {}).length
      );
    } else if (filter === "mostViewed") {
      sortedPosts.sort((a, b) => (b.views?.count || 0) - (a.views?.count || 0));
    }

    setPosts(sortedPosts); // Set the filtered and sorted posts
  }, [searchQuery, filter, decryptedPosts, deletedPostIds]);

  useEffect(() => {
    if (!categoryId || !forumId) return;

    // Set up interval to refresh user data every 5 minutes
    const intervalId = setInterval(() => {
      const userIds = decryptedPosts
        .map(post => post?.userID)
        .filter((id, index, self) =>
          id && id !== "anonymous" && self.indexOf(id) === index
        );

      if (userIds.length > 0) {
        refreshUserData(userIds);
      }
    }, 5 * 60 * 1000); // 5 minutes

    return () => clearInterval(intervalId);
  }, [categoryId, forumId, decryptedPosts]);

  // Function to handle creating a new post that updates cache
  const handleNewPostCreated = async (newPostData: any) => {
    try {
      // Cache key for posts
      const postsCacheKey = `posts_${categoryId}_${forumId}`;

      // Get current cached posts
      const currentCache = await getCache(postsCacheKey) || {};

      // Add new post to cache
      currentCache[newPostData.postId] = newPostData;

      // Update cache
      await setCache(postsCacheKey, currentCache);

      // Decrypt post for display
      const decryptedNewPost = await decryptObject(newPostData);

      const newPost = { ...newPostData, ...decryptedNewPost };
      // Update state with new post
      setDecryptedPosts(prev => [newPost, ...prev]);
      setAllPosts(prev => [newPost, ...prev]);

      // Filter and sort again with the new post included
      const filteredPosts = [...decryptedPosts, newPost].filter(
        (post) => post && post.title && typeof post.title === 'string' &&
          post.title.toLowerCase().includes(searchQuery.toLowerCase())
      );

      // Apply sorting based on current filter
      // (sorting logic same as above)
      let sortedPosts = [...filteredPosts];
      // (Add sorting logic here similar to your other sorting code)

      setPosts(sortedPosts);
      if (newPost.userID && newPost.userID !== "anonymous") {
        refreshUserData([newPost.userID]);
      }
    } catch (error) {
      console.error("Error handling new post creation:", error);
    }
  };

  const clearForumCache = async () => {
    if (!categoryId || !forumId) return;

    try {
      const postsCacheKey = `posts_${categoryId}_${forumId}`;

      // Clear the posts cache
      await setCache(postsCacheKey, null);

      // Reset deleted posts set
      setDeletedPostIds(new Set());

      // Reload all data
      setIsLoading(true);
      await fetchForumData();

      console.log("Forum cache cleared successfully");
    } catch (error) {
      console.error("Error clearing forum cache:", error);
    }
  };

  return (
    <>
      {isInvalidIds ? (
        <NotFound isForum={true} />
      ) : currentForumData ? (
        <div className="h-[85vh] overflow-hidden text-white flex font-manrope">
          <div className="flex flex-1 flex-col">
            {/* Forum Header */}
            <div className="bg-zinc-900/70 py-4 pt-8 px-8 shadow-sm flex justify-between items-center h-[16vh]">
              {isLoading ? (
                <div className="w-full max-w-[90%]">
                  <SkeletonLoader
                    height="h-10"
                    className="mb-3"
                    width="w-2/3"
                  />
                  <SkeletonLoader height="h-12" width="w-4/5" />
                </div>
              ) : (
                <div className="w-full max-w-[90%] max-h-28 pr-4 py-2 rounded overflow-y-hidden font-manrope">
                  <h2 className="text-4xl font-bold text-[#f0f0f0] mb-1 ">
                    {currentForumData?.title}
                  </h2>
                  <p className="text-lg text-zinc-400">
                    {currentForumData?.description}
                  </p>
                </div>
              )}
              <CTAButton
                onClick={() => setIsPostModalOpen(true)}
                type={""}
                disabled={false}
              />
            </div>

            <div className="flex flex-col justify-end items-end gap-2 border-b border-zinc-700 px-4 py-2 bg-zinc-900/70 pl-7">
              <div
                className="mt-1 flex items-center gap-3 w-full justify-end relative"
                ref={searchRef}
              >
                {/* Expanding Search Input */}
                <div
                  className={`flex items-center bg-zinc-800 text-white rounded transition-all duration-500 overflow-hidden ${
                    showSearch
                      ? "w-full rounded-full pl-2"
                      : "w-10 justify-between relative rounded-full text-indigo-500"
                  }`}
                >
                  <button
                    onClick={() => setShowSearch((prev) => !prev)}
                    className="p-1 text-white text-xl text-indigo-500 relative left-1"
                  >
                    <FiSearch />
                  </button>

                  <input
                    type="text"
                    placeholder="Search posts by title..."
                    value={searchQuery}
                    onChange={(e) => {
                      const newValue = e.target.value;
                      setSearchQuery(newValue);
                      console.log("Search query changed to:", newValue); // Debugging
                    }}
                    className={`bg-zinc-800 px-2 py-2 focus:outline-none w-full transition-opacity duration-300 ${
                      showSearch ? "opacity-100" : "opacity-0"
                    }`}
                  />
                </div>
                <div className="flex items-center ml-1 rounded-full">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      clearForumCache();
                    }}
                    className="text-xl bg-zinc-800 hover:bg-zinc-700 text-gray-300 rounded-full p-2.5 transition-colors"
                    title="Refresh forum data"
                  >
                    <IoIosRefresh />
                  </button>
                </div>

                {/* Filter Dropdown */}
                <FilterDropdown filter={filter} setFilter={setFilter} />
              </div>
            </div>

            <main className="flex-1 flex flex-col overflow-y-auto">
              {/* Posts Section */}
              <div className="flex-1 overflow-y-auto px-4">
                {isLoading ? (
                  // Skeleton loader for posts
                  <>
                    {[1, 2, 3, 4, 5].map((item) => (
                      <div
                        key={item}
                        className="border-b border-zinc-600 px-4 py-6 flex justify-between items-start"
                      >
                        <div className="flex items-start gap-4">
                          <SkeletonLoader
                            width="w-10"
                            height="h-10"
                            rounded="rounded-full"
                          />
                          <div className="flex flex-col">
                            <SkeletonLoader
                              width="w-40"
                              height="h-5"
                              className="mb-2"
                            />
                            <SkeletonLoader width="w-32" height="h-3" />
                          </div>
                        </div>
                        <div className="flex gap-8 text-sm text-zinc-400 mt-1 md:mt-0 ml-4 md:ml-0 pr-12">
                          <div className="text-center w-12">
                            <SkeletonLoader
                              width="w-8"
                              height="h-4"
                              className="mx-auto mb-1"
                            />
                            <SkeletonLoader width="w-12" height="h-3" />
                          </div>
                          <div className="text-center w-12">
                            <SkeletonLoader
                              width="w-8"
                              height="h-4"
                              className="mx-auto mb-1"
                            />
                            <SkeletonLoader width="w-12" height="h-3" />
                          </div>
                          <div className="text-center w-12">
                            <SkeletonLoader
                              width="w-8"
                              height="h-4"
                              className="mx-auto mb-1"
                            />
                            <SkeletonLoader width="w-12" height="h-3" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                ) : posts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center mt-10 text-center">
                    <p className="text-gray-400 text-lg mb-2">
                      {searchQuery
                        ? `No posts matching "${searchQuery}"`
                        : "No posts found in this forum"}
                    </p>
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery("")}
                        className="text-indigo-400 hover:text-indigo-300 text-sm mt-2"
                      >
                        Clear search
                      </button>
                    )}
                  </div>
                ) : (
                  posts.map((post) => {
                    if (!post || deletedPostIds.has(post.postId)) return null;
                    const viewedBy = post.views?.viewedBy || {};
                    const hasUserViewed =
                      viewedBy &&
                      Object.keys(viewedBy).includes(currentUser?.uid || "");
                    return (
                      <Link
                        href={`/forums/${catID}/${forumId}/${post.postId}`}
                        key={post.postId}
                      >
                        <div
                          className={`border-b border-zinc-600 px-4 py-6 flex justify-between items-start`}
                        >
                          <div className="flex items-start gap-4">
                            {userInfoMap[post.userID]?.profileImage ? (
                              <img
                                src={userInfoMap[post.userID].profileImage}
                                alt="User"
                                className="w-10 h-10 rounded-full object-cover"
                              />
                            ) : (
                              <div className="w-10 h-10 bg-zinc-700 rounded-full flex items-center justify-center text-lg font-semibold">
                                {userInfoMap[post.userID]?.name?.charAt(0) ||
                                  "?"}
                              </div>
                            )}

                            <div className="flex flex-col">
                              <h3 className="text-base font-semibold text-white">
                                {post.title || (
                                  <em className="text-zinc-500 italic">
                                    No title
                                  </em>
                                )}
                              </h3>

                              <p className="text-xs text-zinc-400 mt-[0.5]">
                                {userInfoMap[post.userID]?.name || "Unknown"} •{" "}
                                {post.timestamp ? (
                                  <span title="Local time">
                                    {formatTimestamp(post.timestamp)}
                                  </span>
                                ) : post.date && post.time ? (
                                  `${post.date} • ${post.time}`
                                ) : (
                                  "Unknown date"
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex gap-8 text-sm text-zinc-400 mt-1 md:mt-0 ml-4 md:ml-0 pr-12">
                            <div className="text-center">
                              <p className="font-medium">
                                {post.replies
                                  ? Object.keys(post.replies).length
                                  : 0}
                              </p>
                              <p className="text-xs">Replies</p>
                            </div>
                            <div className="text-center">
                              <p className="font-medium">
                                {Object.keys(viewedBy).length}
                              </p>
                              <p className="text-xs">Views</p>
                            </div>
                            <div className="text-center">
                              <p className="font-medium">
                                {post.likes
                                  ? Object.keys(post.likes).length
                                  : 0}
                              </p>
                              <p className="text-xs">Likes</p>
                            </div>
                          </div>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            </main>
          </div>
        </div>
      ) : isLoading ? (
        <ForumPageSkeleton />
      ) : (
        <ForumPageSkeleton />
      )}

      {/* Pass the handleNewPostCreated function to PostModal */}
      <PostModal isOpen={isPostModalOpen} setIsOpen={setIsPostModalOpen} />
    </>
  );

};

// CATEGORIES
export default function ForumsPage({
  params,
}: {
  params: Promise<{ category: string; forumId: string; PostId: string }>;
}) {
  const {
    category: CategoryID,
    forumId: forumID,
    PostId: PostID,
  } = use(params);

  return (
    <>
      <main className="flex-1 bg-zinc-900/70 overflow-y-auto text-white relative">
      {CategoryID ? (
          <div className="flex flex-col h-full">
            {/* Posts Area */}
            <div className="flex-1 space-y-6">
              <ForumPage categoryId={CategoryID} forumId={forumID} />
            </div>
          </div>
        ) : (
          <ForumPageSkeleton />
        )}
      </main>
    </>
  );
}