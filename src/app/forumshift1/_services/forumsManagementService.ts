import {
  doc,
  updateDoc,
  serverTimestamp,
  increment,
  getDoc
} from 'firebase/firestore';
import { db } from '@/app/utils/init-firebase';
import { generateForumPermissions } from '../_types/forums';
import type { CreateForumData, UpdateForumData, Forum } from '../_types/forums';

export class ForumsManagementService {
  private static COLLECTION = 'forumshift';

  static async createForum(data: CreateForumData, adminId: string): Promise<string> {
    try {
      const forumId = `forum_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const forumData: Forum = {
        id: forumId,
        title: data.title,
        description: data.description,
        isActive: true,
        order: data.order,
        subID: data.categoryId,
        accessLevel: data.accessLevel,
        icon: data.icon,
        stats: {
          postsCount: 0,
          lastPostId: '',
          lastPostAuthorName: '',
          repliesCount: 0
        },
        // AUTO-GENERATE permissions based on accessLevel
        permissions: generateForumPermissions(data.accessLevel),
        // Set moderation requirement (only public forums can have moderation)
        requiresModeration: data.accessLevel === 'public',
        createdBy: adminId,
        createdAt: serverTimestamp(),
        managementNotes: data.managementNotes || ''
      };

      // Add forum to the category document
      const categoryRef = doc(db, this.COLLECTION, data.categoryId);
      await updateDoc(categoryRef, {
        [`forums.${forumId}`]: forumData,
        'stats.forumsCount': increment(1),
        updatedBy: adminId,
        updatedAt: serverTimestamp()
      });

      return forumId;
    } catch (error) {
      console.error('Error creating forum:', error);
      throw error;
    }
  }

  static async updateForum(categoryId: string, forumId: string, data: UpdateForumData): Promise<void> {
    try {
      const categoryRef = doc(db, this.COLLECTION, categoryId);
      const categoryDoc = await getDoc(categoryRef);
      
      if (!categoryDoc.exists()) {
        throw new Error('Category not found');
      }

      const categoryData = categoryDoc.data();
      const currentForum = categoryData.forums[forumId];
      
      if (!currentForum) {
        throw new Error('Forum not found');
      }

      const updateData: any = {
        ...currentForum,
        ...data,
        updatedAt: serverTimestamp()
      };

      // If accessLevel is being updated, regenerate permissions and moderation setting
      if (data.accessLevel !== undefined) {
        updateData.permissions = generateForumPermissions(data.accessLevel);
        updateData.requiresModeration = data.accessLevel === 'public';
        updateData.accessLevel = data.accessLevel;
      }

      // Update forum in the category document
      await updateDoc(categoryRef, {
        [`forums.${forumId}`]: updateData,
        updatedBy: data.updatedBy,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error updating forum:', error);
      throw error;
    }
  }

  static async deleteForum(categoryId: string, forumId: string, adminId: string): Promise<void> {
    try {
      const categoryRef = doc(db, this.COLLECTION, categoryId);
      const categoryDoc = await getDoc(categoryRef);
      
      if (!categoryDoc.exists()) {
        throw new Error('Category not found');
      }

      const categoryData = categoryDoc.data();
      const forum = categoryData.forums[forumId];
      
      if (!forum) {
        throw new Error('Forum not found');
      }

      // Check if forum has posts (optional - you might want to allow this)
      if (forum.stats.postsCount > 0) {
        console.warn(`Deleting forum with ${forum.stats.postsCount} posts`);
      }

      // Remove forum from category and update stats
      await updateDoc(categoryRef, {
        [`forums.${forumId}`]: null, // This removes the field
        'stats.forumsCount': increment(-1),
        updatedBy: adminId,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error deleting forum:', error);
      throw error;
    }
  }

  static async getForum(categoryId: string, forumId: string): Promise<Forum | null> {
    try {
      const categoryRef = doc(db, this.COLLECTION, categoryId);
      const categoryDoc = await getDoc(categoryRef);
      
      if (!categoryDoc.exists()) {
        return null;
      }
      
      const categoryData = categoryDoc.data();
      const forum = categoryData.forums?.[forumId];
      
      return forum || null;
    } catch (error) {
      console.error('Error fetching forum:', error);
      throw error;
    }
  }

  static async getForumsByCategory(categoryId: string): Promise<Forum[]> {
    try {
      const categoryRef = doc(db, this.COLLECTION, categoryId);
      const categoryDoc = await getDoc(categoryRef);
      
      if (!categoryDoc.exists()) {
        return [];
      }
      
      const categoryData = categoryDoc.data();
      const forums = Object.values(categoryData.forums || {}) as Forum[];
      
      return forums.sort((a, b) => a.order - b.order);
    } catch (error) {
      console.error('Error fetching forums by category:', error);
      throw error;
    }
  }

  // Get forums by access level
  static async getForumsByAccessLevel(accessLevel: string): Promise<Forum[]> {
    try {
      const categories = await import('./categoriesManagementService').then(m => 
        m.CategoriesManagementService.getAllCategories()
      );
      
      const forums: Forum[] = [];
      categories.forEach(category => {
        Object.values(category.forums || {}).forEach((forum: any) => {
          if (forum.accessLevel === accessLevel) {
            forums.push(forum);
          }
        });
      });
      
      return forums.sort((a, b) => a.order - b.order);
    } catch (error) {
      console.error('Error fetching forums by access level:', error);
      throw error;
    }
  }

  // Batch update forum orders within a category (for reordering)
  static async updateForumOrders(
    categoryId: string, 
    updates: Array<{forumId: string; order: number}>,
    adminId: string
  ): Promise<void> {
    try {
      const categoryRef = doc(db, this.COLLECTION, categoryId);
      const categoryDoc = await getDoc(categoryRef);
      
      if (!categoryDoc.exists()) {
        throw new Error('Category not found');
      }

      const categoryData = categoryDoc.data();
      const updatedForums = { ...categoryData.forums };

      // Update the order for each forum
      updates.forEach(update => {
        if (updatedForums[update.forumId]) {
          updatedForums[update.forumId] = {
            ...updatedForums[update.forumId],
            order: update.order,
            updatedAt: serverTimestamp()
          };
        }
      });

      await updateDoc(categoryRef, {
        forums: updatedForums,
        updatedBy: adminId,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error updating forum orders:', error);
      throw error;
    }
  }

  // Toggle forum active status
  static async toggleForumStatus(
    categoryId: string, 
    forumId: string, 
    isActive: boolean, 
    adminId: string
  ): Promise<void> {
    try {
      const categoryRef = doc(db, this.COLLECTION, categoryId);
      const categoryDoc = await getDoc(categoryRef);
      
      if (!categoryDoc.exists()) {
        throw new Error('Category not found');
      }

      const categoryData = categoryDoc.data();
      const currentForum = categoryData.forums[forumId];
      
      if (!currentForum) {
        throw new Error('Forum not found');
      }

      await updateDoc(categoryRef, {
        [`forums.${forumId}`]: {
          ...currentForum,
          isActive,
          updatedBy: adminId,
          updatedAt: serverTimestamp()
        },
        updatedBy: adminId,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error toggling forum status:', error);
      throw error;
    }
  }

  // Update forum moderation settings (only for public forums)
  static async updateForumModerationSettings(
    categoryId: string,
    forumId: string,
    requiresModeration: boolean,
    adminId: string
  ): Promise<void> {
    try {
      const categoryRef = doc(db, this.COLLECTION, categoryId);
      const categoryDoc = await getDoc(categoryRef);
      
      if (!categoryDoc.exists()) {
        throw new Error('Category not found');
      }

      const categoryData = categoryDoc.data();
      const currentForum = categoryData.forums[forumId];
      
      if (!currentForum) {
        throw new Error('Forum not found');
      }

      // Only allow moderation settings for public forums
      if (currentForum.accessLevel !== 'public') {
        throw new Error('Moderation settings can only be changed for public forums');
      }

      await updateDoc(categoryRef, {
        [`forums.${forumId}`]: {
          ...currentForum,
          requiresModeration,
          updatedBy: adminId,
          updatedAt: serverTimestamp()
        },
        updatedBy: adminId,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error updating forum moderation settings:', error);
      throw error;
    }
  }

  // Get forum statistics
  static async getForumStats(categoryId: string, forumId: string) {
    try {
      const forum = await this.getForum(categoryId, forumId);
      return forum?.stats || {
        postsCount: 0,
        lastPostId: '',
        lastPostAuthorName: '',
        repliesCount: 0
      };
    } catch (error) {
      console.error('Error fetching forum stats:', error);
      throw error;
    }
  }
}
