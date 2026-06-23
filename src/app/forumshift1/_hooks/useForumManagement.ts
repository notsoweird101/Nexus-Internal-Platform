import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ForumManagementService } from '../_services/forumManagementService';
import { useUserMeta } from '../../hooks/usePermissions';
import { useCategoriesManagement } from './useCategoriesManagement';
import { useForumsManagement } from './useForumsManagement';
import type { AccessLevel, UserRole, Category, Forum } from '../_types/forums';

/**
 * Combined hook for high-level forum management operations
 * Combines both category and forum management with additional utilities
 */
export function useForumManagement() {
  const { userType, isAdmin, userId } = useUserMeta();
  const categoriesHook = useCategoriesManagement();
  const forumsHook = useForumsManagement();
  const [error, setError] = useState<string | null>(null);

  // GET OVERALL STATISTICS
  const useOverallStats = () => {
    return useQuery({
      queryKey: ['forum-overall-stats'],
      queryFn: () => ForumManagementService.getOverallStats(),
      enabled: isAdmin, // Only admins need overall stats
      staleTime: 5 * 60 * 1000, // 5 minutes
    });
  };

  // GET FILTERED CONTENT
  const useFilteredContent = (filters?: {
    accessLevel?: AccessLevel;
    isActive?: boolean;
    searchTerm?: string;
  }) => {
    return useQuery({
      queryKey: ['filtered-content', userType, filters],
      queryFn: () => {
        if (!userType) throw new Error('User type not available');
        return ForumManagementService.getFilteredCategoriesAndForums(userType as UserRole, filters);
      },
      enabled: !!userType,
      staleTime: 2 * 60 * 1000, // 2 minutes
    });
  };

  // GET USER'S ACCESSIBLE CONTENT
  const useAccessibleContent = () => {
    return useQuery({
      queryKey: ['user-accessible-content', userType],
      queryFn: () => {
        if (!userType) throw new Error('User type not available');
        return ForumManagementService.getUserAccessibleContent(userType as UserRole);
      },
      enabled: !!userType,
      staleTime: 5 * 60 * 1000, // 5 minutes
    });
  };

  // GET PUBLIC FORUMS
  const usePublicForums = () => {
    return useQuery({
      queryKey: ['public-forums'],
      queryFn: () => ForumManagementService.getPublicForums(),
      staleTime: 5 * 60 * 1000, // 5 minutes
    });
  };

  // GET FORUMS REQUIRING MODERATION
  const useForumsRequiringModeration = () => {
    return useQuery({
      queryKey: ['forums-requiring-moderation'],
      queryFn: () => ForumManagementService.getForumsRequiringModeration(),
      enabled: isAdmin, // Only admins and moderators need this
      staleTime: 2 * 60 * 1000, // 2 minutes
    });
  };

  // VALIDATE FORUM STRUCTURE
  const validateStructure = async () => {
    setError(null);
    try {
      const result = await ForumManagementService.validateForumStructure();
      return result;
    } catch (err: any) {
      setError(err.message);
      return { isValid: false, issues: [err.message] };
    }
  };

  // CHECK USER ACCESS TO CATEGORY
  const checkCategoryAccess = async (
    categoryId: string, 
    operation: 'read' | 'write' | 'delete' | 'update' | 'moderate'
  ) => {
    if (!userType) return false;
    try {
      return await ForumManagementService.checkUserCategoryAccess(
        categoryId, 
        userType as UserRole, 
        operation
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access check failed');
      return false;
    }
  };

  // CHECK USER ACCESS TO FORUM
  const checkForumAccess = async (
    categoryId: string,
    forumId: string,
    operation: 'read' | 'write' | 'delete' | 'update'
  ) => {
    if (!userType) return false;
    try {
      return await ForumManagementService.checkUserForumAccess(
        categoryId, 
        forumId, 
        userType as UserRole, 
        operation
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access check failed');
      return false;
    }
  };

  // BULK OPERATIONS
  const bulkDeleteCategories = async (categoryIds: string[]) => {
    if (!isAdmin || !userId) {
      setError('Only admins can perform bulk operations');
      return { successful: [], failed: [] };
    }

    setError(null);
    try {
      const result = await ForumManagementService.bulkDeleteCategories(categoryIds, userId);
      
      // Invalidate relevant queries after bulk operation
      categoriesHook.clearError();
      
      return result;
    } catch (err: any) {
      setError(err.message);
      return { 
        successful: [], 
        failed: categoryIds.map(id => ({ categoryId: id, error: err.message }))
      };
    }
  };

  const bulkDeleteForums = async (operations: Array<{categoryId: string; forumId: string}>) => {
    if (!isAdmin || !userId) {
      setError('Only admins can perform bulk operations');
      return { successful: [], failed: [] };
    }

    setError(null);
    try {
      const result = await ForumManagementService.bulkDeleteForums(operations, userId);
      
      // Invalidate relevant queries after bulk operation
      forumsHook.clearError();
      
      return result;
    } catch (err: any) {
      setError(err.message);
      return { 
        successful: [], 
        failed: operations.map(op => ({ ...op, error: err.message }))
      };
    }
  };

  // SEARCH FUNCTIONALITY
  const searchContent = async (searchTerm: string, filters?: {
    accessLevel?: AccessLevel;
    isActive?: boolean;
  }) => {
    if (!userType) return { categories: [], forums: [] };
    
    setError(null);
    try {
      const result = await ForumManagementService.getFilteredCategoriesAndForums(
        userType as UserRole, 
        { ...filters, searchTerm }
      );
      
      // Extract forums from categories for easier searching
      const forums: Array<Forum & { categoryId: string; categoryName: string }> = [];
      result.forEach(category => {
        Object.values(category.forums || {}).forEach(forum => {
          forums.push({
            ...forum as Forum,
            categoryId: category.categoryId,
            categoryName: category.categoryName
          });
        });
      });

      return {
        categories: result,
        forums
      };
    } catch (err: any) {
      setError(err.message);
      return { categories: [], forums: [] };
    }
  };

  // GET DASHBOARD DATA (for admin dashboard)
  const useDashboardData = () => {
    return useQuery({
      queryKey: ['dashboard-data'],
      queryFn: async () => {
        if (!isAdmin) throw new Error('Admin access required');
        
        const [stats, validation, moderationForums] = await Promise.all([
          ForumManagementService.getOverallStats(),
          ForumManagementService.validateForumStructure(),
          ForumManagementService.getForumsRequiringModeration()
        ]);

        return {
          stats,
          validation,
          moderationForums,
          needsAttention: !validation.isValid || moderationForums.length > 0
        };
      },
      enabled: isAdmin,
      staleTime: 5 * 60 * 1000, // 5 minutes
    });
  };

  // EXPORT/IMPORT FUNCTIONALITY
  const exportForumStructure = async () => {
    if (!isAdmin) {
      setError('Only admins can export forum structure');
      return null;
    }

    try {
      const categories = await ForumManagementService.getFilteredCategoriesAndForums(
        'ADMIN' as UserRole
      );
      
      const exportData = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        categories: categories.map(cat => ({
          ...cat,
          forums: Object.values(cat.forums || {})
        }))
      };

      return JSON.stringify(exportData, null, 2);
    } catch (err: any) {
      setError(err.message);
      return null;
    }
  };

  return {
    // CATEGORY OPERATIONS (delegated)
    categories: {
      create: categoriesHook.createCategory,
      update: categoriesHook.updateCategory,
      delete: categoriesHook.deleteCategory,
      toggleStatus: categoriesHook.toggleCategoryStatus,
      reorder: categoriesHook.reorderCategories,
      bulkDelete: categoriesHook.bulkDeleteCategories,
      useCategory: categoriesHook.useCategory,
      useCategoriesByAccessLevel: categoriesHook.useCategoriesByAccessLevel,
    },

    // FORUM OPERATIONS (delegated)
    forums: {
      create: forumsHook.createForum,
      update: forumsHook.updateForum,
      delete: forumsHook.deleteForum,
      toggleStatus: forumsHook.toggleForumStatus,
      updateModeration: forumsHook.updateModerationSettings,
      reorder: forumsHook.reorderForums,
      bulkDelete: forumsHook.bulkDeleteForums,
      useForum: forumsHook.useForum,
      useForumsByCategory: forumsHook.useForumsByCategory,
      useForumsByAccessLevel: forumsHook.useForumsByAccessLevel,
      useForumStats: forumsHook.useForumStats,
    },

    // COMBINED OPERATIONS
    validateStructure,
    checkCategoryAccess,
    checkForumAccess,
    bulkDeleteCategories,
    bulkDeleteForums,
    searchContent,
    exportForumStructure,

    // QUERIES
    useOverallStats,
    useFilteredContent,
    useAccessibleContent,
    usePublicForums,
    useForumsRequiringModeration,
    useDashboardData,

    // STATES
    isLoading: categoriesHook.isLoading || forumsHook.isLoading,
    error: error || categoriesHook.error || forumsHook.error,
    clearError: () => {
      setError(null);
      categoriesHook.clearError();
      forumsHook.clearError();
    },

    // USER INFO
    userPermissions: {
      isAdmin,
      userType,
      userId,
      canCreateCategories: isAdmin,
      canCreateForums: isAdmin,
      canBulkDelete: isAdmin,
      canExportData: isAdmin,
    }
  };
}
