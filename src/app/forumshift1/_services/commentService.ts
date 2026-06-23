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
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/app/utils/init-firebase';
import { encryptObject, decryptObject } from '@/app/utils/encryption';

export interface Comment {
  commentId: string;
  postId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: any;
  updatedAt?: any;
  isEdited: boolean;
  likes: Record<string, boolean>;
  stats: {
    likesCount: number;
  };
  parentCommentId?: string; // For replies
  mentions?: string[]; // User IDs mentioned
}

export interface CreateCommentData {
  postId: string;
  content: string;
  parentCommentId?: string;
  mentions?: string[];
}

export interface UpdateCommentData {
  commentId: string;
  content: string;
  mentions?: string[];
}

export class CommentService {
  private static COLLECTION = 'comments';

  // Create new comment
  static async createComment(data: CreateCommentData, authorId: string, authorName: string): Promise<string> {
    try {
      const now = serverTimestamp();

      const commentData = {
        postId: data.postId,
        authorId,
        authorName,
        content: data.content,
        createdAt: now,
        isEdited: false,
        likes: {},
        stats: {
          likesCount: 0
        },
        parentCommentId: data.parentCommentId || null,
        mentions: data.mentions || []
      };

      // Encrypt the comment data
      const encryptedData = await encryptObject(commentData);

      // Create comment document
      const docRef = await addDoc(collection(db, this.COLLECTION), encryptedData);

      // Update comment with its ID
      await updateDoc(docRef, {
        commentId: docRef.id
      });

      // Update post reply count
      await this.updatePostReplyCount(data.postId, 1);

      return docRef.id;
    } catch (error) {
      console.error('Error creating comment:', error);
      throw error;
    }
  }

  // Get comment by ID
  static async getComment(commentId: string): Promise<Comment | null> {
    try {
      const docRef = doc(db, this.COLLECTION, commentId);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) return null;

      const rawData = docSnap.data();

      // Try to decrypt, but handle cases where some fields might not be encrypted
      let decryptedData;
      try {
        decryptedData = await decryptObject(rawData);
      } catch (decryptError) {
        console.warn('Partial decryption failed, using raw data:', decryptError);
        decryptedData = rawData;
      }

      return {
        commentId: docSnap.id,
        ...decryptedData
      } as Comment;
    } catch (error) {
      console.error('Error fetching comment:', error);
      throw error;
    }
  }

  // Get comments for a post
  static async getCommentsForPost(postId: string): Promise<Comment[]> {
    try {
      const q = query(
        collection(db, this.COLLECTION),
        where('postId', '==', postId),
        orderBy('createdAt', 'asc')
      );

      const snapshot = await getDocs(q);
      const comments = await Promise.all(
        snapshot.docs.map(async (docSnap) => {
          const rawData = docSnap.data();

          let decryptedData;
          try {
            decryptedData = await decryptObject(rawData);
          } catch (decryptError) {
            console.warn('Partial decryption failed for comment, using raw data:', decryptError);
            decryptedData = rawData;
          }

          return {
            commentId: docSnap.id,
            ...decryptedData
          } as Comment;
        })
      );

      return comments;
    } catch (error) {
      console.error('Error fetching comments for post:', error);
      throw error;
    }
  }

  // Update comment
  static async updateComment(data: UpdateCommentData): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, data.commentId);

      const updateData = {
        content: data.content,
        mentions: data.mentions || [],
        updatedAt: serverTimestamp(),
        isEdited: true
      };

      const encryptedData = await encryptObject(updateData);
      await updateDoc(docRef, encryptedData);
    } catch (error) {
      console.error('Error updating comment:', error);
      throw error;
    }
  }

  // Delete comment
  static async deleteComment(commentId: string): Promise<void> {
    try {
      // Get comment to check post ID for updating reply count
      const comment = await this.getComment(commentId);

      if (comment) {
        // Update post reply count
        await this.updatePostReplyCount(comment.postId, -1);
      }

      // Delete comment document
      await deleteDoc(doc(db, this.COLLECTION, commentId));
    } catch (error) {
      console.error('Error deleting comment:', error);
      throw error;
    }
  }

  // Toggle like on comment
  static async toggleLike(commentId: string, userId: string, isLiked: boolean): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, commentId);

      // Get current comment data
      const commentDoc = await getDoc(docRef);
      if (!commentDoc.exists()) return;

      const currentData = commentDoc.data();
      let currentLikes = currentData.likes || {};

      if (isLiked) {
        currentLikes[userId] = true;
      } else {
        delete currentLikes[userId];
      }

      const newCount = Object.keys(currentLikes).filter(key => currentLikes[key]).length;

      await updateDoc(docRef, {
        likes: currentLikes,
        'stats.likesCount': newCount
      });

      console.log('❤️ Comment like toggled:', commentId, 'New count:', newCount);
    } catch (error) {
      console.error('Error toggling comment like:', error);
      throw error;
    }
  }

  // Get replies for a comment
  static async getRepliesForComment(parentCommentId: string): Promise<Comment[]> {
    try {
      const q = query(
        collection(db, this.COLLECTION),
        where('parentCommentId', '==', parentCommentId),
        orderBy('createdAt', 'asc')
      );

      const snapshot = await getDocs(q);
      const replies = await Promise.all(
        snapshot.docs.map(async (docSnap) => {
          const rawData = docSnap.data();

          let decryptedData;
          try {
            decryptedData = await decryptObject(rawData);
          } catch (decryptError) {
            console.warn('Partial decryption failed for reply, using raw data:', decryptError);
            decryptedData = rawData;
          }

          return {
            commentId: docSnap.id,
            ...decryptedData
          } as Comment;
        })
      );

      return replies;
    } catch (error) {
      console.error('Error fetching replies for comment:', error);
      throw error;
    }
  }

  // Update post reply count helper
  private static async updatePostReplyCount(postId: string, incrementValue: number): Promise<void> {
    try {
      const postRef = doc(db, 'postshift', postId);
      await updateDoc(postRef, {
        'stats.repliesCount': incrementValue > 0 ?
          increment(incrementValue) :
          increment(-Math.abs(incrementValue))
      });
    } catch (error) {
      console.warn('Could not update post reply count:', error);
    }
  }

  // Get comment count for a post
  static async getCommentCountForPost(postId: string): Promise<number> {
    try {
      const q = query(
        collection(db, this.COLLECTION),
        where('postId', '==', postId)
      );

      const snapshot = await getDocs(q);
      return snapshot.size;
    } catch (error) {
      console.error('Error getting comment count:', error);
      return 0;
    }
  }

  // Report comment
  static async reportComment(commentId: string, reportedBy: string, reasons: string[], notes?: string): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, commentId);
      const commentDoc = await getDoc(docRef);

      if (!commentDoc.exists()) {
        throw new Error('Comment not found');
      }

      const currentData = await decryptObject(commentDoc.data());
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
      console.error('Error reporting comment:', error);
      throw error;
    }
  }
}