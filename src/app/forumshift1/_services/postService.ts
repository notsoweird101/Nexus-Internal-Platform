import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
  increment,
  writeBatch,
  Timestamp,
  FieldValue
} from 'firebase/firestore';
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from 'firebase/storage';
import { db } from '@/app/utils/init-firebase';
import { encryptObject, decryptObject } from '@/app/utils/encryption';
import type { CreatePostData, UpdatePostData, Post, PostAttachment } from '../_types/posts';

export class PostService {
  private static COLLECTION = 'postshift';

  // Upload attachment to Firebase Storage
  private static async uploadAttachment(file: File, postId: string): Promise<PostAttachment> {
    const storage = getStorage();
    const filename = `${Date.now()}_${file.name}`;
    const storagePath = `posts/${postId}/${filename}`;
    const fileRef = storageRef(storage, storagePath);

    await uploadBytes(fileRef, file);
    const downloadURL = await getDownloadURL(fileRef);

    return {
      name: file.name,
      url: downloadURL,
      uploadedAt: new Date().toISOString(),
      uploadedBy: 'current-user', // Get from auth
      type: file.type,
      size: file.size
    };
  }

  // Create new post
  static async createPost(data: CreatePostData, authorId: string, authorName: string): Promise<string> {
    try {
      const now = serverTimestamp();
      
      // Determine if post needs moderation (public forums only)
      const needsModeration = await this.checkIfForumNeedsModeration(data.categoryId, data.forumId);
      
      // Determine status
      let status: Post['status'] = 'published';
      if (data.scheduledFor) {
        status = 'scheduled';
      }

      // Create the base post data with proper typing
      const postData: Record<string, any> = {
        authorId,
        authorName,
        title: data.title,
        description: data.description,
        content: data.content,
        createdAt: now, // serverTimestamp() returns FieldValue
        
        // Scheduling - handle Timestamp conversion properly
        status,
        
        // Privacy
        privacy: data.privacy,
        
        // Location
        categoryId: data.categoryId,
        forumId: data.forumId,
        
        // Views - Initialize with author as first viewer
        views: {
          count: 1,
          viewedBy: {
            [authorId]: now
          }
        },

        // Stats
        stats: {
          likesCount: 0,
          viewsCount: 1, // Start with 1 because author is first viewer
          repliesCount: 0
        },
        
        // Content
        priority: data.priority || 'Low',
        tags: data.tags || [],
        
        // Metadata
        isEdited: false,
        isPinned: false,
        isLocked: false
      };

      // Add conditional fields
      if (data.scheduledFor) {
        postData.scheduledFor = Timestamp.fromDate(data.scheduledFor);
      }

      if (status === 'published') {
        postData.publishedAt = now; // serverTimestamp() for published posts
      }

      // Add moderation field only for public forums
      if (needsModeration) {
        postData.moderation = {
          moderatorApproved: false,
          isUnderReview: false
        };
      }

      // Encrypt the post data
      const encryptedData = await encryptObject(postData);
      
      // Create post document
      const docRef = await addDoc(collection(db, this.COLLECTION), encryptedData);
      
      // Upload attachment if present
      if (data.attachment) {
        const attachmentData = await this.uploadAttachment(data.attachment, docRef.id);
        await updateDoc(docRef, {
          attachment: await encryptObject(attachmentData)
        });
      }

      // Update post with its ID
      await updateDoc(docRef, {
        postId: docRef.id
      });

      return docRef.id;
    } catch (error) {
      console.error('Error creating post:', error);
      throw error;
    }
  }

  // Check if forum requires moderation
  private static async checkIfForumNeedsModeration(categoryId: string, forumId: string): Promise<boolean> {
    try {
      // Get forum data to check if it requires moderation
      const categoryRef = doc(db, 'forumshift', categoryId);
      const categoryDoc = await getDoc(categoryRef);
      
      if (!categoryDoc.exists()) return false;
      
      const categoryData = categoryDoc.data();
      const forum = categoryData.forums?.[forumId];
      
      // Only public forums require moderation
      return forum?.accessLevel === 'public' && forum?.requiresModeration === true;
    } catch (error) {
      console.error('Error checking forum moderation:', error);
      return false;
    }
  }

// Update the getPost method to handle mixed encryption
static async getPost(postId: string): Promise<Post | null> {
  try {
    const docRef = doc(db, this.COLLECTION, postId);
    const docSnap = await getDoc(docRef);
    
    if (!docSnap.exists()) return null;
    
    const rawData = docSnap.data();
    
    // ✅ Some fields are unencrypted, others are encrypted
    // Try to decrypt, but handle cases where some fields might not be encrypted
    let decryptedData;
    try {
      decryptedData = await decryptObject(rawData);
    } catch (decryptError) {
      console.warn('Partial decryption failed, using raw data:', decryptError);
      decryptedData = rawData;
    }
    
    return {
      postId: docSnap.id,
      ...decryptedData
    } as Post;
  } catch (error) {
    console.error('Error fetching post:', error);
    throw error;
  }
}

  // Update post
  static async updatePost(data: UpdatePostData): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, data.postId);
      
      // Create update object with proper typing
      const updateData: Record<string, any> = {
        updatedAt: serverTimestamp(),
        isEdited: true
      };

      // Add fields to update (excluding postId and updatedBy)
      const fieldsToUpdate: (keyof UpdatePostData)[] = [
        'title', 'description', 'content', 'privacy', 'tags', 'priority'
      ];

      fieldsToUpdate.forEach(field => {
        if (field in data && data[field] !== undefined) {
          updateData[field] = data[field];
        }
      });

      // Handle scheduledFor separately due to Date -> Timestamp conversion
      if (data.scheduledFor) {
        updateData.scheduledFor = Timestamp.fromDate(data.scheduledFor);
      }
      
      const encryptedData = await encryptObject(updateData);
      await updateDoc(docRef, encryptedData);
    } catch (error) {
      console.error('Error updating post:', error);
      throw error;
    }
  }

  // Delete post
  static async deletePost(postId: string): Promise<void> {
    try {
      // Get post to check for attachments
      const post = await this.getPost(postId);
      
      // Delete attachment from storage if exists
      if (post?.attachment?.url) {
        try {
          const storage = getStorage();
          const attachmentRef = storageRef(storage, post.attachment.url);
          await deleteObject(attachmentRef);
        } catch (storageError) {
          console.warn('Could not delete attachment:', storageError);
        }
      }
      
      // Delete post document
      await deleteDoc(doc(db, this.COLLECTION, postId));
    } catch (error) {
      console.error('Error deleting post:', error);
      throw error;
    }
  }

// Increment view count - properly update both count and viewedBy
static async incrementViews(postId: string, userId: string): Promise<void> {
  try {
    const docRef = doc(db, this.COLLECTION, postId);
    
    // Get current post data
    const postDoc = await getDoc(docRef);
    if (!postDoc.exists()) return;
    
    const currentData = postDoc.data();
    let currentViews = currentData.views || { count: 0, viewedBy: {} };
    
    // Only increment if user hasn't viewed before
    if (!currentViews.viewedBy || !currentViews.viewedBy[userId]) {
      const newViewedBy = {
        ...currentViews.viewedBy,
        [userId]: serverTimestamp()
      };
      
      const newCount = Object.keys(newViewedBy).length;
      
      await updateDoc(docRef, {
        'views.count': newCount,
        'views.viewedBy': newViewedBy,
        'stats.viewsCount': newCount // Keep stats in sync
      });
      
      console.log('👁️ View incremented for post:', postId, 'New count:', newCount);
    }
  } catch (error) {
    console.error('Error incrementing views:', error);
  }
}

// Toggle like - properly update both count and likes object
static async toggleLike(postId: string, userId: string, isLiked: boolean): Promise<void> {
  try {
    const docRef = doc(db, this.COLLECTION, postId);
    
    // Get current post data
    const postDoc = await getDoc(docRef);
    if (!postDoc.exists()) return;
    
    const currentData = postDoc.data();
    let currentLikes = currentData.likes || {};
    
    if (isLiked) {
      currentLikes[userId] = true;
    } else {
      delete currentLikes[userId];
    }
    
    const newCount = Object.keys(currentLikes).filter(key => currentLikes[key]).length;
    
    await updateDoc(docRef, {
      likes: currentLikes,
      'stats.likesCount': newCount // Keep stats in sync
    });
    
    console.log('❤️ Like toggled for post:', postId, 'New count:', newCount);
  } catch (error) {
    console.error('Error toggling like:', error);
    throw error;
  }
}

  // Publish scheduled post (for background service)
  static async publishScheduledPost(postId: string): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, postId);
      await updateDoc(docRef, {
        status: 'published',
        publishedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error publishing scheduled post:', error);
      throw error;
    }
  }

  // Get posts by author
  static async getPostsByAuthor(authorId: string, limit: number = 10): Promise<Post[]> {
    try {
      const q = query(
        collection(db, this.COLLECTION),
        where('authorId', '==', authorId),
        where('status', '==', 'published'),
        orderBy('createdAt', 'desc')
      );

      const snapshot = await getDocs(q);
      const posts = await Promise.all(
        snapshot.docs.map(async (docSnap) => {
          const encryptedData = docSnap.data();
          const decryptedData = await decryptObject(encryptedData);
          return {
            postId: docSnap.id,
            ...decryptedData
          } as Post;
        })
      );

      return posts;
    } catch (error) {
      console.error('Error fetching posts by author:', error);
      throw error;
    }
  }

  // Get post count for a specific forum
  static async getPostCountForForum(categoryId: string, forumId: string): Promise<number> {
    try {
      const q = query(
        collection(db, this.COLLECTION),
        where('categoryId', '==', categoryId),
        where('forumId', '==', forumId),
        where('status', '==', 'published')
      );

      const snapshot = await getDocs(q);
      return snapshot.size;
    } catch (error) {
      console.error('Error counting posts for forum:', error);
      return 0;
    }
  }

  // Get post counts for multiple forums
  static async getPostCountsForForums(forums: Array<{ categoryId: string; forumId: string }>): Promise<Record<string, number>> {
    try {
      const counts: Record<string, number> = {};

      await Promise.all(
        forums.map(async ({ categoryId, forumId }) => {
          const count = await this.getPostCountForForum(categoryId, forumId);
          counts[`${categoryId}_${forumId}`] = count;
        })
      );

      return counts;
    } catch (error) {
      console.error('Error counting posts for forums:', error);
      return {};
    }
  }

  // Get scheduled posts that are ready to publish
  static async getScheduledPostsReadyToPublish(): Promise<Post[]> {
    try {
      const now = Timestamp.now();
      const q = query(
        collection(db, this.COLLECTION),
        where('status', '==', 'scheduled'),
        where('scheduledFor', '<=', now),
        orderBy('scheduledFor', 'asc')
      );

      const snapshot = await getDocs(q);
      const posts = await Promise.all(
        snapshot.docs.map(async (docSnap) => {
          const encryptedData = docSnap.data();
          const decryptedData = await decryptObject(encryptedData);
          return {
            postId: docSnap.id,
            ...decryptedData
          } as Post;
        })
      );

      return posts;
    } catch (error) {
      console.error('Error fetching scheduled posts:', error);
      throw error;
    }
  }

  // Report post
  static async reportPost(postId: string, reportedBy: string, reasons: string[], notes?: string): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, postId);
      const postDoc = await getDoc(docRef);
      
      if (!postDoc.exists()) {
        throw new Error('Post not found');
      }

      const currentData = await decryptObject(postDoc.data());
      const currentReporting = currentData.reporting || {
        reportedBy: [],
        reportCount: 0,
        reportReasons: {}
      };

      // Add new report
      if (!currentReporting.reportedBy.includes(reportedBy)) {
        currentReporting.reportedBy.push(reportedBy);
        currentReporting.reportCount = currentReporting.reportedBy.length;
      }

      currentReporting.reportReasons = currentReporting.reportReasons || {};
      currentReporting.reportReasons[reportedBy] = reasons;
      currentReporting.lastReportedAt = serverTimestamp() as any;

      const encryptedReporting = await encryptObject({ reporting: currentReporting });
      await updateDoc(docRef, encryptedReporting);
    } catch (error) {
      console.error('Error reporting post:', error);
      throw error;
    }
  }

  // Pin/Unpin post (admin only)
  static async togglePinPost(postId: string, isPinned: boolean): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, postId);
      await updateDoc(docRef, {
        isPinned,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error toggling pin status:', error);
      throw error;
    }
  }

  // Lock/Unlock post (admin only)
  static async toggleLockPost(postId: string, isLocked: boolean): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, postId);
      await updateDoc(docRef, {
        isLocked,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error toggling lock status:', error);
      throw error;
    }
  }
}
