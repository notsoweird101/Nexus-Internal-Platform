// This file would be saved in your Firebase Functions directory
// e.g., firebase/functions/src/schedulePost.ts

import { onSchedule } from 'firebase-functions/v2/scheduler';
import * as logger from 'firebase-functions/logger';
import { getDatabase, ref, get, set, remove, update } from 'firebase/database';
import { initializeApp } from 'firebase-admin/app';
import * as admin from 'firebase-admin';

// Initialize Firebase Admin
if (!admin.apps.length) {
  initializeApp();
}

// Get database reference
const db = getDatabase();

// Define interfaces for type safety
interface ScheduledPost {
  scheduledFor: string;
  processing?: boolean;
  processingStarted?: number;
  uniqueId?: string;
  status?: string;
  [key: string]: any; // Allow other properties
}

interface PostToMove {
  post: ScheduledPost;
  postId: string;
  categoryId: string;
  forumId: string;
}

interface PostToDelete {
  categoryId: string;
  forumId: string;
  postId: string;
}

interface CleanupItem {
  categoryId: string;
  forumId: string;
  postId: string;
  action: 'reset' | 'delete';
}

/**
 * Cloud function that runs every minute to check for scheduled posts
 * that need to be published
 */
export const publishScheduledPosts = onSchedule({
  schedule: '* * * * *', // Cron syntax: run every minute
  region: 'us-central1',  // Or your preferred region
  timeZone: 'UTC', // You can adjust this to your preferred timezone
  retryCount: 3, // Number of retry attempts if function fails
  maxRetrySeconds: 60, // Max retry time
}, async () => {
  const now = new Date();
  logger.info('Checking for scheduled posts to publish', { timestamp: now.toISOString() });
  
  try {
    // Get all scheduled posts
    const scheduledPostsRef = ref(db, 'scheduled_posts');
    const scheduledPostsSnapshot = await get(scheduledPostsRef);
    
    if (!scheduledPostsSnapshot.exists()) {
      logger.info('No scheduled posts found');
      return;
    }
    
    const scheduledPosts = scheduledPostsSnapshot.val();
    
    // Keep track of processed posts to prevent duplicates
    const processedPostIds = new Set<string>();
    const processedUniqueIds = new Set<string>();
    
    // Track posts that need to be moved/deleted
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
          const post: ScheduledPost = forumPosts[postId];
          
          // Skip already processed posts
          if (processedPostIds.has(postId)) {
            return;
          }
          
          // Skip posts that are being processed
          if (post.processing === true) {
            return;
          }
          
          // Check for duplicate uniqueId
          if (post.uniqueId && processedUniqueIds.has(post.uniqueId)) {
            logger.info(`Skipping duplicate post with uniqueId: ${post.uniqueId}`);
            
            // Add to delete list
            postsToDelete.push({
              categoryId,
              forumId,
              postId
            });
            
            return;
          }
          
          // Check if it's time to publish this post
          if (post && post.scheduledFor) {
            const scheduledTime = new Date(post.scheduledFor);
            
            if (scheduledTime <= now) {
              // Mark this post as processed
              processedPostIds.add(postId);
              
              // If it has a uniqueId, track it
              if (post.uniqueId) {
                processedUniqueIds.add(post.uniqueId);
              }
              
              // Time to publish this post
              postsToMove.push({
                post: post,
                postId: postId,
                categoryId: categoryId,
                forumId: forumId
              });
              
              // Mark for deletion from scheduled posts
              postsToDelete.push({
                categoryId: categoryId,
                forumId: forumId,
                postId: postId
              });
            }
          }
        });
      });
    });
    
    // First mark posts as being processed
    const markingPromises = postsToMove.map(item => {
      const processingRef = ref(db, `scheduled_posts/${item.categoryId}/${item.forumId}/${item.postId}`);
      return update(processingRef, {
        processing: true,
        processingStarted: Date.now()
      });
    });
    
    await Promise.all(markingPromises);
    
    // Check each post for duplicates in the published posts collection
    for (const item of postsToMove) {
      try {
        let isDuplicate = false;
        
        // Check for duplicates by uniqueId if available
        if (item.post.uniqueId) {
          const duplicatePostRef = ref(db, `post/${item.categoryId}/${item.forumId}`);
          const duplicateSnapshot = await get(duplicatePostRef);
          
          if (duplicateSnapshot.exists()) {
            const posts = duplicateSnapshot.val();
            
            // Check if any post has the same uniqueId
            isDuplicate = Object.values(posts).some(
              (post: any) => post.uniqueId === item.post.uniqueId
            );
          }
        }
        
        if (isDuplicate) {
          logger.info(`Found duplicate of post ${item.postId} in target collection, skipping`);
          continue;
        }
        
        // Remove scheduling metadata that shouldn't be in the final post
        const { scheduledFor, processing, processingStarted, ...postData } = item.post;
        
        // Update status to published
        postData.status = 'published';
        
        // Use the original postId for the target post
        const targetPostRef = ref(db, `post/${item.categoryId}/${item.forumId}/${item.postId}`);
        
        await set(targetPostRef, postData);
        logger.info(`Published post ${item.postId} to ${item.categoryId}/${item.forumId}`);
      } catch (error) {
        logger.error(`Error processing post ${item.postId}:`, error);
      }
    }
    
    // Delete posts from scheduled collection after they're published
    const deletePromises = postsToDelete.map(item => {
      const { categoryId, forumId, postId } = item;
      const deleteRef = ref(db, `scheduled_posts/${categoryId}/${forumId}/${postId}`);
      return remove(deleteRef);
    });
    
    await Promise.all(deletePromises);
    
    logger.info(`Published ${postsToMove.length} scheduled posts`);
  } catch (error) {
    logger.error('Error publishing scheduled posts:', error);
  }
});

// Add a cleanup function for stale posts
export const cleanupScheduledPosts = onSchedule({
  schedule: '0 0 * * *', // Run daily at midnight
  region: 'us-central1',
  timeZone: 'UTC',
}, async () => {
  try {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    // Get all scheduled posts
    const scheduledPostsRef = ref(db, 'scheduled_posts');
    const snapshot = await get(scheduledPostsRef);
    
    if (!snapshot.exists()) {
      return;
    }
    
    const scheduledPosts = snapshot.val();
    let cleanedCount = 0;
    
    // Posts to clean up
    const postsToCleanup: CleanupItem[] = [];
    
    // Find posts to clean up
    Object.keys(scheduledPosts).forEach(categoryId => {
      const categoryPosts = scheduledPosts[categoryId];
      if (!categoryPosts) return;
      
      Object.keys(categoryPosts).forEach(forumId => {
        const forumPosts = categoryPosts[forumId];
        if (!forumPosts) return;
        
        Object.keys(forumPosts).forEach(postId => {
          const post: ScheduledPost = forumPosts[postId];
          
          // Clean up stuck processing posts
          if (post.processing === true && post.processingStarted) {
            const processingTime = new Date(post.processingStarted);
            if ((now.getTime() - processingTime.getTime()) > 3600000) { // 1 hour
              postsToCleanup.push({ categoryId, forumId, postId, action: 'reset' });
              cleanedCount++;
            }
          }
          
          // Clean up old scheduled posts
          if (post.scheduledFor) {
            const scheduledTime = new Date(post.scheduledFor);
            if (scheduledTime < oneDayAgo) {
              postsToCleanup.push({ categoryId, forumId, postId, action: 'delete' });
              cleanedCount++;
            }
          }
        });
      });
    });
    
    // Process cleanup actions
    for (const item of postsToCleanup) {
      try {
        if (item.action === 'reset') {
          // Reset processing status
          const resetRef = ref(db, `scheduled_posts/${item.categoryId}/${item.forumId}/${item.postId}`);
          await update(resetRef, {
            processing: false,
            processingStarted: null,
            processingError: 'Timeout - reset by cleanup function'
          });
        } else if (item.action === 'delete') {
          // Delete the post
          const deleteRef = ref(db, `scheduled_posts/${item.categoryId}/${item.forumId}/${item.postId}`);
          await remove(deleteRef);
        }
      } catch (error) {
        logger.error(`Error cleaning up post:`, error);
      }
    }
    
    logger.info(`Cleaned up ${cleanedCount} stale scheduled posts`);
  } catch (error) {
    logger.error('Error in cleanup function:', error);
  }
});