import { useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { CategoriesManagementService } from '../_services/categoriesManagementService';
import { ForumManagementService } from '../_services/forumManagementService';
import { useForumPermissions, useUserMeta } from '../../hooks/usePermissions';
import type { CreateCategoryData, UpdateCategoryData, Category, AccessLevel } from '../_types/forums';

export function useCategoriesManagement() {
  const { canCreateCategories, canUpdateCategories, canDeleteCategories } = useForumPermissions();
  const { isAdmin, userId, userType } = useUserMeta();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  // CREATE CATEGORY
  const createMutation = useMutation({
    mutationFn: async (data: CreateCategoryData) => {
      if (!canCreateCategories || !userId) throw new Error('Insufficient permissions to create categories');
      return await CategoriesManagementService.createCategory(data, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // UPDATE CATEGORY - Fixed typing
  const updateMutation = useMutation({
    mutationFn: async ({ categoryId, data }: { 
      categoryId: string; 
      data: Omit<UpdateCategoryData, 'updatedBy'> 
    }) => {
      if (!isAdmin || !userId) throw new Error('Only admins can update categories');
      const updateData: UpdateCategoryData = { ...data, updatedBy: userId };
      return await CategoriesManagementService.updateCategory(categoryId, updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // DELETE CATEGORY
  const deleteMutation = useMutation({
    mutationFn: async (categoryId: string) => {
      if (!isAdmin) throw new Error('Only admins can delete categories');
      return await CategoriesManagementService.deleteCategory(categoryId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // TOGGLE STATUS
  const toggleStatusMutation = useMutation({
    mutationFn: async ({ categoryId, isActive }: { categoryId: string; isActive: boolean }) => {
      if (!isAdmin || !userId) throw new Error('Only admins can toggle category status');
      return await CategoriesManagementService.toggleCategoryStatus(categoryId, isActive, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // BULK DELETE
  const bulkDeleteMutation = useMutation({
    mutationFn: async (categoryIds: string[]) => {
      if (!isAdmin || !userId) throw new Error('Only admins can bulk delete categories');
      return await ForumManagementService.bulkDeleteCategories(categoryIds, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // REORDER CATEGORIES
  const reorderMutation = useMutation({
    mutationFn: async (updates: Array<{categoryId: string; position: number}>) => {
      if (!isAdmin) throw new Error('Only admins can reorder categories');
      return await CategoriesManagementService.updateCategoryPositions(updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // GET SINGLE CATEGORY
  const useCategory = (categoryId: string) => {
    return useQuery({
      queryKey: ['category', categoryId],
      queryFn: () => CategoriesManagementService.getCategory(categoryId),
      enabled: !!categoryId
    });
  };

  // GET USER'S ACCESSIBLE CONTENT
  const useUserAccessibleContent = () => {
    return useQuery({
      queryKey: ['user-accessible-content', userType],
      queryFn: () => ForumManagementService.getUserAccessibleContent(userType as any),
      enabled: !!userType
    });
  };

  // GET CATEGORIES BY ACCESS LEVEL
  const useCategoriesByAccessLevel = (accessLevel: AccessLevel) => {
    return useQuery({
      queryKey: ['categories-by-access-level', accessLevel],
      queryFn: () => CategoriesManagementService.getCategoriesByAccessLevel(accessLevel),
      enabled: !!accessLevel
    });
  };

  return {
    // CREATE
    createCategory: async (data: CreateCategoryData) => {
      setError(null);
      try {
        return await createMutation.mutateAsync(data);
      } catch (err) {
        return null;
      }
    },
    
    // UPDATE - Fixed typing
    updateCategory: async (categoryId: string, data: Omit<UpdateCategoryData, 'updatedBy'>) => {
      setError(null);
      try {
        await updateMutation.mutateAsync({ categoryId, data });
        return true;
      } catch (err) {
        return false;
      }
    },

    // DELETE
    deleteCategory: async (categoryId: string) => {
      setError(null);
      try {
        await deleteMutation.mutateAsync(categoryId);
        return true;
      } catch (err) {
        return false;
      }
    },

    // TOGGLE STATUS
    toggleCategoryStatus: async (categoryId: string, isActive: boolean) => {
      setError(null);
      try {
        await toggleStatusMutation.mutateAsync({ categoryId, isActive });
        return true;
      } catch (err) {
        return false;
      }
    },

    // BULK DELETE
    bulkDeleteCategories: async (categoryIds: string[]) => {
      setError(null);
      try {
        const result = await bulkDeleteMutation.mutateAsync(categoryIds);
        return result;
      } catch (err) {
        return { successful: [], failed: [] };
      }
    },

    // REORDER
    reorderCategories: async (updates: Array<{categoryId: string; position: number}>) => {
      setError(null);
      try {
        await reorderMutation.mutateAsync(updates);
        return true;
      } catch (err) {
        return false;
      }
    },

    // QUERIES
    useCategory,
    useUserAccessibleContent,
    useCategoriesByAccessLevel,

    // STATES
    isLoading: createMutation.isPending || updateMutation.isPending || deleteMutation.isPending || 
               toggleStatusMutation.isPending || bulkDeleteMutation.isPending || reorderMutation.isPending,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    isTogglingStatus: toggleStatusMutation.isPending,
    isBulkDeleting: bulkDeleteMutation.isPending,
    isReordering: reorderMutation.isPending,
    error,
    clearError: () => setError(null)
  };
}
