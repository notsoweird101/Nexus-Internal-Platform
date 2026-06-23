import { create } from 'zustand';
import type { PostFilter, PostSort } from '../_types/posts';

interface ForumUIState {
  // Post modal
  isPostModalOpen: boolean;
  setPostModalOpen: (open: boolean) => void;
  
  // Search
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  
  // Filters
  currentFilter: PostFilter;
  setCurrentFilter: (filter: PostFilter) => void;
  
  // Sorting
  currentSort: PostSort;
  setCurrentSort: (sort: PostSort) => void;
  
  // View mode
  viewMode: 'list' | 'grid';
  setViewMode: (mode: 'list' | 'grid') => void;
  
  // Selected posts (for bulk operations)
  selectedPosts: string[];
  setSelectedPosts: (posts: string[]) => void;
  togglePostSelection: (postId: string) => void;
  selectAllPosts: (postIds: string[]) => void;
  clearSelection: () => void;
  
  // UI states
  showModerationActions: boolean;
  setShowModerationActions: (show: boolean) => void;
}

export const useForumUIStore = create<ForumUIState>((set, get) => ({
  // Post modal
  isPostModalOpen: false,
  setPostModalOpen: (open) => set({ isPostModalOpen: open }),
  
  // Search
  searchQuery: '',
  setSearchQuery: (query) => set({ searchQuery: query }),
  
  // Filters
  currentFilter: 'published',
  setCurrentFilter: (filter) => set({ 
    currentFilter: filter,
    selectedPosts: [], // Clear selection when changing filters
  }),
  
  // Sorting
  currentSort: 'newest',
  setCurrentSort: (sort) => set({ currentSort: sort }),
  
  // View mode
  viewMode: 'list',
  setViewMode: (mode) => set({ viewMode: mode }),
  
  // Selected posts
  selectedPosts: [],
  setSelectedPosts: (posts) => set({ selectedPosts: posts }),
  togglePostSelection: (postId) => {
    const { selectedPosts } = get();
    if (selectedPosts.includes(postId)) {
      set({ selectedPosts: selectedPosts.filter(id => id !== postId) });
    } else {
      set({ selectedPosts: [...selectedPosts, postId] });
    }
  },
  selectAllPosts: (postIds) => set({ selectedPosts: postIds }),
  clearSelection: () => set({ selectedPosts: [] }),
  
  // UI states
  showModerationActions: false,
  setShowModerationActions: (show) => set({ showModerationActions: show }),
}));
