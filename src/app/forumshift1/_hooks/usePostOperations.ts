import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PostService } from '../_services/postService';
import { useUserMeta } from '../../hooks/usePermissions';
import type { CreatePostData, UpdatePostData } from '../_types/posts';

export function usePostOperations() {
  const { userId, currentUser } = useUserMeta();
  const userName = currentUser?.name || sessionStorage.getItem('userName') || '';
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  // Create post mutation
  const createMutation = useMutation({
    mutationFn: async (data: CreatePostData) => {
      if (!userId || !userName) throw new Error('User not authenticated');
      return await PostService.createPost(data, userId, userName);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: ['forumPosts', variables.categoryId, variables.forumId] 
      });
    },
    onError: (err: any) => setError(err.message)
  });

  // Update post mutation
  const updateMutation = useMutation({
    mutationFn: async (data: UpdatePostData) => {
      if (!userId) throw new Error('User not authenticated');
      return await PostService.updatePost({ ...data, updatedBy: userId });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: ['forumPosts'] 
      });
      queryClient.invalidateQueries({ 
        queryKey: ['post', variables.postId] 
      });
    },
    onError: (err: any) => setError(err.message)
  });

  // Delete post mutation
  const deleteMutation = useMutation({
    mutationFn: async (postId: string) => {
      return await PostService.deletePost(postId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // Toggle like mutation
  const toggleLikeMutation = useMutation({
    mutationFn: async ({ postId, isLiked }: { postId: string; isLiked: boolean }) => {
      if (!userId) throw new Error('User not authenticated');
      return await PostService.toggleLike(postId, userId, isLiked);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
    },
    onError: (err: any) => setError(err.message)
  });

  // Increment views mutation
  const incrementViewsMutation = useMutation({
    mutationFn: async (postId: string) => {
      if (!userId) throw new Error('User not authenticated');
      return await PostService.incrementViews(postId, userId);
    },
    onError: (err: any) => console.warn('Error incrementing views:', err)
  });

  // Report post mutation
  const reportPostMutation = useMutation({
    mutationFn: async ({ postId, reasons, notes }: { 
      postId: string; 
      reasons: string[]; 
      notes?: string; 
    }) => {
      if (!userId) throw new Error('User not authenticated');
      return await PostService.reportPost(postId, userId, reasons, notes);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
    },
    onError: (err: any) => setError(err.message)
  });

  return {
    // Create post
    createPost: async (data: CreatePostData) => {
      setError(null);
      try {
        return await createMutation.mutateAsync(data);
      } catch (err) {
        return null;
      }
    },

    // Update post
    updatePost: async (data: UpdatePostData) => {
      setError(null);
      try {
        await updateMutation.mutateAsync(data);
        return true;
      } catch (err) {
        return false;
      }
    },

    // Delete post
    deletePost: async (postId: string) => {
      setError(null);
      try {
        await deleteMutation.mutateAsync(postId);
        return true;
      } catch (err) {
        return false;
      }
    },

    // Toggle like
    toggleLike: async (postId: string, isLiked: boolean) => {
      try {
        await toggleLikeMutation.mutateAsync({ postId, isLiked });
        return true;
      } catch (err) {
        return false;
      }
    },

    // Increment views
    incrementViews: async (postId: string) => {
      try {
        await incrementViewsMutation.mutateAsync(postId);
      } catch (err) {
        // Silently fail for view tracking
      }
    },

    // Report post
    reportPost: async (postId: string, reasons: string[], notes?: string) => {
      setError(null);
      try {
        await reportPostMutation.mutateAsync({ postId, reasons, notes });
        return true;
      } catch (err) {
        return false;
      }
    },

    // States
    isLoading: createMutation.isPending || updateMutation.isPending || 
               deleteMutation.isPending || toggleLikeMutation.isPending ||
               reportPostMutation.isPending,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    error,
    clearError: () => setError(null)
  };
}
