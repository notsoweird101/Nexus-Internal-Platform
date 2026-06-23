import { useEffect } from 'react';
import { getDatabase, ref, get, set, remove, child } from 'firebase/database';
import { database } from '@/app/utils/init-firebase';

// Define interfaces for our data structures
interface Post {
  title: string;
  description: string;
  status: string;
  scheduledFor?: string;
  [key: string]: any; // Allow for other fields
}

interface PostToMove {
  post: Post;
  postId: string;
  categoryId: string;
  forumId: string;
}

interface PostToDelete {
  categoryId: string;
  forumId: string;
  postId: string;
}

export default function ScheduledPostsChecker() {
  useEffect(() => {
    const checkScheduledPosts = async () => {
      const now = new Date();
      console.log('Checking for scheduled posts to publish at:', now.toISOString());
      
      try {
        // Get all scheduled posts
        const scheduledRef = ref(database, 'scheduled_posts');
        const scheduledSnapshot = await get(scheduledRef);
        
        if (!scheduledSnapshot.exists()) {
          console.log('No scheduled posts found');
          return;
        }
        
        const scheduledPosts = scheduledSnapshot.val();
        
        // Track posts that need to be published
        const postsToMove: PostToMove[] = [];
        const postsToDelete: PostToDelete[] = [];
        
        // Iterate through all categories
        Object.keys(scheduledPosts).forEach(categoryId => {
          const categoryPosts = scheduledPosts[categoryId];
          if (!categoryPosts) return;
          
          // Iterate through all forums in the category
          Object.keys(categoryPosts).forEach(forumId => {
            const forumPosts = categoryPosts[forumId];
            if (!forumPosts) return;
            
            // Iterate through all posts in the forum
            Object.keys(forumPosts).forEach(postId => {
              const post = forumPosts[postId] as Post;
              
              // Check if it's time to publish this post
              if (post && post.scheduledFor) {
                const scheduledTime = new Date(post.scheduledFor);
                
                if (scheduledTime <= now) {
                  // Time to publish this post
                  postsToMove.push({
                    post,
                    postId,
                    categoryId,
                    forumId
                  });
                  
                  // Mark for deletion from scheduled posts
                  postsToDelete.push({
                    categoryId,
                    forumId,
                    postId
                  });
                }
              }
            });
          });
        });
        
        // Publish posts that are ready
        for (const item of postsToMove) {
          try {
            const { post, categoryId, forumId } = item;
            
            // Remove scheduling metadata that shouldn't be in the final post
            const { scheduledFor, ...postData } = post;
            
            // Update status to published
            postData.status = 'published';
            
            // Create a new ref in the posts collection
            const newPostRef = ref(database, `post/${categoryId}/${forumId}/${Date.now()}`);
            
            // Save to the posts collection
            await set(newPostRef, postData);
            console.log(`Published scheduled post to ${categoryId}/${forumId}`);
          } catch (error) {
            console.error('Error publishing post:', error);
          }
        }
        
        // Delete posts from scheduled collection after they're published
        for (const item of postsToDelete) {
          try {
            const { categoryId, forumId, postId } = item;
            await remove(ref(database, `scheduled_posts/${categoryId}/${forumId}/${postId}`));
            console.log(`Removed published post from scheduled_posts`);
          } catch (error) {
            console.error('Error deleting scheduled post:', error);
          }
        }
        
        if (postsToMove.length > 0) {
          console.log(`Published ${postsToMove.length} scheduled posts`);
        }
      } catch (error) {
        console.error('Error checking scheduled posts:', error);
      }
    };
    
    // Check immediately when the component mounts
    checkScheduledPosts();
    
    // Check again every minute
    const interval = setInterval(checkScheduledPosts, 60000);
    
    // Cleanup interval on unmount
    return () => clearInterval(interval);
  }, []);
  
  // This component doesn't render anything
  return null;
}