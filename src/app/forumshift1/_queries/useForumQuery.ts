import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '@/app/utils/init-firebase';
import { useUserMeta } from '../../hooks/usePermissions';
import { hasPermission } from '../_types/forums';
import type { Forum, UserRole } from '../_types/forums';

function useOptimizedRealtimeForum(categoryId: string, forumId: string) {
  const queryClient = useQueryClient();
  const queryKey = ['forum', categoryId, forumId];

  useEffect(() => {
    if (!categoryId || !forumId) return;

    console.log('🔥 Setting up real-time listener for forum:', { categoryId, forumId });
    
    const categoryRef = doc(db, 'forumshift', categoryId);

    const unsubscribe = onSnapshot(categoryRef, (docSnapshot) => {
      if (!docSnapshot.exists()) {
        console.log('❌ Category not found');
        return;
      }

      const categoryData = docSnapshot.data();
      const forumData = categoryData.forums?.[forumId];
      
      if (!forumData) {
        console.log('❌ Forum not found in category');
        return;
      }

      // Construct the complete forum object
      const forum: Forum = {
        id: forumId,
        title: forumData.title,
        description: forumData.description || '',
        isActive: forumData.isActive ?? true,
        order: forumData.order || 0,
        subID: categoryId,
        stats: forumData.stats || {
          postsCount: 0,
          lastPostId: '',
          lastPostAuthorName: '',
          repliesCount: 0
        },
        icon: forumData.icon,
        accessLevel: forumData.accessLevel || 'public',
        permissions: forumData.permissions || {
          read: ["Domain Expert", "Domain Expert TL", "ADMIN", "In-House Team", "In-House Team TL", "Agent Trainer", "Agent Trainer TL", "General Agents"],
          write: ["Domain Expert", "Domain Expert TL", "ADMIN", "In-House Team", "In-House Team TL", "Agent Trainer", "Agent Trainer TL", "General Agents"],
          delete: ["ADMIN", "Domain Expert TL", "In-House Team TL", "General Agents"],
          update: ["ADMIN", "Domain Expert TL", "In-House Team TL", "General Agents"]
        },
        requiresModeration: forumData.requiresModeration ?? (forumData.accessLevel === 'public'),
        createdBy: forumData.createdBy || 'system',
        createdAt: forumData.createdAt,
        updatedBy: forumData.updatedBy,
        updatedAt: forumData.updatedAt,
        managementNotes: forumData.managementNotes
      };

      // Update cache with listener data
      queryClient.setQueryData(queryKey, {
        data: forum,
        lastUpdated: Date.now(),
      });
      
      console.log('💾 Forum cache updated with real-time data:', forum.title);
    }, (error) => {
      console.error('❌ Real-time forum listener error:', error);
    });

    return unsubscribe;
  }, [categoryId, forumId, queryClient]);

  return useQuery({
    queryKey,
    queryFn: async () => {
      console.log('📖 Initial fetch for forum');
      
      const categoryRef = doc(db, 'forumshift', categoryId);
      const categoryDoc = await getDoc(categoryRef);
      
      if (!categoryDoc.exists()) {
        throw new Error('Category not found');
      }
      
      const categoryData = categoryDoc.data();
      const forumData = categoryData.forums?.[forumId];
      
      if (!forumData) {
        throw new Error('Forum not found');
      }

      const forum: Forum = {
        id: forumId,
        title: forumData.title,
        description: forumData.description || '',
        isActive: forumData.isActive ?? true,
        order: forumData.order || 0,
        subID: categoryId,
        stats: forumData.stats || {
          postsCount: 0,
          lastPostId: '',
          lastPostAuthorName: '',
          repliesCount: 0
        },
        icon: forumData.icon,
        accessLevel: forumData.accessLevel || 'public',
        permissions: forumData.permissions || {
          read: ["Domain Expert", "Domain Expert TL", "ADMIN", "In-House Team", "In-House Team TL", "Agent Trainer", "Agent Trainer TL", "General Agents"],
          write: ["Domain Expert", "Domain Expert TL", "ADMIN", "In-House Team", "In-House Team TL", "Agent Trainer", "Agent Trainer TL", "General Agents"],
          delete: ["ADMIN", "Domain Expert TL", "In-House Team TL", "General Agents"],
          update: ["ADMIN", "Domain Expert TL", "In-House Team TL", "General Agents"]
        },
        requiresModeration: forumData.requiresModeration ?? (forumData.accessLevel === 'public'),
        createdBy: forumData.createdBy || 'system',
        createdAt: forumData.createdAt,
        updatedBy: forumData.updatedBy,
        updatedAt: forumData.updatedAt,
        managementNotes: forumData.managementNotes
      };

      return {
        data: forum,
        lastUpdated: Date.now(),
      };
    },
    enabled: !!categoryId && !!forumId,
    staleTime: Infinity, // Rely on listeners for updates
    select: (data) => data?.data,
  });
}

export function useForumQuery(categoryId: string, forumId: string) {
  const { userType } = useUserMeta();
  const { data: forum, isLoading, isError } = useOptimizedRealtimeForum(categoryId, forumId);

  // Permission check
  const accessibleForum = useMemo(() => {
    if (!forum || !userType) return forum;

    const userRole = userType as UserRole;

    // For legacy forums without permissions, allow access
    if (!forum.permissions?.read || !Array.isArray(forum.permissions.read)) {
      return forum;
    }

    // Check if user has read permission for this forum
    const canRead = hasPermission(userRole, forum.permissions.read, 'read');

    if (!canRead) {
      throw new Error('Access denied to this forum');
    }

    return forum;
  }, [forum, userType]);

  return {
    data: accessibleForum,
    isLoading: isLoading,
    isError: isError
  };
}
