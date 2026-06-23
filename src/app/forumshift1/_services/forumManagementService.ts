import { CategoriesManagementService } from './categoriesManagementService';
import { ForumsManagementService } from './forumsManagementService';
import { hasPermission } from '../_types/forums';
import type { Category, Forum, UserRole, AccessLevel } from '../_types/forums';

/**
 * General Forum Management Service
 * Combines category and forum operations for higher-level management tasks
 */
export class ForumManagementService {
  
  // ==================== PERMISSION CHECKING ====================
  
  static async checkUserCategoryAccess(
    categoryId: string, 
    userRole: UserRole, 
    operation: 'read' | 'write' | 'delete' | 'update' | 'moderate'
  ): Promise<boolean> {
    try {
      const category = await CategoriesManagementService.getCategory(categoryId);
      if (!category) return false;
      
      // FIX: Proper type checking for permissions
      const permissions = category.permissions[operation as keyof typeof category.permissions];
      return hasPermission(userRole, permissions, operation);
    } catch (error) {
      console.error('Error checking category access:', error);
      return false;
    }
  }

  static async checkUserForumAccess(
    categoryId: string,
    forumId: string,
    userRole: UserRole,
    operation: 'read' | 'write' | 'delete' | 'update'
  ): Promise<boolean> {
    try {
      const forum = await ForumsManagementService.getForum(categoryId, forumId);
      if (!forum) return false;
      
      // FIX: Proper type checking for permissions
      const permissions = forum.permissions[operation as keyof typeof forum.permissions];
      return hasPermission(userRole, permissions, operation);
    } catch (error) {
      console.error('Error checking forum access:', error);
      return false;
    }
  }

  // ==================== BULK OPERATIONS ====================
  
  static async bulkDeleteCategories(categoryIds: string[], adminId: string): Promise<{
    successful: string[];
    failed: Array<{categoryId: string; error: string}>;
  }> {
    const successful: string[] = [];
    const failed: Array<{categoryId: string; error: string}> = [];

    for (const categoryId of categoryIds) {
      try {
        await CategoriesManagementService.deleteCategory(categoryId);
        successful.push(categoryId);
      } catch (error: any) {
        failed.push({
          categoryId,
          error: error.message || 'Unknown error'
        });
      }
    }

    return { successful, failed };
  }

  static async bulkDeleteForums(
    operations: Array<{categoryId: string; forumId: string}>,
    adminId: string
  ): Promise<{
    successful: Array<{categoryId: string; forumId: string}>;
    failed: Array<{categoryId: string; forumId: string; error: string}>;
  }> {
    const successful: Array<{categoryId: string; forumId: string}> = [];
    const failed: Array<{categoryId: string; forumId: string; error: string}> = [];

    for (const op of operations) {
      try {
        await ForumsManagementService.deleteForum(op.categoryId, op.forumId, adminId);
        successful.push(op);
      } catch (error: any) {
        failed.push({
          ...op,
          error: error.message || 'Unknown error'
        });
      }
    }

    return { successful, failed };
  }

  // ==================== FILTERING & SEARCH ====================
  
  static async getFilteredCategoriesAndForums(
    userRole: UserRole,
    filters?: {
      accessLevel?: AccessLevel;
      isActive?: boolean;
      searchTerm?: string;
    }
  ): Promise<Category[]> {
    try {
      let categories = await CategoriesManagementService.getAllCategories();

      // Filter by user permissions
      categories = categories.filter(cat => 
        hasPermission(userRole, cat.permissions.read, 'read')
      );

      // Apply additional filters
      if (filters) {
        if (filters.accessLevel) {
          categories = categories.filter(cat => cat.accessLevel === filters.accessLevel);
        }

        if (filters.isActive !== undefined) {
          categories = categories.filter(cat => cat.isActive === filters.isActive);
        }

        if (filters.searchTerm) {
          const term = filters.searchTerm.toLowerCase();
          categories = categories.filter(cat => 
            cat.categoryName.toLowerCase().includes(term) ||
            cat.displayName.toLowerCase().includes(term) ||
            cat.description.toLowerCase().includes(term)
          );
        }
      }

      // Filter forums within each category
      categories = categories.map(category => ({
        ...category,
        forums: Object.fromEntries(
          Object.entries(category.forums || {}).filter(([_, forum]) => {
            const forumTyped = forum as Forum;
            let include = hasPermission(userRole, forumTyped.permissions.read, 'read');

            if (filters?.accessLevel) {
              include = include && forumTyped.accessLevel === filters.accessLevel;
            }

            if (filters?.isActive !== undefined) {
              include = include && forumTyped.isActive === filters.isActive;
            }

            if (filters?.searchTerm) {
              const term = filters.searchTerm.toLowerCase();
              include = include && (
                forumTyped.title.toLowerCase().includes(term) ||
                forumTyped.description.toLowerCase().includes(term)
              );
            }

            return include;
          })
        )
      }));

      return categories.sort((a, b) => a.position - b.position);
    } catch (error) {
      console.error('Error filtering categories and forums:', error);
      throw error;
    }
  }

  // ==================== STATISTICS ====================
  
  static async getOverallStats(): Promise<{
    totalCategories: number;
    totalForums: number;
    totalPosts: number;
    totalReplies: number;
    categoriesByAccessLevel: Record<AccessLevel, number>;
    forumsByAccessLevel: Record<AccessLevel, number>;
  }> {
    try {
      const categories = await CategoriesManagementService.getAllCategories();
      
      let totalForums = 0;
      let totalPosts = 0;
      let totalReplies = 0;
      
      const categoriesByAccessLevel: Record<AccessLevel, number> = {
        'public': 0,
        'tl-only': 0,
        'admin-only': 0
      };
      
      const forumsByAccessLevel: Record<AccessLevel, number> = {
        'public': 0,
        'tl-only': 0,
        'admin-only': 0
      };

      categories.forEach(category => {
        // FIX: Type assertion for access level
        const categoryAccessLevel = category.accessLevel as AccessLevel;
        if (categoryAccessLevel in categoriesByAccessLevel) {
          categoriesByAccessLevel[categoryAccessLevel]++;
        }
        
        totalPosts += category.stats.totalPosts;
        totalReplies += category.stats.totalReplies;

        Object.values(category.forums || {}).forEach((forum) => {
          const forumTyped = forum as Forum;
          totalForums++;
          
          // FIX: Type assertion for forum access level
          const forumAccessLevel = forumTyped.accessLevel as AccessLevel;
          if (forumAccessLevel in forumsByAccessLevel) {
            forumsByAccessLevel[forumAccessLevel]++;
          }
        });
      });

      return {
        totalCategories: categories.length,
        totalForums,
        totalPosts,
        totalReplies,
        categoriesByAccessLevel,
        forumsByAccessLevel
      };
    } catch (error) {
      console.error('Error fetching overall stats:', error);
      throw error;
    }
  }

  // ==================== UTILITIES ====================
  
  static async validateForumStructure(): Promise<{
    isValid: boolean;
    issues: string[];
  }> {
    try {
      const categories = await CategoriesManagementService.getAllCategories();
      const issues: string[] = [];

      categories.forEach(category => {
        // Check for duplicate forum IDs
        const forumIds = Object.keys(category.forums || {});
        const uniqueForumIds = new Set(forumIds);
        if (forumIds.length !== uniqueForumIds.size) {
          issues.push(`Category ${category.categoryName} has duplicate forum IDs`);
        }

        // Check for forums with invalid access levels
        Object.values(category.forums || {}).forEach((forum) => {
          const forumTyped = forum as Forum;
          const validAccessLevels: AccessLevel[] = ['public', 'tl-only', 'admin-only'];
          if (!validAccessLevels.includes(forumTyped.accessLevel)) {
            issues.push(`Forum ${forumTyped.title} has invalid access level: ${forumTyped.accessLevel}`);
          }
        });

        // FIX: Check for missing required permissions with proper typing
        const requiredPermissions: Array<keyof typeof category.permissions> = [
          'read', 'write', 'delete', 'update'
        ];
        
        // For categories, also check moderate if it exists
        if ('moderate' in category.permissions) {
          requiredPermissions.push('moderate');
        }
        
        requiredPermissions.forEach(perm => {
          const permissionArray = category.permissions[perm];
          if (!Array.isArray(permissionArray)) {
            issues.push(`Category ${category.categoryName} missing ${perm} permissions`);
          }
        });
      });

      return {
        isValid: issues.length === 0,
        issues
      };
    } catch (error) {
      console.error('Error validating forum structure:', error);
      return {
        isValid: false,
        issues: ['Error during validation: ' + (error as Error).message]
      };
    }
  }

  // ==================== HELPER METHODS ====================
  
  // Get all public forums across categories
  static async getPublicForums(): Promise<Array<Forum & { categoryId: string; categoryName: string }>> {
    try {
      const categories = await CategoriesManagementService.getAllCategories();
      const publicForums: Array<Forum & { categoryId: string; categoryName: string }> = [];

      categories.forEach(category => {
        Object.values(category.forums || {}).forEach((forum) => {
          const forumTyped = forum as Forum;
          if (forumTyped.accessLevel === 'public') {
            publicForums.push({
              ...forumTyped,
              categoryId: category.categoryId,
              categoryName: category.categoryName
            });
          }
        });
      });

      return publicForums.sort((a, b) => a.order - b.order);
    } catch (error) {
      console.error('Error fetching public forums:', error);
      throw error;
    }
  }

  // Get forums that require moderation
  static async getForumsRequiringModeration(): Promise<Array<Forum & { categoryId: string; categoryName: string }>> {
    try {
      const publicForums = await this.getPublicForums();
      return publicForums.filter(forum => forum.requiresModeration);
    } catch (error) {
      console.error('Error fetching forums requiring moderation:', error);
      throw error;
    }
  }

  // Get user's accessible categories and forums
  static async getUserAccessibleContent(userRole: UserRole): Promise<{
    categories: Category[];
    totalAccessibleForums: number;
  }> {
    try {
      const allCategories = await CategoriesManagementService.getAllCategories();
      
      const accessibleCategories = allCategories.filter(category => 
        hasPermission(userRole, category.permissions.read, 'read')
      ).map(category => {
        // Filter forums within accessible categories
        const accessibleForums = Object.fromEntries(
          Object.entries(category.forums || {}).filter(([_, forum]) => {
            const forumTyped = forum as Forum;
            return hasPermission(userRole, forumTyped.permissions.read, 'read');
          })
        );

        return {
          ...category,
          forums: accessibleForums
        };
      });

      const totalAccessibleForums = accessibleCategories.reduce((total, category) => 
        total + Object.keys(category.forums).length, 0
      );

      return {
        categories: accessibleCategories,
        totalAccessibleForums
      };
    } catch (error) {
      console.error('Error getting user accessible content:', error);
      throw error;
    }
  }
}
