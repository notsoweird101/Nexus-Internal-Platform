import { useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { ForumsManagementService } from '../_services/forumsManagementService';
import { ForumManagementService } from '../_services/forumManagementService';
import { useForumPermissions, useUserMeta } from '../../hooks/usePermissions';
import type { CreateForumData, UpdateForumData, Forum, AccessLevel } from '../_types/forums';

export function useForumsManagement() {
  const { canCreate: canCreateForum, canUpdate: canUpdateForum, canDelete: canDeleteForum } = useForumPermissions();
  const { isAdmin, userId, userType } = useUserMeta();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  // CREATE FORUM
  const createMutation = useMutation({
    mutationFn: async (data: CreateForumData) => {
      if (!canCreateForum || !userId) throw new Error('Insufficient permissions to create forums');
      return await ForumsManagementService.createForum(data, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['forums'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // UPDATE FORUM - Fixed typing
  const updateMutation = useMutation({
    mutationFn: async ({ 
      categoryId, 
      forumId, 
      data 
    }: { 
      categoryId: string; 
      forumId: string; 
      data: Omit<UpdateForumData, 'updatedBy'>
    }) => {
      if (!isAdmin || !userId) throw new Error('Only admins can update forums');
      const updateData: UpdateForumData = { ...data, updatedBy: userId };
      return await ForumsManagementService.updateForum(categoryId, forumId, updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['forums'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // DELETE FORUM
  const deleteMutation = useMutation({
    mutationFn: async ({ categoryId, forumId }: { categoryId: string; forumId: string }) => {
      if (!isAdmin || !userId) throw new Error('Only admins can delete forums');
      return await ForumsManagementService.deleteForum(categoryId, forumId, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['forums'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // TOGGLE STATUS
  const toggleStatusMutation = useMutation({
    mutationFn: async ({ 
      categoryId, 
      forumId, 
      isActive 
    }: { 
      categoryId: string; 
      forumId: string; 
      isActive: boolean 
    }) => {
      if (!isAdmin || !userId) throw new Error('Only admins can toggle forum status');
      return await ForumsManagementService.toggleForumStatus(categoryId, forumId, isActive, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['forums'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // UPDATE MODERATION SETTINGS
  const updateModerationMutation = useMutation({
    mutationFn: async ({ 
      categoryId, 
      forumId, 
      requiresModeration 
    }: { 
      categoryId: string; 
      forumId: string; 
      requiresModeration: boolean 
    }) => {
      if (!isAdmin || !userId) throw new Error('Only admins can update moderation settings');
      return await ForumsManagementService.updateForumModerationSettings(categoryId, forumId, requiresModeration, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['forums'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // BULK DELETE FORUMS
  const bulkDeleteMutation = useMutation({
    mutationFn: async (operations: Array<{categoryId: string; forumId: string}>) => {
      if (!isAdmin || !userId) throw new Error('Only admins can bulk delete forums');
      return await ForumManagementService.bulkDeleteForums(operations, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['forums'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // REORDER FORUMS
  const reorderMutation = useMutation({
    mutationFn: async ({ 
      categoryId, 
      updates 
    }: { 
      categoryId: string; 
      updates: Array<{forumId: string; order: number}> 
    }) => {
      if (!isAdmin || !userId) throw new Error('Only admins can reorder forums');
      return await ForumsManagementService.updateForumOrders(categoryId, updates, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['forums'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // GET FORUMS BY CATEGORY
  const useForumsByCategory = (categoryId: string) => {
    return useQuery({
      queryKey: ['forums', categoryId],
      queryFn: () => ForumsManagementService.getForumsByCategory(categoryId),
      enabled: !!categoryId
    });
  };

  // GET SINGLE FORUM
  const useForum = (categoryId: string, forumId: string) => {
    return useQuery({
      queryKey: ['forum', categoryId, forumId],
      queryFn: () => ForumsManagementService.getForum(categoryId, forumId),
      enabled: !!categoryId && !!forumId
    });
  };

  // GET FORUMS BY ACCESS LEVEL
  const useForumsByAccessLevel = (accessLevel: AccessLevel) => {
    return useQuery({
      queryKey: ['forums-by-access-level', accessLevel],
      queryFn: () => ForumsManagementService.getForumsByAccessLevel(accessLevel),
      enabled: !!accessLevel
    });
  };

  // GET PUBLIC FORUMS
  const usePublicForums = () => {
    return useQuery({
      queryKey: ['public-forums'],
      queryFn: () => ForumManagementService.getPublicForums()
    });
  };

  // GET FORUMS REQUIRING MODERATION
  const useForumsRequiringModeration = () => {
    return useQuery({
      queryKey: ['forums-requiring-moderation'],
      queryFn: () => ForumManagementService.getForumsRequiringModeration(),
      enabled: isAdmin // Only admins need this
    });
  };

  // GET FORUM STATS
  const useForumStats = (categoryId: string, forumId: string) => {
    return useQuery({
      queryKey: ['forum-stats', categoryId, forumId],
      queryFn: () => ForumsManagementService.getForumStats(categoryId, forumId),
      enabled: !!categoryId && !!forumId
    });
  };

  return {
    // CREATE
    createForum: async (data: CreateForumData) => {
      setError(null);
      try {
        return await createMutation.mutateAsync(data);
      } catch (err) {
        return null;
      }
    },

    // UPDATE - Fixed typing
    updateForum: async (categoryId: string, forumId: string, data: Omit<UpdateForumData, 'updatedBy'>) => {
      setError(null);
      try {
        await updateMutation.mutateAsync({ categoryId, forumId, data });
        return true;
      } catch (err) {
        return false;
      }
    },

    // DELETE
    deleteForum: async (categoryId: string, forumId: string) => {
      setError(null);
      try {
        await deleteMutation.mutateAsync({ categoryId, forumId });
        return true;
      } catch (err) {
        return false;
      }
    },

    // TOGGLE STATUS
    toggleForumStatus: async (categoryId: string, forumId: string, isActive: boolean) => {
      setError(null);
      try {
        await toggleStatusMutation.mutateAsync({ categoryId, forumId, isActive });
        return true;
      } catch (err) {
        return false;
      }
    },

    // UPDATE MODERATION
    updateModerationSettings: async (categoryId: string, forumId: string, requiresModeration: boolean) => {
      setError(null);
      try {
        await updateModerationMutation.mutateAsync({ categoryId, forumId, requiresModeration });
        return true;
      } catch (err) {
        return false;
      }
    },

    // BULK DELETE
    bulkDeleteForums: async (operations: Array<{categoryId: string; forumId: string}>) => {
      setError(null);
      try {
        const result = await bulkDeleteMutation.mutateAsync(operations);
        return result;
      } catch (err) {
        return { successful: [], failed: [] };
      }
    },

    // REORDER
    reorderForums: async (categoryId: string, updates: Array<{forumId: string; order: number}>) => {
      setError(null);
      try {
        await reorderMutation.mutateAsync({ categoryId, updates });
        return true;
      } catch (err) {
        return false;
      }
    },

    // CHECK ACCESS
    checkForumAccess: async (categoryId: string, forumId: string, operation: 'read' | 'write' | 'delete' | 'update') => {
      if (!userType) return false;
      try {
        return await ForumManagementService.checkUserForumAccess(categoryId, forumId, userType as any, operation);
      } catch (err) {
        return false;
      }
    },

    // QUERIES
    useForumsByCategory,
    useForum,
    useForumsByAccessLevel,
    usePublicForums,
    useForumsRequiringModeration,
    useForumStats,

    // STATES
    isLoading: createMutation.isPending || updateMutation.isPending || deleteMutation.isPending || 
               toggleStatusMutation.isPending || updateModerationMutation.isPending || 
               bulkDeleteMutation.isPending || reorderMutation.isPending,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    isTogglingStatus: toggleStatusMutation.isPending,
    isUpdatingModeration: updateModerationMutation.isPending,
    isBulkDeleting: bulkDeleteMutation.isPending,
    isReordering: reorderMutation.isPending,
    error,
    clearError: () => setError(null)
  };
}
