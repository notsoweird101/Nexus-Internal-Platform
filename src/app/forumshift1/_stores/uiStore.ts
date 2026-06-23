import { create } from 'zustand';

interface UIState {
  isPostModalOpen: boolean;
  isForumModalOpen: boolean;
  isCategoryModalOpen: boolean;
  setPostModalOpen: (open: boolean) => void;
  setForumModalOpen: (open: boolean) => void;
  setCategoryModalOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  isPostModalOpen: false,
  isForumModalOpen: false,
  isCategoryModalOpen: false,
  setPostModalOpen: (open) => set({ isPostModalOpen: open }),
  setForumModalOpen: (open) => set({ isForumModalOpen: open }),
  setCategoryModalOpen: (open) => set({ isCategoryModalOpen: open }),
}));
