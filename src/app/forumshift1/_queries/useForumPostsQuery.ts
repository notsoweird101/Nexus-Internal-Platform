import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  getDocs,
  Timestamp 
} from 'firebase/firestore';
import { db } from '@/app/utils/init-firebase';
import { useUserMeta } from '../../hooks/usePermissions';
import { decryptObject } from '@/app/utils/encryption';
import type { Post, PostFilter, PostSort } from '../_types/posts';
import type { UserRole } from '../_types/forums';

interface UseForumPostsOptions {
  categoryId: string;
  forumId: string;
  filter?: PostFilter;
  sort?: PostSort;
}

function useOptimizedRealtimeForumPosts(categoryId: string, forumId: string, filter: PostFilter) {
  const queryClient = useQueryClient();
  const queryKey = ['forumPosts', categoryId, forumId, filter];

  useEffect(() => {
    if (!categoryId || !forumId) return;

    console.log('🔥 Setting up real-time listener for forum posts:', { categoryId, forumId, filter });
    
    // Build query based on filter
    let q;
    const baseQuery = query(
      collection(db, 'postshift'),
      where('categoryId', '==', categoryId),
      where('forumId', '==', forumId)
    );

    switch (filter) {
      case 'published':
        // Show all published posts - let the forum moderation logic handle approval
        q = query(baseQuery,
          where('status', '==', 'published'),
          orderBy('createdAt', 'desc')
        );
        break;
      case 'pending':
        // ✅ Fixed: Look for posts that have moderation field but are not approved
        q = query(baseQuery,
          where('status', '==', 'published'),
          where('moderation.moderatorApproved', '==', false),
          orderBy('createdAt', 'desc')
        );
        break;
      case 'scheduled':
        q = query(baseQuery,
          where('status', '==', 'scheduled'),
          orderBy('scheduledFor', 'asc')
        );
        break;
      case 'all':
        q = query(baseQuery, orderBy('createdAt', 'desc'));
        break;
      default:
        // For default view, show all published posts (both moderated and non-moderated forums)
        q = query(baseQuery,
          where('status', '==', 'published'),
          orderBy('createdAt', 'desc')
        );
    }

const unsubscribe = onSnapshot(q, async (snapshot) => {
  console.log('📡 Real-time posts update:', snapshot.docs.length, 'posts for filter:', filter);
  
  try {
    const posts = await Promise.all(
      snapshot.docs.map(async (doc) => {
        const rawData = doc.data();
        
        // ✅ Start with raw data (mostly unencrypted)
        const post: Record<string, any> = {
          postId: doc.id,
          ...rawData
        };

        // ✅ Only decrypt the sensitive fields (title, description, content)
        try {
          // Check if title is encrypted (starts with encryption prefix or is very long base64)
          if (rawData.title && typeof rawData.title === 'string' && 
              (rawData.title.startsWith('FB_') || rawData.title.length > 100)) {
            
            const decryptedSensitive = await decryptObject({
              title: rawData.title,
              description: rawData.description,
              content: rawData.content
            });
            
            post.title = decryptedSensitive.title;
            post.description = decryptedSensitive.description;
            post.content = decryptedSensitive.content;
          }
          
          // ✅ Ensure stats are calculated from actual data
          if (rawData.views?.viewedBy) {
            post.stats = {
              ...post.stats,
              viewsCount: Object.keys(rawData.views.viewedBy).length
            };
          }
          
          if (rawData.likes) {
            post.stats = {
              ...post.stats,
              likesCount: Object.keys(rawData.likes).filter(key => rawData.likes[key]).length
            };
          }
          
        } catch (decryptError) {
          console.warn('Could not decrypt sensitive fields for post:', doc.id, decryptError);
          // Use raw data as fallback
        }
        
        return post as Post;
      })
    );

    // Update cache with listener data
    queryClient.setQueryData(queryKey, {
      data: posts,
      lastUpdated: Date.now(),
    });
    
    console.log('💾 Posts cache updated with real-time data');
  } catch (error) {
    console.error('Error processing posts:', error);
  }
}, (error) => {
  console.error('❌ Real-time posts listener error:', error);
});



    return unsubscribe;
  }, [categoryId, forumId, filter, queryClient]);

  return useQuery({
    queryKey,
    queryFn: async () => {
      console.log('📖 Initial fetch for forum posts');
      
      // Same query logic as above
      let q;
      const baseQuery = query(
        collection(db, 'postshift'),
        where('categoryId', '==', categoryId),
        where('forumId', '==', forumId)
      );

      switch (filter) {
        case 'published':
          q = query(baseQuery,
            where('status', '==', 'published'),
            where('moderation.moderatorApproved', '==', true),
            orderBy('createdAt', 'desc')
          );
          break;
        case 'pending':
          q = query(baseQuery,
            where('status', '==', 'published'),
            where('moderation.moderatorApproved', '==', false),
            orderBy('createdAt', 'desc')
          );
          break;
        case 'scheduled':
          q = query(baseQuery,
            where('status', '==', 'scheduled'),
            orderBy('scheduledFor', 'asc')
          );
          break;
        case 'all':
          q = query(baseQuery, orderBy('createdAt', 'desc'));
          break;
        default:
          q = query(baseQuery,
            where('status', '==', 'published'),
            orderBy('createdAt', 'desc')
          );
      }
      
      const snapshot = await getDocs(q);
      const posts = await Promise.all(
        snapshot.docs.map(async (doc) => {
          const encryptedData = doc.data();
          const decryptedData = await decryptObject(encryptedData);
          return {
            postId: doc.id,
            ...decryptedData
          } as Post;
        })
      );

      return {
        data: posts,
        lastUpdated: Date.now(),
      };
    },
    enabled: !!categoryId && !!forumId,
    staleTime: Infinity,
    select: (data) => data?.data,
  });
}

export function useForumPostsQuery({ categoryId, forumId, filter = 'published', sort = 'newest' }: UseForumPostsOptions) {
  const { userType, userId } = useUserMeta();
  const { data: allPosts, isLoading, isError } = useOptimizedRealtimeForumPosts(categoryId, forumId, filter);

  // Filter and sort posts based on user permissions and preferences
  const processedPosts = useMemo(() => {
    if (!allPosts || !userType) return [];

    const userRole = userType as UserRole;
    const isPrivilegedUser = ['ADMIN', 'Domain Expert TL', 'In-House Team TL', 'Agent Trainer TL', 'General Agents']
      .some(role => role.toLowerCase() === userRole.toLowerCase());
    
    // Filter posts based on privacy settings
    let filtered = allPosts.filter(post => {
      // Check privacy settings
      if (post.privacy?.isPrivate) {
        return post.authorId === userId || 
               post.privacy.sharedWith?.includes(userId || '') ||
               isPrivilegedUser;
      }
      return true;
    });

    // ✅ Enhanced filtering logic
    if (filter === 'published') {
      // For published filter, show:
      // 1. Posts from non-moderated forums (no moderation field)
      // 2. Posts from moderated forums that are approved
      filtered = filtered.filter(post => {
        if (!post.moderation) {
          // No moderation field = from non-moderated forum or legacy post
          return true;
        }
        // Has moderation field = from moderated forum, check approval
        return post.moderation.moderatorApproved === true;
      });
    }

    // Apply additional filtering for pending posts
    if (filter === 'pending' && !isPrivilegedUser) {
      return []; // Regular users can't see pending posts
    }

    if (filter === 'scheduled' && !isPrivilegedUser) {
      return []; // Regular users can't see scheduled posts
    }

    // Sort posts
    const sorters = {
      newest: (a: Post, b: Post) => {
        const aTime = a.createdAt?.seconds || 0;
        const bTime = b.createdAt?.seconds || 0;
        return bTime - aTime;
      },
      oldest: (a: Post, b: Post) => {
        const aTime = a.createdAt?.seconds || 0;
        const bTime = b.createdAt?.seconds || 0;
        return aTime - bTime;
      },
      'most-liked': (a: Post, b: Post) => 
        (b.stats?.likesCount || 0) - (a.stats?.likesCount || 0),
      'most-viewed': (a: Post, b: Post) => 
        (b.stats?.viewsCount || 0) - (a.stats?.viewsCount || 0),
    };

    filtered.sort(sorters[sort]);
    return filtered;
  }, [allPosts, userType, userId, filter, sort]);

  return {
    data: processedPosts,
    isLoading,
    isError,
    isEmpty: processedPosts.length === 0
  };
}

