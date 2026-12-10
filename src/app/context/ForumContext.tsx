// contexts/ForumContext.tsx
"use client";
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { get, ref } from "firebase/database";
import { database } from "@/app/utils/init-firebase";
import { setCache, getCache } from "@/app/utils/cacheManager";
import { useServerSession } from '@/app/_providers/SessionClientProvider';

// Define your types
interface Forum {
  title: string;
  description: string;
  SubID: string;
}

interface Category {
  CatID: any;
  name: string;
  forums: Record<string, Forum>;
}

interface ForumContextType {
  forumData: Record<string, Category>;
  postCounts: Record<string, number>;
  isLoading: boolean;
  refreshData: () => Promise<void>;
}

const ForumContext = createContext<ForumContextType | null>(null);

export const ForumProvider = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated } = useServerSession();
  const [forumData, setForumData] = useState<Record<string, Category>>({});
  const [postCounts, setPostCounts] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const dataFetchedRef = useRef(false);

  const fetchForumData = async () => {
    // Prevent refetching if data is already loaded and has content
    if (dataFetchedRef.current && Object.keys(forumData).length > 0) {
      return;
    }
    
    setIsLoading(true);
    
    try {
      // Try cache first
      const cachedForumData = await getCache('forum_data');
      const cachedPostCounts = await getCache('forum_post_counts');
      
      if (cachedForumData && cachedPostCounts) {
        setForumData(cachedForumData);
        setPostCounts(cachedPostCounts);
        dataFetchedRef.current = true;
        setIsLoading(false);
        return;
      }
      
      // Fetch from Firebase
      const forumDataRef = ref(database, "categories");
      const forumDataSnapshot = await get(forumDataRef);
      const counts: Record<string, number> = {};
      
      if (forumDataSnapshot.exists()) {
        const categories = forumDataSnapshot.val();
        
        // Batch process all categories and forums
        const fetchPromises = [];
        
        for (const catKey in categories) {
          const forums = categories[catKey].forums;
          if (!forums) continue;
          
          for (const fid in forums) {
            const postsRef = ref(
              database,
              `post/${categories[catKey].CatID}/${fid}`
            );
            
            const promise = get(postsRef).then((postsSnap) => {
              const key = `${categories[catKey].CatID}_${fid}`;
              counts[key] = postsSnap.exists()
                ? Object.keys(postsSnap.val()).length
                : 0;
            });
            
            fetchPromises.push(promise);
          }
        }
        
        // Wait for all fetch operations to complete
        await Promise.all(fetchPromises);
        
        setForumData(categories);
        setPostCounts(counts);
        
        // Cache the data
        await setCache('forum_data', categories);
        await setCache('forum_post_counts', counts);
        
        dataFetchedRef.current = true;
      }
    } catch (error) {
      console.error("Error fetching forum data:", error);
    } finally {
      setIsLoading(false);
    }
  };
  
  useEffect(() => {
    if (!isAuthenticated) { setIsLoading(false); return; }
    fetchForumData();
  }, [isAuthenticated]);
  
  return (
    <ForumContext.Provider value={{ 
      forumData, 
      postCounts, 
      isLoading, 
      refreshData: fetchForumData 
    }}>
      {children}
    </ForumContext.Provider>
  );
};

export const useForumData = () => {
  const context = useContext(ForumContext);
  if (!context) {
    throw new Error("useForumData must be used within a ForumProvider");
  }
  return context;
};