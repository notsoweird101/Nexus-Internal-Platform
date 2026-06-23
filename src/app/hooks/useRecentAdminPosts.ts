import { useState, useEffect } from 'react';
import { getDatabase, ref, get } from 'firebase/database';
import { decryptText } from '@/app/utils/encryption';

interface ForumPost {
  postId: string;
  category: string;
  forumName: string;
  title: string;
  description: string;
  priority: string;
  date: string;
  time: string;
  timestamp: number;
  userType: string;
  status: string;
}

export const useRecentAdminPosts = () => {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ✅ FIX: Proper decryption function using the encryption utility
  const decryptValue = async (value: any): Promise<string> => {
    if (!value) return '';

    // If it's already a string, decrypt it
    if (typeof value === 'string') {
      try {
        const decrypted = await decryptText(value);
        return decrypted;
      } catch (error) {
        console.warn('Failed to decrypt value:', error);
        return value;
      }
    }

    // If it's an object, try to extract a string value
    if (typeof value === 'object') {
      if (value.value) return String(value.value);
      if (value.text) return String(value.text);
      return JSON.stringify(value);
    }

    return String(value);
  };

  useEffect(() => {
    const fetchRecentAdminPosts = async () => {
      try {
        setLoading(true);
        const db = getDatabase();
        const postsRef = ref(db, 'post');
        const snapshot = await get(postsRef);

        if (!snapshot.exists()) {
          setPosts([]);
          return;
        }

        const allPosts: ForumPost[] = [];
        const oneWeekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 days in milliseconds

        // Navigate through the structure: post -> category -> forum_name -> post_id
        const categories = snapshot.val();

        // ✅ FIX: Use Promise.all to handle async decryption
        const postPromises: Promise<ForumPost | null>[] = [];

        Object.keys(categories).forEach(categoryKey => {
          const category = categories[categoryKey];

          Object.keys(category).forEach(forumName => {
            const forum = category[forumName];

            Object.keys(forum).forEach(postId => {
              const post = forum[postId];

              // ✅ FIX: Check for ADMIN or "General Agents" userType and within last 7 days
              const isAdminOrGA = post.userType === 'ADMIN' ||
                                  post.userType === 'General Agents' ||
                                  post.userType === 'general agents' ||
                                  post.userType === 'GENERAL AGENTS';

              if (isAdminOrGA && post.timestamp >= oneWeekAgo) {
                // Create async promise for decryption
                const postPromise = (async () => {
                  const [title, description, status] = await Promise.all([
                    decryptValue(post.title),
                    decryptValue(post.description),
                    decryptValue(post.status)
                  ]);

                  return {
                    postId,
                    category: categoryKey,
                    forumName,
                    title,
                    description,
                    priority: post.Priority || post.priority || 'Medium',
                    date: post.date || '',
                    time: post.time || '',
                    timestamp: post.timestamp,
                    userType: post.userType,
                    status
                  };
                })();

                postPromises.push(postPromise);
              }
            });
          });
        });

        // Wait for all decryption to complete
        const decryptedPosts = await Promise.all(postPromises);
        const validPosts = decryptedPosts.filter((post): post is ForumPost => post !== null);

        // Sort by timestamp (newest first)
        validPosts.sort((a, b) => b.timestamp - a.timestamp);

        console.log('✅ Fetched admin/GA posts:', validPosts.length, 'posts');
        setPosts(validPosts);

      } catch (err) {
        console.error('❌ Error fetching admin posts:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch posts');
      } finally {
        setLoading(false);
      }
    };

    fetchRecentAdminPosts();
  }, []);

  return { posts, loading, error, refetch: () => window.location.reload() };
};
