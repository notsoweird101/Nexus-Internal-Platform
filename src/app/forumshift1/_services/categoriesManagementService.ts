import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  getDocs,
  query,
  orderBy,
  getDoc
} from 'firebase/firestore';
import { db } from '@/app/utils/init-firebase';
import { generateCategoryPermissions } from '../_types/forums';
import type { CreateCategoryData, UpdateCategoryData, Category } from '../_types/forums';

export class CategoriesManagementService {
  private static COLLECTION = 'forumshift';

  static async createCategory(data: CreateCategoryData, adminId: string): Promise<string> {
    try {
      const categoryData = {
        categoryName: data.categoryName,
        displayName: data.displayName,
        description: data.description,
        position: data.position,
        isActive: true,
        accessLevel: data.accessLevel,
        icon: data.icon,
        forums: {},
        stats: {
          forumsCount: 0,
          totalPosts: 0,
          totalReplies: 0
        },
        // AUTO-GENERATE permissions based on accessLevel
        permissions: generateCategoryPermissions(data.accessLevel),
        createdBy: adminId,
        createdAt: serverTimestamp(),
        managementNotes: data.managementNotes || '',
        // Backward compatibility
        CatID: '', // Will be set after creation
        name: data.categoryName
      };

      const docRef = await addDoc(collection(db, this.COLLECTION), categoryData);
      
      // Update with generated ID
      await updateDoc(docRef, {
        categoryId: docRef.id,
        CatID: docRef.id
      });

      return docRef.id;
    } catch (error) {
      console.error('Error creating category:', error);
      throw error;
    }
  }

  static async updateCategory(categoryId: string, data: UpdateCategoryData): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, categoryId);
      
      const updateData: any = {
        ...data,
        updatedAt: serverTimestamp()
      };

      // If accessLevel is being updated, regenerate permissions
      if (data.accessLevel !== undefined) {
        updateData.permissions = generateCategoryPermissions(data.accessLevel);
      }

      await updateDoc(docRef, updateData);
    } catch (error) {
      console.error('Error updating category:', error);
      throw error;
    }
  }

  static async deleteCategory(categoryId: string): Promise<void> {
    try {
      // First check if category has forums
      const categoryRef = doc(db, this.COLLECTION, categoryId);
      const categoryDoc = await getDoc(categoryRef);
      
      if (!categoryDoc.exists()) {
        throw new Error('Category not found');
      }

      const categoryData = categoryDoc.data() as Category;
      const forumCount = Object.keys(categoryData.forums || {}).length;
      
      if (forumCount > 0) {
        throw new Error(`Cannot delete category with ${forumCount} forums. Delete forums first.`);
      }

      await deleteDoc(categoryRef);
    } catch (error) {
      console.error('Error deleting category:', error);
      throw error;
    }
  }

  static async getCategory(categoryId: string): Promise<Category | null> {
    try {
      const docRef = doc(db, this.COLLECTION, categoryId);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        return {
          categoryId: docSnap.id,
          ...docSnap.data()
        } as Category;
      }
      return null;
    } catch (error) {
      console.error('Error fetching category:', error);
      throw error;
    }
  }

  static async getAllCategories(): Promise<Category[]> {
    try {
      const q = query(collection(db, this.COLLECTION), orderBy('position', 'asc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({
        categoryId: doc.id,
        ...doc.data()
      })) as Category[];
    } catch (error) {
      console.error('Error fetching categories:', error);
      throw error;
    }
  }

  // Get categories by access level
  static async getCategoriesByAccessLevel(accessLevel: string): Promise<Category[]> {
    try {
      const allCategories = await this.getAllCategories();
      return allCategories.filter(cat => cat.accessLevel === accessLevel);
    } catch (error) {
      console.error('Error fetching categories by access level:', error);
      throw error;
    }
  }

  // Batch update category positions (for reordering)
  static async updateCategoryPositions(updates: Array<{categoryId: string; position: number}>): Promise<void> {
    try {
      const updatePromises = updates.map(update => 
        updateDoc(doc(db, this.COLLECTION, update.categoryId), {
          position: update.position,
          updatedAt: serverTimestamp()
        })
      );
      
      await Promise.all(updatePromises);
    } catch (error) {
      console.error('Error updating category positions:', error);
      throw error;
    }
  }

  // Toggle category active status
  static async toggleCategoryStatus(categoryId: string, isActive: boolean, adminId: string): Promise<void> {
    try {
      const docRef = doc(db, this.COLLECTION, categoryId);
      await updateDoc(docRef, {
        isActive,
        updatedBy: adminId,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error toggling category status:', error);
      throw error;
    }
  }
}
