// /boards/_stores/boards-store.ts
/**
 * PURPOSE: Zustand store for global boards state management with cache-first auto-initialization
 * STRATEGY: Individual stable selectors + centralized subscription management + IndexedDB cache integration
 * PHILOSOPHY: Single source of truth, cache-first loading, minimal Firebase reads
 */

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { enhancedBoardService } from '../_services/boardService';
import { getCache, setCache, invalidateCache } from '../../utils/cacheManager';
import { Board } from '../_types/board.types';
import { 
  BoardsStoreState, 
  BoardsStore
} from '../_types/infrastructure.types';

// ────────────────────────────────────────────────────────────
// GLOBAL SUBSCRIPTION MANAGEMENT (enhanced with cache integration)
// ────────────────────────────────────────────────────────────
let boardsSubscription: (() => void) | null = null;
let currentBoardsUserId: string | null = null;
let lastInitCall: { userId: string; timestamp: number } | null = null;

// ────────────────────────────────────────────────────────────
// ENHANCED INITIAL STATE (with cache tracking)
// ────────────────────────────────────────────────────────────
const initialState: BoardsStoreState = {
  boards: [],
  loading: true,
  error: null,
  selectedBoardId: null,
  isCreateModalOpen: false,
  lastFetch: null,
  subscriptionActive: false,
  analyticsBoards: [],
  hasAnalyticsAccess: false
};

// ────────────────────────────────────────────────────────────
// ENHANCED STORE INTERFACE (with cache-first auto-initialization)
// ────────────────────────────────────────────────────────────
interface EnhancedBoardsStore extends BoardsStore {
  // ✅ CACHE-INTEGRATED AUTO-INITIALIZATION
  currentUserId: string | null;
  lastUpdated: Date | null;
  ensureBoardsInitialized: (userId: string) => Promise<void>;
  startBoardsSubscription: (userId: string) => void;
  stopBoardsSubscription: () => void;
  refreshBoardsData: (userId: string) => Promise<void>;
  
  // ✅ CACHE MANAGEMENT
  clearBoardsCache: () => Promise<void>;
  invalidateBoardsCache: (userId: string) => Promise<void>;
  forceRefreshBoards: (userId: string) => Promise<void>;
  
  // ✅ DEBUG HELPERS
  debugBoardsState: () => any;
  resetStuckLoadingState: () => void;
}

// ────────────────────────────────────────────────────────────
// ZUSTAND STORE WITH CACHE-FIRST AUTO-INITIALIZATION
// ────────────────────────────────────────────────────────────
export const useBoardsStore = create<EnhancedBoardsStore>()(
  devtools(
    persist(
      immer((set, get) => ({
        // ── INITIAL STATE ────────────────────────────────────
        ...initialState,
        currentUserId: null,
        lastUpdated: null,

        // ✅ CACHE-INTEGRATED SMART AUTO-INITIALIZATION
        ensureBoardsInitialized: async (userId: string) => {
          // Cooldown prevention (same pattern as single board store)
          const now = Date.now();
          if (lastInitCall && 
              lastInitCall.userId === userId && 
              (now - lastInitCall.timestamp) < 100) {
            console.log('⏳ INIT: Skipping rapid repeated call for user:', userId.slice(-4));
            return;
          }
          
          lastInitCall = { userId, timestamp: now };
          
          console.log('🔍 INIT: Starting cache-integrated boards initialization', { 
            userId: userId.slice(-4)
          });
          
          const { 
            boards, 
            subscriptionActive, 
            currentUserId, 
            loading 
          } = get();
          
          // Enhanced deduplication check
          if (boards.length > 0 && 
              currentUserId === userId && 
              subscriptionActive &&
              !loading) {
            console.log('♻️ INIT: Boards already initialized for:', userId.slice(-4));
            return;
          }
          
          // Reset stuck loading state
          if (loading) {
            const now = Date.now();
            const lastUpdate = get().lastUpdated?.getTime() || 0;
            const timeSinceLastUpdate = now - lastUpdate;
            
            if (timeSinceLastUpdate > 5000) {
              console.log('🚨 INIT: Resetting stuck loading state (stuck for', timeSinceLastUpdate, 'ms)');
              set(state => {
                state.loading = false;
                state.error = null;
              });
            } else {
              console.log('⏳ INIT: Boards initialization already in progress');
              return;
            }
          }

          try {
            set(state => {
              state.loading = true;
              state.error = null;
              state.currentUserId = userId;
              state.lastUpdated = new Date();
            });

            // ✅ CACHE-FIRST STRATEGY: Load from cache immediately
            const cacheKey = `boards:${userId}`;
            const cachedBoards = await getCache(cacheKey);

            if (cachedBoards && Array.isArray(cachedBoards)) {
              console.log('🎯 CACHE: Loading boards from IndexedDB');
              
              const analyticsBoards = cachedBoards.filter(b => b.evalConfigs?.length);
              
              set(state => {
                state.boards = cachedBoards;
                state.analyticsBoards = analyticsBoards;
                state.hasAnalyticsAccess = analyticsBoards.length > 0;
                state.loading = false;
                state.lastUpdated = new Date();
              });

              // Start real-time subscriptions immediately
              get().startBoardsSubscription(userId);

              // ✅ Background refresh from server (non-blocking)
              setTimeout(async () => {
                try {
                  console.log('🔄 BACKGROUND: Refreshing boards from server');
                  const freshBoards = await enhancedBoardService.getBoardsForUser(userId);
                  
                  if (freshBoards && freshBoards.length >= 0) {
                    const freshAnalyticsBoards = freshBoards.filter(b => b.evalConfigs?.length);
                    
                    set(state => {
                      state.boards = freshBoards;
                      state.analyticsBoards = freshAnalyticsBoards;
                      state.hasAnalyticsAccess = freshAnalyticsBoards.length > 0;
                      state.lastUpdated = new Date();
                    });
                    
                    // Update cache with fresh data
                    await setCache(cacheKey, freshBoards, 15 * 60 * 1000); // 15 minutes TTL
                    console.log('🔄 BACKGROUND: Boards refreshed and cached');
                  }
                } catch (error) {
                  console.warn('⚠️ Background refresh failed:', error);
                }
              }, 500);

              return; // Exit early with cached data
            }

            // ✅ Fallback: Fresh fetch if no cache
            console.log('📡 INIT: Cache miss, fetching boards from Firebase');
            
            const freshBoards = await enhancedBoardService.getBoardsForUser(userId);
            const analyticsBoards = freshBoards.filter(b => b.evalConfigs?.length);
            
            set(state => {
              state.boards = freshBoards;
              state.analyticsBoards = analyticsBoards;
              state.hasAnalyticsAccess = analyticsBoards.length > 0;
              state.lastFetch = new Date();
              state.loading = false;
              state.error = null;
              state.lastUpdated = new Date();
            });

            console.log('✅ INIT: Boards auto-initialized:', freshBoards.length);

            // Cache the fresh data
            await setCache(cacheKey, freshBoards, 15 * 60 * 1000);

            // Start subscription ONCE
            get().startBoardsSubscription(userId);

          } catch (error) {
            console.error('❌ INIT: Boards initialization failed:', error);
            
            set(state => {
              state.error = error instanceof Error ? error.message : 'Failed to load boards';
              state.loading = false;
              state.lastUpdated = new Date();
            });
          }
        },

        // ✅ ENHANCED SUBSCRIPTION MANAGEMENT
        startBoardsSubscription: (userId: string) => {
          if (boardsSubscription && currentBoardsUserId === userId) {
            console.log('♻️ SUB: Boards subscription already exists');
            return;
          }

          if (boardsSubscription) {
            console.log('🔇 SUB: Cleaning up existing boards subscription');
            boardsSubscription();
            boardsSubscription = null;
          }

          console.log('🔔 SUB: Starting SINGLE boards subscription for:', userId.slice(-4));
          
          boardsSubscription = enhancedBoardService.subscribeToUserBoards(
            userId,
            (updatedBoards: Board[]) => {
              console.log('🔔 SUB: Boards real-time update:', updatedBoards.length);
              
              const analyticsBoards = updatedBoards.filter(b => b.evalConfigs?.length);
              
              set(state => {
                state.boards = updatedBoards;
                state.analyticsBoards = analyticsBoards;
                state.hasAnalyticsAccess = analyticsBoards.length > 0;
                state.lastFetch = new Date();
                state.lastUpdated = new Date();
                state.error = null;
              });
              
              // Update cache with real-time data
              const cacheKey = `boards:${userId}`;
              setCache(cacheKey, updatedBoards, 15 * 60 * 1000);
              
              console.log('✅ SUB: Boards store updated via real-time subscription');
            }
          );

          currentBoardsUserId = userId;
          set(state => {
            state.subscriptionActive = true;
          });
        },

        stopBoardsSubscription: () => {
          if (boardsSubscription) {
            console.log('🔇 Stopping boards subscription');
            boardsSubscription();
            boardsSubscription = null;
            currentBoardsUserId = null;
            set(state => {
              state.subscriptionActive = false;
            });
          }
        },

        // ✅ ENHANCED REFRESH FUNCTION with cache invalidation
        refreshBoardsData: async (userId: string) => {
          // Clear cache first
          await invalidateCache(`boards:${userId}`);
          
          set(state => {
            state.boards = [];
            state.analyticsBoards = [];
            state.hasAnalyticsAccess = false;
            state.subscriptionActive = false;
            state.currentUserId = null;
            state.lastUpdated = null;
          });
          
          get().stopBoardsSubscription();
          await get().ensureBoardsInitialized(userId);
        },

        // ✅ CACHE MANAGEMENT METHODS
        clearBoardsCache: async () => {
          const userId = get().currentUserId;
          if (userId) {
            await invalidateCache(`boards:${userId}`);
          }
          set(state => {
            state.boards = [];
            state.analyticsBoards = [];
            state.hasAnalyticsAccess = false;
            state.lastFetch = null;
            state.lastUpdated = null;
          });
        },

        invalidateBoardsCache: async (userId: string) => {
          await invalidateCache(`boards:${userId}`);
          console.log('🗑️ CACHE: Invalidated boards cache for user:', userId.slice(-4));
        },

        forceRefreshBoards: async (userId: string) => {
          console.log('🔄 FORCE: Forcing boards refresh for user:', userId.slice(-4));
          
          try {
            await invalidateCache(`boards:${userId}`);
            
            const freshBoards = await enhancedBoardService.getBoardsForUser(userId);
            const analyticsBoards = freshBoards.filter(b => b.evalConfigs?.length);
            
            set(state => {
              state.boards = freshBoards;
              state.analyticsBoards = analyticsBoards;
              state.hasAnalyticsAccess = analyticsBoards.length > 0;
              state.lastFetch = new Date();
              state.lastUpdated = new Date();
              state.error = null;
            });
            
            await setCache(`boards:${userId}`, freshBoards, 15 * 60 * 1000);
            console.log('✅ FORCE: Boards refresh completed');
            
          } catch (error) {
            console.error('❌ FORCE: Failed to refresh boards:', error);
            set(state => {
              state.error = error instanceof Error ? error.message : 'Failed to refresh boards';
            });
          }
        },

        // ✅ DEBUG HELPERS
        debugBoardsState: () => {
          const state = get();
          const debugInfo = {
            totalBoards: state.boards.length,
            analyticsBoards: state.analyticsBoards.length,
            loading: state.loading,
            subscriptionActive: state.subscriptionActive,
            currentUserId: state.currentUserId?.slice(-4),
            lastUpdated: state.lastUpdated,
            lastFetch: state.lastFetch,
            hasAnalyticsAccess: state.hasAnalyticsAccess,
            memoryUsage: JSON.stringify(state.boards).length + ' bytes'
          };
          console.log('🔍 DEBUG: Boards store state:', debugInfo);
          return debugInfo;
        },

        resetStuckLoadingState: () => {
          console.log('🚨 EMERGENCY: Resetting stuck boards loading state');
          set(state => {
            state.loading = false;
            state.error = null;
            state.currentUserId = null;
          });
        },

        // ── ALL EXISTING DATA SETTERS (enhanced with cache updates) ─────────
        setBoards: (boards: Board[]) =>
          set(state => {
            const analyticsBoards = boards.filter(
              b => b.evalConfigs?.length
            );
            state.boards = boards;
            state.analyticsBoards = analyticsBoards;
            state.hasAnalyticsAccess = analyticsBoards.length > 0;
            state.lastFetch = new Date();
            state.lastUpdated = new Date();
            state.error = null;
          }),

        setLoading: (loading: boolean) =>
          set(state => {
            state.loading = loading;
          }),

        setError: (error: string | null) =>
          set(state => {
            state.error = error;
            state.loading = false;
            state.lastUpdated = new Date();
          }),

        setSelectedBoardId: (id: string | null) =>
          set(state => {
            state.selectedBoardId = id;
          }),

        setSubscriptionActive: (active: boolean) =>
          set(state => {
            state.subscriptionActive = active;
          }),

        updateLastFetch: () =>
          set(state => {
            state.lastFetch = new Date();
            state.lastUpdated = new Date();
          }),

        // ── ALL EXISTING BOARD MANAGEMENT (enhanced with cache invalidation) ────────────
        addBoard: (board: Board) =>
          set(state => {
            state.boards.unshift(board);
            if (board.evalConfigs?.length) {
              state.analyticsBoards.unshift(board);
              state.hasAnalyticsAccess = true;
            }
            state.lastUpdated = new Date();
            
            // Update cache in background
            const userId = state.currentUserId;
            if (userId) {
              setCache(`boards:${userId}`, state.boards, 15 * 60 * 1000);
            }
          }),

        updateBoard: (boardId: string, updates: Partial<Board>) =>
          set(state => {
            state.boards = state.boards.map(b =>
              b.id === boardId ? { ...b, ...updates } : b
            );
            state.analyticsBoards = state.boards.filter(
              b => b.evalConfigs?.length
            );
            state.hasAnalyticsAccess = state.analyticsBoards.length > 0;
            state.lastUpdated = new Date();
            
            // Update cache in background
            const userId = state.currentUserId;
            if (userId) {
              setCache(`boards:${userId}`, state.boards, 15 * 60 * 1000);
            }
          }),

        removeBoard: (boardId: string) =>
          set(state => {
            state.boards = state.boards.filter(b => b.id !== boardId);
            state.analyticsBoards = state.boards.filter(
              b => b.evalConfigs?.length
            );
            state.hasAnalyticsAccess = state.analyticsBoards.length > 0;
            if (state.selectedBoardId === boardId) state.selectedBoardId = null;
            state.lastUpdated = new Date();
            
            // Update cache in background
            const userId = state.currentUserId;
            if (userId) {
              setCache(`boards:${userId}`, state.boards, 15 * 60 * 1000);
            }
          }),

        // ── ALL EXISTING UI ACTIONS (unchanged) ───────────────────────────────────────
        setCreateModalOpen: (open: boolean) =>
          set(state => {
            state.isCreateModalOpen = open;
          }),

        // ── ALL EXISTING COMPUTED HELPERS (unchanged) ─────────────────────────────────
        getBoardsWithAnalytics: () => get().analyticsBoards,
        getHasAnalyticsAccess: () => get().hasAnalyticsAccess,

        canAccessAnalyticsFor: (
          evalType: string,
          evalCategory?: string,
          evalProvider?: string
        ) => {
          return get().analyticsBoards.some(board =>
            board.evalConfigs?.some(cfg => {
              if (evalProvider)
                return (
                  cfg.evalType === evalType &&
                  cfg.evalCategory === evalCategory &&
                  cfg.evalProvider === evalProvider
                );

              if (evalCategory)
                return (
                  cfg.evalType === evalType &&
                  (cfg.evalCategory === evalCategory ||
                    (!cfg.evalCategory && cfg.includeAllSubItems))
                );

              return (
                cfg.evalType === evalType &&
                (!cfg.evalCategory || cfg.includeAllSubItems)
              );
            })
          );
        },

        // ── ENHANCED PERFORMANCE METRICS ──────────────────────────────
        getPerformanceMetrics: () => ({
          totalBoards: get().boards.length,
          analyticsBoards: get().analyticsBoards.length,
          lastFetch: get().lastFetch,
          lastUpdated: get().lastUpdated,
          subscriptionActive: get().subscriptionActive,
          currentUserId: get().currentUserId?.slice(-4),
          memoryUsage: JSON.stringify(get().boards).length,
          cacheStatus: 'IndexedDB enabled'
        }),

        // ── ALL EXISTING CACHE MANAGEMENT (enhanced) ────────────────────────────────
        clearCache: () => {
          const userId = get().currentUserId;
          if (userId) {
            invalidateCache(`boards:${userId}`);
          }
          set({ ...initialState });
        },

        refreshBoards: () =>
          set(state => {
            state.loading = true;
            state.error = null;
            state.lastUpdated = new Date();
          }),

        // ── ALL EXISTING UTILITY METHODS (unchanged) ─────────────────────────────────
        getBoardById: (id: string) => get().boards.find(b => b.id === id),
        getMemberBoards: (userId: string) =>
          get().boards.filter(b => b.members.includes(userId)),
        getDefaultBoard: () => get().boards.find(b => b.isDefault)
      })),
      {
        name: 'boards-store',
        version: 1,
        partialize: state => ({
          selectedBoardId: state.selectedBoardId,
          isCreateModalOpen: state.isCreateModalOpen,
          currentUserId: state.currentUserId
        }),
        onRehydrateStorage: () => () =>
          console.log('🔄 Boards store rehydrated')
      }
    ),
    { name: 'boards-store', enabled: process.env.NODE_ENV === 'development' }
  )
);

// ────────────────────────────────────────────────────────────
// ✅ ALL EXISTING STABLE INDIVIDUAL SELECTORS (unchanged)
// ────────────────────────────────────────────────────────────

// Core data selectors
export const useBoardsList = () => useBoardsStore(state => state.boards);
export const useBoardsLoading = () => useBoardsStore(state => state.loading);
export const useBoardsError = () => useBoardsStore(state => state.error);

// UI state selectors
export const useSelectedBoardId = () => useBoardsStore(state => state.selectedBoardId);
export const useIsCreateModalOpen = () => useBoardsStore(state => state.isCreateModalOpen);

// Analytics selectors
export const useHasAnalyticsAccess = () => useBoardsStore(state => state.hasAnalyticsAccess);
export const useBoardsWithAnalytics = () => useBoardsStore(state => state.analyticsBoards);

// Performance selectors
export const useLastFetch = () => useBoardsStore(state => state.lastFetch);
export const useSubscriptionActive = () => useBoardsStore(state => state.subscriptionActive);
export const useLastUpdated = () => useBoardsStore(state => state.lastUpdated);

// ────────────────────────────────────────────────────────────
// ✅ ALL EXISTING STABLE ACTION SELECTORS (unchanged)
// ────────────────────────────────────────────────────────────

export const useSetBoards = () => useBoardsStore(state => state.setBoards);
export const useSetLoading = () => useBoardsStore(state => state.setLoading);
export const useSetError = () => useBoardsStore(state => state.setError);
export const useSetSelectedBoardId = () => useBoardsStore(state => state.setSelectedBoardId);
export const useSetCreateModalOpen = () => useBoardsStore(state => state.setCreateModalOpen);
export const useUpdateLastFetch = () => useBoardsStore(state => state.updateLastFetch);

// ────────────────────────────────────────────────────────────
// ✅ ALL EXISTING STABLE COMPUTED SELECTORS (unchanged)
// ────────────────────────────────────────────────────────────

export const useGetBoardsWithAnalytics = () => useBoardsStore(state => state.getBoardsWithAnalytics);
export const useGetHasAnalyticsAccess = () => useBoardsStore(state => state.getHasAnalyticsAccess);
export const useCanAccessAnalyticsFor = () => useBoardsStore(state => state.canAccessAnalyticsFor);
export const useGetPerformanceMetrics = () => useBoardsStore(state => state.getPerformanceMetrics);

// ✅ NEW SELECTORS for cache-integrated auto-initialization
export const useEnsureBoardsInitialized = () => useBoardsStore(state => state.ensureBoardsInitialized);
export const useRefreshBoardsData = () => useBoardsStore(state => state.refreshBoardsData);
export const useForceRefreshBoards = () => useBoardsStore(state => state.forceRefreshBoards);
export const useDebugBoardsState = () => useBoardsStore(state => state.debugBoardsState);
export const useResetStuckLoadingState = () => useBoardsStore(state => state.resetStuckLoadingState);

// ────────────────────────────────────────────────────────────
// ENHANCED ACTION SHORTCUTS (with cache management)
// ────────────────────────────────────────────────────────────
export const boardsStoreActions = {
  selectBoard: (id: string | null) =>
    useBoardsStore.getState().setSelectedBoardId(id),
  openCreateModal: () =>
    useBoardsStore.getState().setCreateModalOpen(true),
  closeCreateModal: () =>
    useBoardsStore.getState().setCreateModalOpen(false),
  clearCache: () => useBoardsStore.getState().clearCache(),
  refreshBoards: () => useBoardsStore.getState().refreshBoards(),
  
  // ✅ NEW: Cache-enhanced actions
  forceRefresh: (userId: string) => 
    useBoardsStore.getState().forceRefreshBoards(userId),
  invalidateCache: (userId: string) =>
    useBoardsStore.getState().invalidateBoardsCache(userId),
  debugState: () =>
    useBoardsStore.getState().debugBoardsState(),
  resetStuckState: () =>
    useBoardsStore.getState().resetStuckLoadingState()
};

export default useBoardsStore;
