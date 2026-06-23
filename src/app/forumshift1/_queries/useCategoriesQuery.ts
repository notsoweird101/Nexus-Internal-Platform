import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { collection, onSnapshot, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '@/app/utils/init-firebase';
import { useUserMeta } from '../../hooks/usePermissions';
import { hasPermission } from '../_types/forums';
import type { Category, UserRole } from '../_types/forums';

function useOptimizedRealtimeCategories() {
  const queryClient = useQueryClient();
  const queryKey = ['categories'];

  useEffect(() => {
    console.log('🔥 Setting up real-time listener for categories');
    
    const q = query(
      collection(db, 'forumshift'), 
      orderBy('position', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      console.log('📡 Real-time update received:', snapshot.docs.length, 'categories');
      
      const categories = snapshot.docs.map(doc => ({
        categoryId: doc.id,
        ...doc.data()
      })) as Category[];

      // Convert to indexed object for easy lookup
      const categoriesMap = Object.fromEntries(
        categories.map(c => [c.categoryId, c])
      ) as Record<string, Category>;

      // Update cache with listener data (no extra read)
      queryClient.setQueryData(queryKey, {
        data: categoriesMap,
        lastUpdated: Date.now(),
      });
      
      console.log('💾 Cache updated with real-time data');
    }, (error) => {
      console.error('❌ Real-time listener error:', error);
    });

    return unsubscribe;
  }, [queryClient]);

  return useQuery({
    queryKey,
    queryFn: async () => {
      console.log('📖 Initial fetch for categories');
      const q = query(
        collection(db, 'forumshift'), 
        orderBy('position', 'asc')
      );
      const snapshot = await getDocs(q);
      const categories = snapshot.docs.map(doc => ({
        categoryId: doc.id,
        ...doc.data()
      })) as Category[];

      const categoriesMap = Object.fromEntries(
        categories.map(c => [c.categoryId, c])
      ) as Record<string, Category>;

      return {
        data: categoriesMap,
        lastUpdated: Date.now(),
      };
    },
    staleTime: Infinity, // Rely on listeners for updates
    select: (data) => data?.data, // Extract just the categories map
  });
}

export function useCategoriesQuery() {
  const { userType } = useUserMeta();
  const { data: allCategories, isLoading, isError } = useOptimizedRealtimeCategories();

  // Filter categories based on user permissions
  const filteredData = useMemo(() => {
    if (!allCategories || !userType) return {};

    const filtered: Record<string, Category> = {};

    Object.entries(allCategories).forEach(([categoryId, category]) => {
      // For legacy categories without permissions, show to everyone
      if (!category.permissions || !category.permissions.read || !Array.isArray(category.permissions.read)) {
        filtered[categoryId] = category;
        return;
      }
      
      // Case-insensitive permission check
      const canRead = category.permissions.read.some(role => 
        role.toString().trim().toLowerCase() === userType.toString().trim().toLowerCase()
      );
      
      if (!canRead) return;

      // Filter forums within the category
      const accessibleForums = Object.fromEntries(
        Object.entries(category.forums || {}).filter(([_, forum]) => {
          // For legacy forums without permissions, show to everyone
          if (!forum.permissions || !forum.permissions.read || !Array.isArray(forum.permissions.read)) {
            return true;
          }
          
          // Case-insensitive permission check for forums
          return forum.permissions.read.some(role => 
            role.toString().trim().toLowerCase() === userType.toString().trim().toLowerCase()
          );
        })
      );

      // Always include category (even if no accessible forums for empty state)
      filtered[categoryId] = {
        ...category,
        forums: accessibleForums
      };
    });

    return filtered;
  }, [allCategories, userType]);

  return {
    data: filteredData,
    isLoading,
    isError
  };
}



