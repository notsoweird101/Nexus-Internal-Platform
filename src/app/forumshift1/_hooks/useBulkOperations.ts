import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CategoriesManagementService } from '../_services/categoriesManagementService';
import { ForumsManagementService } from '../_services/forumsManagementService';
import { useForumPermissions, useUserMeta } from '../../hooks/usePermissions';

export function useBulkOperations() {
  const { canDeleteCategories, canDelete: canDeleteForum } = useForumPermissions();
  const { isAdmin, userId } = useUserMeta();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // BULK DELETE CATEGORIES
  const bulkDeleteCategories = async (categoryIds: string[]) => {
    if (!canDeleteCategories) {
      setError('Insufficient permissions to delete categories');
      return false;
    }

    setIsLoading(true);
    setError(null);
    
    try {
      await Promise.all(
        categoryIds.map(id => CategoriesManagementService.deleteCategory(id))
      );
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      return true;
    } catch (err: any) {
      setError(err.message || 'Bulk delete failed');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  // BULK DELETE FORUMS
  const bulkDeleteForums = async (operations: Array<{categoryId: string; forumId: string}>) => {
    if (!isAdmin || !userId) {
      setError('Only admins can perform bulk operations');
      return false;
    }

    setIsLoading(true);
    setError(null);
    
    try {
      await Promise.all(
        operations.map(op => 
          ForumsManagementService.deleteForum(op.categoryId, op.forumId, userId)
        )
      );
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      return true;
    } catch (err: any) {
      setError(err.message || 'Bulk delete failed');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  // REORDER CATEGORIES
  const reorderCategories = async (reorderedCategories: Array<{id: string; position: number}>) => {
    if (!isAdmin) {
      setError('Only admins can reorder categories');
      return false;
    }

    setIsLoading(true);
    setError(null);
    
    try {
      await Promise.all(
        reorderedCategories.map(cat => 
          CategoriesManagementService.updateCategory(cat.id, { 
            position: cat.position, 
            updatedBy: userId! 
          })
        )
      );
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      return true;
    } catch (err: any) {
      setError(err.message || 'Reorder failed');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    bulkDeleteCategories,
    bulkDeleteForums,
    reorderCategories,
    isLoading,
    error,
    clearError: () => setError(null)
  };
}
