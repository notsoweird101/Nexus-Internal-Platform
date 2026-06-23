import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ModerationService } from '../_services/moderationService';
import { useForumPermissions, useUserMeta } from '../../hooks/usePermissions';
import { useModerationStore } from '../_stores/moderationStore';

export function useModerationOperations() {
  const { canModerate } = useForumPermissions();
  const { userId, isAdmin } = useUserMeta();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  
  const {
    addApprovingPost,
    addRejectingPost,
    removeApprovingPost,
    removeRejectingPost,
    moderationNotes
  } = useModerationStore();

  // Single approve mutation
  const approveMutation = useMutation({
    mutationFn: async ({ postId, notes }: { postId: string; notes?: string }) => {
      if (!userId) throw new Error('User not authenticated');
      if (!canModerate) throw new Error('Insufficient permissions');
      return await ModerationService.approvePost(postId, userId, notes);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // Single reject mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ postId, notes }: { postId: string; notes?: string }) => {
      if (!userId) throw new Error('User not authenticated');
      if (!canModerate) throw new Error('Insufficient permissions');
      return await ModerationService.rejectPost(postId, userId, notes);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // Bulk approve mutation
  const bulkApproveMutation = useMutation({
    mutationFn: async ({ postIds, notes }: { postIds: string[]; notes?: string }) => {
      if (!userId) throw new Error('User not authenticated');
      if (!canModerate) throw new Error('Insufficient permissions');
      return await ModerationService.bulkApprovePost(postIds, userId, notes);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // Bulk reject mutation
  const bulkRejectMutation = useMutation({
    mutationFn: async ({ postIds, notes }: { postIds: string[]; notes?: string }) => {
      if (!userId) throw new Error('User not authenticated');
      if (!canModerate) throw new Error('Insufficient permissions');
      return await ModerationService.bulkRejectPosts(postIds, userId, notes);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
    },
    onError: (err: any) => setError(err.message)
  });

  return {
    // Single approve
    approvePost: async (postId: string, notes?: string) => {
      setError(null);
      addApprovingPost(postId);
      try {
        await approveMutation.mutateAsync({ postId, notes });
        removeApprovingPost(postId);
        return true;
      } catch (err) {
        removeApprovingPost(postId);
        return false;
      }
    },

    // Single reject
    rejectPost: async (postId: string, notes?: string) => {
      setError(null);
      addRejectingPost(postId);
      try {
        await rejectMutation.mutateAsync({ postId, notes });
        removeRejectingPost(postId);
        return true;
      } catch (err) {
        removeRejectingPost(postId);
        return false;
      }
    },

    // Bulk approve
    bulkApprove: async (postIds: string[], notes?: string) => {
      setError(null);
      postIds.forEach(addApprovingPost);
      try {
        const result = await bulkApproveMutation.mutateAsync({ postIds, notes });
        postIds.forEach(removeApprovingPost);
        return result;
      } catch (err) {
        postIds.forEach(removeApprovingPost);
        return { successful: [], failed: postIds.map(id => ({ postId: id, error: 'Operation failed' })) };
      }
    },

    // Bulk reject
    bulkReject: async (postIds: string[], notes?: string) => {
      setError(null);
      postIds.forEach(addRejectingPost);
      try {
        const result = await bulkRejectMutation.mutateAsync({ postIds, notes });
        postIds.forEach(removeRejectingPost);
        return result;
      } catch (err) {
        postIds.forEach(removeRejectingPost);
        return { successful: [], failed: postIds.map(id => ({ postId: id, error: 'Operation failed' })) };
      }
    },

    // States
    isLoading: approveMutation.isPending || rejectMutation.isPending ||
               bulkApproveMutation.isPending || bulkRejectMutation.isPending,
    isApproving: approveMutation.isPending,
    isRejecting: rejectMutation.isPending,
    isBulkApproving: bulkApproveMutation.isPending,
    isBulkRejecting: bulkRejectMutation.isPending,
    error,
    clearError: () => setError(null)
  };
}
