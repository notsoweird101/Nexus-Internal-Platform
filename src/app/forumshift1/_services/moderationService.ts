import {
  doc,
  updateDoc,
  serverTimestamp,
  getDoc,
  writeBatch,
  collection,
  query,
  where,
  getDocs
} from 'firebase/firestore';
import { db } from '@/app/utils/init-firebase';
import { decryptObject } from '@/app/utils/encryption';

export class ModerationService {
  private static COLLECTION = 'postshift';

  // Approve single post
  static async approvePost(postId: string, moderatorId: string, notes?: string): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, postId);
      const postDoc = await getDoc(docRef);
      
      if (!postDoc.exists()) {
        throw new Error('Post not found');
      }

      const currentData = await decryptObject(postDoc.data());
      
      // Update moderation status
      const moderationUpdate = {
        'moderation.moderatorApproved': true,
        'moderation.moderatedBy': moderatorId,
        'moderation.moderatedAt': serverTimestamp(),
        'moderation.moderationNotes': notes || '',
        'moderation.isUnderReview': false,
        'publishedAt': serverTimestamp(), // Set publish time
        'updatedAt': serverTimestamp()
      };

      await updateDoc(docRef, moderationUpdate);
      
      console.log(`Post ${postId} approved by ${moderatorId}`);
    } catch (error) {
      console.error('Error approving post:', error);
      throw error;
    }
  }

  // Reject single post
  static async rejectPost(postId: string, moderatorId: string, notes?: string): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, postId);
      const postDoc = await getDoc(docRef);
      
      if (!postDoc.exists()) {
        throw new Error('Post not found');
      }

      const moderationUpdate = {
        'moderation.moderatorApproved': false,
        'moderation.moderatedBy': moderatorId,
        'moderation.moderatedAt': serverTimestamp(),
        'moderation.moderationNotes': notes || '',
        'moderation.isUnderReview': false,
        'status': 'archived', // Move rejected posts to archived
        'updatedAt': serverTimestamp()
      };

      await updateDoc(docRef, moderationUpdate);
      
      console.log(`Post ${postId} rejected by ${moderatorId}`);
    } catch (error) {
      console.error('Error rejecting post:', error);
      throw error;
    }
  }

  // Bulk approve posts
  static async bulkApprovePost(postIds: string[], moderatorId: string, notes?: string): Promise<{
    successful: string[];
    failed: Array<{postId: string; error: string}>;
  }> {
    const successful: string[] = [];
    const failed: Array<{postId: string; error: string}> = [];

    try {
      const batch = writeBatch(db);
      
      for (const postId of postIds) {
        try {
          const docRef = doc(db, this.COLLECTION, postId);
          const postDoc = await getDoc(docRef);
          
          if (!postDoc.exists()) {
            failed.push({ postId, error: 'Post not found' });
            continue;
          }

          batch.update(docRef, {
            'moderation.moderatorApproved': true,
            'moderation.moderatedBy': moderatorId,
            'moderation.moderatedAt': serverTimestamp(),
            'moderation.moderationNotes': notes || '',
            'moderation.isUnderReview': false,
            'publishedAt': serverTimestamp(),
            'updatedAt': serverTimestamp()
          });
          
          successful.push(postId);
        } catch (error) {
          failed.push({ 
            postId, 
            error: error instanceof Error ? error.message : 'Unknown error' 
          });
        }
      }

      await batch.commit();
      console.log(`Bulk approved ${successful.length} posts`);
      
    } catch (error) {
      console.error('Error in bulk approval:', error);
      // Mark all remaining as failed
      postIds.forEach(postId => {
        if (!successful.includes(postId) && !failed.some(f => f.postId === postId)) {
          failed.push({ postId, error: 'Batch operation failed' });
        }
      });
    }

    return { successful, failed };
  }

  // Bulk reject posts
  static async bulkRejectPosts(postIds: string[], moderatorId: string, notes?: string): Promise<{
    successful: string[];
    failed: Array<{postId: string; error: string}>;
  }> {
    const successful: string[] = [];
    const failed: Array<{postId: string; error: string}> = [];

    try {
      const batch = writeBatch(db);
      
      for (const postId of postIds) {
        try {
          const docRef = doc(db, this.COLLECTION, postId);
          const postDoc = await getDoc(docRef);
          
          if (!postDoc.exists()) {
            failed.push({ postId, error: 'Post not found' });
            continue;
          }

          batch.update(docRef, {
            'moderation.moderatorApproved': false,
            'moderation.moderatedBy': moderatorId,
            'moderation.moderatedAt': serverTimestamp(),
            'moderation.moderationNotes': notes || '',
            'moderation.isUnderReview': false,
            'status': 'archived',
            'updatedAt': serverTimestamp()
          });
          
          successful.push(postId);
        } catch (error) {
          failed.push({ 
            postId, 
            error: error instanceof Error ? error.message : 'Unknown error' 
          });
        }
      }

      await batch.commit();
      console.log(`Bulk rejected ${successful.length} posts`);
      
    } catch (error) {
      console.error('Error in bulk rejection:', error);
      postIds.forEach(postId => {
        if (!successful.includes(postId) && !failed.some(f => f.postId === postId)) {
          failed.push({ postId, error: 'Batch operation failed' });
        }
      });
    }

    return { successful, failed };
  }

  // Get moderation statistics
  static async getModerationStats(categoryId?: string, forumId?: string): Promise<{
    pending: number;
    approved: number;
    rejected: number;
  }> {
    try {
      let baseQuery = collection(db, this.COLLECTION);
      
      // Add filters if provided
      const constraints = [];
      if (categoryId) constraints.push(where('categoryId', '==', categoryId));
      if (forumId) constraints.push(where('forumId', '==', forumId));
      
      const q = query(baseQuery, ...constraints);
      const snapshot = await getDocs(q);
      
      let pending = 0;
      let approved = 0;
      let rejected = 0;

      await Promise.all(
        snapshot.docs.map(async (docSnap) => {
          try {
            const encryptedData = docSnap.data();
            const decryptedData = await decryptObject(encryptedData);
            
            if (decryptedData.moderation) {
              if (decryptedData.moderation.moderatorApproved === true) {
                approved++;
              } else if (decryptedData.status === 'archived') {
                rejected++;
              } else {
                pending++;
              }
            }
          } catch (error) {
            console.warn('Error decrypting post for stats:', error);
          }
        })
      );

      return { pending, approved, rejected };
    } catch (error) {
      console.error('Error getting moderation stats:', error);
      return { pending: 0, approved: 0, rejected: 0 };
    }
  }

  // Mark post as under review
  static async markUnderReview(postId: string, moderatorId: string): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, postId);
      await updateDoc(docRef, {
        'moderation.isUnderReview': true,
        'moderation.moderatedBy': moderatorId,
        'updatedAt': serverTimestamp()
      });
    } catch (error) {
      console.error('Error marking post under review:', error);
      throw error;
    }
  }
}
