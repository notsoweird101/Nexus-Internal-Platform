import {
  collection,
  getDocs,
  getDoc,
  doc,
  query,
  orderBy,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import { db } from '@/app/utils/init-firebase';
import { hasPermission } from '../_types/forums';
import type { Category, UserRole } from '../_types/forums';
import { PostService } from './postService';

const COLLECTION_NAME = 'forumshift';

export class CategoriesService {
  static async fetchAll(): Promise<Category[]> {
    try {
      const q = query(collection(db, COLLECTION_NAME), orderBy('position', 'asc'));
      const snapshot = await getDocs(q);
      const categories = snapshot.docs.map(doc => ({
        categoryId: doc.id,
        ...doc.data()
      })) as Category[];

      // Get post counts for all forums
      const forumRefs: Array<{ categoryId: string; forumId: string }> = [];
      categories.forEach(category => {
        if (category.forums) {
          Object.keys(category.forums).forEach(forumId => {
            forumRefs.push({ categoryId: category.categoryId, forumId });
          });
        }
      });

      const postCounts = await PostService.getPostCountsForForums(forumRefs);

      // Add post counts to each forum
      categories.forEach(category => {
        if (category.forums) {
          Object.keys(category.forums).forEach(forumId => {
            const countKey = `${category.categoryId}_${forumId}`;
            const count = postCounts[countKey] || 0;

            // Initialize stats if it doesn't exist
            if (!category.forums[forumId].stats) {
              category.forums[forumId].stats = {
                postsCount: 0,
                lastPostId: '',
                lastPostAuthorName: '',
                repliesCount: 0
              };
            }

            category.forums[forumId].stats.postsCount = count;
          });
        }
      });

      return categories;
    } catch (error) {
      console.error('Error fetching categories:', error);
      throw error;
    }
  }

  static async fetchByUserType(userType: string): Promise<Category[]> {
    const allCategories = await this.fetchAll();
    return this.filterCategoriesByUserType(allCategories, userType);
  }

  // Real-time subscription with proper error handling
  static subscribe(cb: (cats: Category[]) => void): Unsubscribe {
    const q = query(collection(db, COLLECTION_NAME), orderBy('position', 'asc'));

    return onSnapshot(
      q,
      async (snapshot) => {
        const categories = snapshot.docs.map(doc => ({
          categoryId: doc.id,
          ...doc.data()
        })) as Category[];

        // Get post counts for all forums
        const forumRefs: Array<{ categoryId: string; forumId: string }> = [];
        categories.forEach(category => {
          if (category.forums) {
            Object.keys(category.forums).forEach(forumId => {
              forumRefs.push({ categoryId: category.categoryId, forumId });
            });
          }
        });

        const postCounts = await PostService.getPostCountsForForums(forumRefs);

        // Add post counts to each forum
        categories.forEach(category => {
          if (category.forums) {
            Object.keys(category.forums).forEach(forumId => {
              const countKey = `${category.categoryId}_${forumId}`;
              const count = postCounts[countKey] || 0;

              // Initialize stats if it doesn't exist
              if (!category.forums[forumId].stats) {
                category.forums[forumId].stats = {
                  postsCount: 0,
                  lastPostId: '',
                  lastPostAuthorName: '',
                  repliesCount: 0
                };
              }

              category.forums[forumId].stats.postsCount = count;
            });
          }
        });

        cb(categories);
      },
      (error) => {
        console.error('Categories subscription error:', error);
        // You might want to handle this error in your UI
      }
    );
  }

  // Subscribe with user type filtering
  static subscribeByUserType(userType: string, cb: (cats: Category[]) => void): Unsubscribe {
    return this.subscribe((cats) => {
      const filtered = this.filterCategoriesByUserType(cats, userType);
      cb(filtered);
    });
  }

  // Helper to filter categories based on permissions
  static filterCategoriesByUserType(categories: Category[], userType: string): Category[] {
    const userRole = userType.toUpperCase() as UserRole;
    
    return categories.filter(category => {
      // For legacy categories without permissions, show to everyone
      if (!category.permissions || !category.permissions.read) {
        return true;
      }
      
      // Check if user has read permission for this category
      return hasPermission(userRole, category.permissions.read, 'read');
    }).map(category => {
      // Also filter forums within each category
      const filteredForums: Record<string, any> = {};
      
      Object.entries(category.forums || {}).forEach(([forumId, forum]) => {
        // For legacy forums without permissions, show to everyone
        if (!forum.permissions || !forum.permissions.read) {
          filteredForums[forumId] = forum;
          return;
        }
        
        if (hasPermission(userRole, forum.permissions.read, 'read')) {
          filteredForums[forumId] = forum;
        }
      });

      return {
        ...category,
        forums: filteredForums
      };
    });
  }
}
