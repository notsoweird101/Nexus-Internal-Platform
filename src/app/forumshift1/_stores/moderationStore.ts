import { create } from 'zustand';

interface ModerationState {
  // Bulk moderation
  isBulkModerationMode: boolean;
  setIsBulkModerationMode: (mode: boolean) => void;
  
  // Moderation actions in progress
  approvingPosts: string[];
  rejectingPosts: string[];
  setApprovingPosts: (posts: string[]) => void;
  setRejectingPosts: (posts: string[]) => void;
  addApprovingPost: (postId: string) => void;
  addRejectingPost: (postId: string) => void;
  removeApprovingPost: (postId: string) => void;
  removeRejectingPost: (postId: string) => void;
  
  // Moderation notes
  moderationNotes: Record<string, string>;
  setModerationNote: (postId: string, note: string) => void;
  clearModerationNote: (postId: string) => void;
  
  // Statistics
  moderationStats: {
    pending: number;
    approved: number;
    rejected: number;
  };
  setModerationStats: (stats: { pending: number; approved: number; rejected: number }) => void;
}

export const useModerationStore = create<ModerationState>((set, get) => ({
  // Bulk moderation
  isBulkModerationMode: false,
  setIsBulkModerationMode: (mode) => set({ isBulkModerationMode: mode }),
  
  // Moderation actions in progress
  approvingPosts: [],
  rejectingPosts: [],
  setApprovingPosts: (posts) => set({ approvingPosts: posts }),
  setRejectingPosts: (posts) => set({ rejectingPosts: posts }),
  addApprovingPost: (postId) => {
    const { approvingPosts } = get();
    if (!approvingPosts.includes(postId)) {
      set({ approvingPosts: [...approvingPosts, postId] });
    }
  },
  addRejectingPost: (postId) => {
    const { rejectingPosts } = get();
    if (!rejectingPosts.includes(postId)) {
      set({ rejectingPosts: [...rejectingPosts, postId] });
    }
  },
  removeApprovingPost: (postId) => {
    const { approvingPosts } = get();
    set({ approvingPosts: approvingPosts.filter(id => id !== postId) });
  },
  removeRejectingPost: (postId) => {
    const { rejectingPosts } = get();
    set({ rejectingPosts: rejectingPosts.filter(id => id !== postId) });
  },
  
  // Moderation notes
  moderationNotes: {},
  setModerationNote: (postId, note) => {
    const { moderationNotes } = get();
    set({ moderationNotes: { ...moderationNotes, [postId]: note } });
  },
  clearModerationNote: (postId) => {
    const { moderationNotes } = get();
    const updated = { ...moderationNotes };
    delete updated[postId];
    set({ moderationNotes: updated });
  },
  
  // Statistics
  moderationStats: { pending: 0, approved: 0, rejected: 0 },
  setModerationStats: (stats) => set({ moderationStats: stats }),
}));
