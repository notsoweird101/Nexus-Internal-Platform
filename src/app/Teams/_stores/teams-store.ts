import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  Team,
  TeamWithDetails,
  TeamSearchFilters,
  CreateTeamData,
  UpdateTeamData,
  TeamStats
} from '../_types/team.types';
import { TeamService } from '../_services/team-service';
import { UserProfile } from '../../types/user.types';
import { QueryDocumentSnapshot, Unsubscribe } from 'firebase/firestore';

interface TeamsStoreState {
  // Data
  teams: Team[];
  teamsWithDetails: Record<string, TeamWithDetails>;
  selectedTeam: Team | null;
  teamStats: Record<string, TeamStats>;

  // UI State
  loading: boolean;
  error: string | null;
  searchQuery: string;
  filters: TeamSearchFilters;

  // Pagination
  currentPage: number;
  pageSize: number;
  hasMore: boolean;
  lastDoc: QueryDocumentSnapshot | null;

  // Cache & Subscriptions
  lastUpdated: Date | null;
  subscriptions: Record<string, Unsubscribe>;

  // User context
  userTeams: Team[];
  canCreateTeams: boolean;
}

interface TeamsStore extends TeamsStoreState {
  // Data fetching
  fetchTeams: (reset?: boolean) => Promise<void>;
  fetchTeamById: (teamId: string) => Promise<Team | null>;
  fetchUserTeams: (userId: string) => Promise<void>;
  searchTeams: (query: string) => Promise<void>;

  // CRUD operations
  createTeam: (teamData: CreateTeamData, createdBy: string) => Promise<string>;
  updateTeam: (teamId: string, updates: UpdateTeamData) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;

  // Member management
  addTeamMember: (teamId: string, memberId: string) => Promise<void>;
  removeTeamMember: (teamId: string, memberId: string) => Promise<void>;
  syncTeamBoard: (teamId: string) => Promise<void>;
  updateTeamPositions: (updates: { id: string; position: number }[]) => Promise<void>;

  // Team details with user profiles
  buildTeamWithDetails: (team: Team, userProfiles: Record<string, UserProfile>) => TeamWithDetails;
  getTeamWithDetails: (teamId: string, userProfiles: Record<string, UserProfile>) => TeamWithDetails | null;

  // Stats
  fetchTeamStats: (teamId: string) => Promise<void>;
  updateTeamStats: (teamId: string, stats: Partial<TeamStats>) => Promise<void>;

  // Real-time subscriptions
  subscribeToTeams: (filters?: TeamSearchFilters) => void;
  subscribeToTeam: (teamId: string) => void;
  unsubscribeFromTeams: () => void;
  unsubscribeFromTeam: (teamId: string) => void;

  // UI Actions
  setSelectedTeam: (team: Team | null) => void;
  setSearchQuery: (query: string) => void;
  setFilters: (filters: TeamSearchFilters) => void;
  clearError: () => void;

  // Utilities
  getTeamById: (teamId: string) => Team | null;
  isUserInTeam: (userId: string, teamId: string) => boolean;
  isTeamRepresentative: (userId: string, teamId: string) => boolean;
  getUserRole: (userId: string, teamId: string) => 'representative' | 'member' | null;

  // Cache management
  invalidateTeamsCache: () => void;
  refreshTeams: () => Promise<void>;

  // Cleanup
  cleanup: () => void;
}

const initialState: TeamsStoreState = {
  teams: [],
  teamsWithDetails: {},
  selectedTeam: null,
  teamStats: {},
  loading: false,
  error: null,
  searchQuery: '',
  filters: {},
  currentPage: 1,
  pageSize: 20,
  hasMore: true,
  lastDoc: null,
  lastUpdated: null,
  subscriptions: {},
  userTeams: [],
  canCreateTeams: false,
};

export const useTeamsStore = create<TeamsStore>()(
  devtools(
    persist(
      subscribeWithSelector(
        immer((set, get) => ({
          ...initialState,

          // --- DATA FETCHING ---
          fetchTeams: async (reset = false) => {
            const { loading, pageSize, lastDoc } = get();

            if (loading) return;

            try {
              set(state => {
                state.loading = true;
                state.error = null;
                if (reset) {
                  state.teams = [];
                  state.currentPage = 1;
                  state.lastDoc = null;
                  state.hasMore = true;
                }
              });

              const { teams, lastDoc: newLastDoc, hasMore } = await TeamService.getTeams(
                pageSize,
                reset ? null : lastDoc
              );

              set(state => {
                if (reset) {
                  state.teams = teams;
                } else {
                  state.teams = [...state.teams, ...teams];
                }
                state.lastDoc = newLastDoc;
                state.hasMore = hasMore;
                state.currentPage = reset ? 1 : state.currentPage + 1;
                state.lastUpdated = new Date();
                state.loading = false;
              });
            } catch (error) {
              set(state => {
                state.error = error instanceof Error ? error.message : 'Failed to fetch teams';
                state.loading = false;
              });
            }
          },

          fetchTeamById: async (teamId: string) => {
            try {
              set(state => {
                state.loading = true;
                state.error = null;
              });

              const team = await TeamService.getTeamById(teamId);

              set(state => {
                if (team) {
                  const existingIndex = state.teams.findIndex(t => t.id === teamId);
                  if (existingIndex >= 0) {
                    state.teams[existingIndex] = team;
                  } else {
                    state.teams.unshift(team);
                  }
                  state.selectedTeam = team;
                }
                state.loading = false;
              });

              return team;
            } catch (error) {
              set(state => {
                state.error = error instanceof Error ? error.message : 'Failed to fetch team';
                state.loading = false;
              });
              return null;
            }
          },

          fetchUserTeams: async (userId: string) => {
            try {
              const userTeams = await TeamService.getUserTeams(userId);
              set(state => {
                state.userTeams = userTeams;
              });
            } catch (error) {
              console.error('Error fetching user teams:', error);
            }
          },

          searchTeams: async (query: string) => {
            const { filters } = get();

            try {
              set(state => {
                state.loading = true;
                state.error = null;
                state.searchQuery = query;
              });

              const searchFilters: TeamSearchFilters = {
                ...filters,
                query: query.trim() || undefined
              };

              const teams = await TeamService.searchTeams(searchFilters);

              set(state => {
                state.teams = teams;
                state.loading = false;
                state.lastUpdated = new Date();
              });
            } catch (error) {
              set(state => {
                state.error = error instanceof Error ? error.message : 'Failed to search teams';
                state.loading = false;
              });
            }
          },

          // --- CRUD OPERATIONS ---
          createTeam: async (teamData: CreateTeamData, createdBy: string) => {
            try {
              set(state => {
                state.loading = true;
                state.error = null;
              });

              const teamId = await TeamService.createTeam(teamData, createdBy);

              // Refresh teams after creation
              await get().fetchTeams(true);

              set(state => {
                state.loading = false;
              });

              return teamId;
            } catch (error) {
              set(state => {
                state.error = error instanceof Error ? error.message : 'Failed to create team';
                state.loading = false;
              });
              throw error;
            }
          },

          updateTeam: async (teamId: string, updates: UpdateTeamData) => {
            try {
              set(state => {
                state.loading = true;
                state.error = null;
              });

              await TeamService.updateTeam(teamId, updates);

              // Update local state
              set(state => {
                const teamIndex = state.teams.findIndex(t => t.id === teamId);
                if (teamIndex >= 0) {
                  state.teams[teamIndex] = { ...state.teams[teamIndex], ...updates };
                }

                if (state.selectedTeam?.id === teamId) {
                  state.selectedTeam = { ...state.selectedTeam, ...updates };
                }

                // Clear cached team details to force refresh
                delete state.teamsWithDetails[teamId];

                state.loading = false;
                state.lastUpdated = new Date();
              });
            } catch (error) {
              set(state => {
                state.error = error instanceof Error ? error.message : 'Failed to update team';
                state.loading = false;
              });
              throw error;
            }
          },

          deleteTeam: async (teamId: string) => {
            const teamToDelete = get().teams.find(t => t.id === teamId);

            // Optimistic remove
            set(state => {
              state.teams = state.teams.filter(t => t.id !== teamId);
              if (state.selectedTeam?.id === teamId) state.selectedTeam = null;
              delete state.teamsWithDetails[teamId];
              delete state.teamStats[teamId];
              state.lastUpdated = new Date();
            });

            try {
              await TeamService.deleteTeam(teamId, teamToDelete?.boardId);
            } catch (error) {
              // Rollback
              if (teamToDelete) {
                set(state => {
                  state.teams = [...state.teams, teamToDelete]
                    .sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity));
                });
              }
              set(state => {
                state.error = error instanceof Error ? error.message : 'Failed to delete team';
              });
              throw error;
            }
          },

          // --- MEMBER MANAGEMENT ---
          addTeamMember: async (teamId: string, memberId: string) => {
            // Optimistic update first
            set(state => {
              const teamIndex = state.teams.findIndex(t => t.id === teamId);
              if (teamIndex >= 0) {
                const team = state.teams[teamIndex];
                if (!team.teamMembers.includes(memberId)) {
                  team.teamMembers.push(memberId);
                }
              }
              if (state.selectedTeam?.id === teamId && !state.selectedTeam.teamMembers.includes(memberId)) {
                state.selectedTeam.teamMembers.push(memberId);
              }
              delete state.teamsWithDetails[teamId];
              state.lastUpdated = new Date();
            });

            try {
              await TeamService.addTeamMember(teamId, memberId);
            } catch (error) {
              // Rollback
              set(state => {
                const teamIndex = state.teams.findIndex(t => t.id === teamId);
                if (teamIndex >= 0) {
                  state.teams[teamIndex].teamMembers = state.teams[teamIndex].teamMembers.filter(id => id !== memberId);
                }
                if (state.selectedTeam?.id === teamId) {
                  state.selectedTeam.teamMembers = state.selectedTeam.teamMembers.filter(id => id !== memberId);
                }
                state.error = error instanceof Error ? error.message : 'Failed to add team member';
              });
              throw error;
            }
          },

          removeTeamMember: async (teamId: string, memberId: string) => {
            // Snapshot for rollback
            const prevMembers = get().teams.find(t => t.id === teamId)?.teamMembers ?? [];

            // Optimistic update first
            set(state => {
              const teamIndex = state.teams.findIndex(t => t.id === teamId);
              if (teamIndex >= 0) {
                state.teams[teamIndex].teamMembers = state.teams[teamIndex].teamMembers.filter(id => id !== memberId);
              }
              if (state.selectedTeam?.id === teamId) {
                state.selectedTeam.teamMembers = state.selectedTeam.teamMembers.filter(id => id !== memberId);
              }
              delete state.teamsWithDetails[teamId];
              state.lastUpdated = new Date();
            });

            try {
              await TeamService.removeTeamMember(teamId, memberId);
            } catch (error) {
              // Rollback
              set(state => {
                const teamIndex = state.teams.findIndex(t => t.id === teamId);
                if (teamIndex >= 0) {
                  state.teams[teamIndex].teamMembers = prevMembers;
                }
                if (state.selectedTeam?.id === teamId) {
                  state.selectedTeam.teamMembers = prevMembers;
                }
                state.error = error instanceof Error ? error.message : 'Failed to remove team member';
              });
              throw error;
            }
          },

          syncTeamBoard: (teamId: string) => TeamService.syncBoardMembers(teamId),

          updateTeamPositions: async (updates: { id: string; position: number }[]) => {
            // Optimistic update
            set(state => {
              updates.forEach(({ id, position }) => {
                const idx = state.teams.findIndex(t => t.id === id);
                if (idx >= 0) state.teams[idx] = { ...state.teams[idx], position };
              });
              state.teams.sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity));
            });
            try {
              await TeamService.updateTeamPositions(updates);
            } catch (error) {
              console.error('Error updating team positions:', error);
              throw error;
            }
          },

          // --- TEAM DETAILS WITH PROFILES ---
          buildTeamWithDetails: (team: Team, userProfiles: Record<string, UserProfile>) => {
            const representativeProfile = userProfiles[team.teamRepresentative] || null;
            const membersProfiles = team.teamMembers
              .map(memberId => userProfiles[memberId])
              .filter(Boolean);

            const onlineMembersCount = membersProfiles.filter(member => member.isOnline).length +
              (representativeProfile?.isOnline ? 1 : 0);

            const stats = get().teamStats[team.id];

            return {
              ...team,
              representativeProfile,
              membersProfiles,
              stats,
              onlineMembersCount
            };
          },

          getTeamWithDetails: (teamId: string, userProfiles: Record<string, UserProfile>) => {
            const cachedDetails = get().teamsWithDetails[teamId];
            if (cachedDetails) {
              return cachedDetails;
            }

            const team = get().getTeamById(teamId);
            if (!team) return null;

            const teamWithDetails = get().buildTeamWithDetails(team, userProfiles);

            // Use setTimeout to defer the setState call to avoid render-time mutations
            setTimeout(() => {
              const currentState = get();
              if (!currentState.teamsWithDetails[teamId]) {
                set(state => {
                  state.teamsWithDetails[teamId] = { ...teamWithDetails };
                });
              }
            }, 0);

            return teamWithDetails;
          },

          // --- STATS ---
          fetchTeamStats: async (teamId: string) => {
            try {
              const stats = await TeamService.getTeamStats(teamId);
              if (stats) {
                set(state => {
                  state.teamStats[teamId] = stats;
                });
              }
            } catch (error) {
              console.error('Error fetching team stats:', error);
            }
          },

          updateTeamStats: async (teamId: string, stats: Partial<TeamStats>) => {
            try {
              await TeamService.updateTeamStats(teamId, stats);

              set(state => {
                if (state.teamStats[teamId]) {
                  state.teamStats[teamId] = { ...state.teamStats[teamId], ...stats };
                }
              });
            } catch (error) {
              console.error('Error updating team stats:', error);
            }
          },

          // --- SUBSCRIPTIONS ---
          subscribeToTeams: (filters?: TeamSearchFilters) => {
            // Dedup: skip if already subscribed with same filter key
            const filterKey = filters?.representativeId ?? '__all__';
            const existing = get().subscriptions.teams;
            const existingKey = (get() as any)._teamsFilterKey;
            if (existing && existingKey === filterKey) return;

            get().unsubscribeFromTeams();

            try {
              const unsubscribe = TeamService.subscribeToTeams((payload) => {
                set(state => {
                  if (payload.type === 'initial') {
                    // First snapshot: full replace so stale localStorage data is corrected
                    state.teams = payload.teams!;
                    state.teamsWithDetails = {};
                  } else {
                    // Subsequent snapshots: incremental — only touch what changed
                    for (const { kind, team } of payload.changes!) {
                      if (kind === 'added') {
                        const idx = state.teams.findIndex(t => t.id === team.id);
                        if (idx >= 0) state.teams[idx] = team;   // update stale persist data
                        else state.teams.push(team);
                      } else if (kind === 'modified') {
                        const idx = state.teams.findIndex(t => t.id === team.id);
                        if (idx >= 0) state.teams[idx] = team;
                        delete state.teamsWithDetails[team.id];   // only bust this team
                      } else if (kind === 'removed') {
                        state.teams = state.teams.filter(t => t.id !== team.id);
                        delete state.teamsWithDetails[team.id];
                      }
                    }
                  }
                  state.teams.sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity));
                  state.lastUpdated = new Date();
                });
              }, filters);

              set(state => { state.subscriptions.teams = unsubscribe; });
              // ponytail: storing filter key outside immer state to avoid extra renders
              (get() as any)._teamsFilterKey = filterKey;
            } catch (error) {
              console.error('Error subscribing to teams:', error);
            }
          },

          subscribeToTeam: (teamId: string) => {
            // Clean up existing subscription for this team
            get().unsubscribeFromTeam(teamId);

            try {
              const unsubscribe = TeamService.subscribeToTeam(teamId, (team) => {
                set(state => {
                  if (team) {
                    const existingIndex = state.teams.findIndex(t => t.id === teamId);
                    if (existingIndex >= 0) {
                      state.teams[existingIndex] = team;
                    } else {
                      state.teams.unshift(team);
                    }

                    if (state.selectedTeam?.id === teamId) {
                      state.selectedTeam = team;
                    }

                    // Clear cached details for this team
                    delete state.teamsWithDetails[teamId];
                  }
                  state.lastUpdated = new Date();
                });
              });

              set(state => {
                state.subscriptions[`team_${teamId}`] = unsubscribe;
              });
            } catch (error) {
              console.error('Error subscribing to team:', error);
            }
          },

          unsubscribeFromTeams: () => {
            const { subscriptions } = get();
            if (subscriptions.teams) {
              subscriptions.teams();
              set(state => {
                delete state.subscriptions.teams;
              });
            }
          },

          unsubscribeFromTeam: (teamId: string) => {
            const { subscriptions } = get();
            const key = `team_${teamId}`;
            if (subscriptions[key]) {
              subscriptions[key]();
              set(state => {
                delete state.subscriptions[key];
              });
            }
          },

          // --- UI ACTIONS ---
          setSelectedTeam: (team: Team | null) => {
            set(state => {
              state.selectedTeam = team;
            });
          },

          setSearchQuery: (query: string) => {
            set(state => {
              state.searchQuery = query;
            });
          },

          setFilters: (filters: TeamSearchFilters) => {
            set(state => {
              state.filters = filters;
            });
          },

          clearError: () => {
            set(state => {
              state.error = null;
            });
          },

          // --- UTILITIES ---
          getTeamById: (teamId: string) => {
            return get().teams.find(team => team.id === teamId) || null;
          },

          isUserInTeam: (userId: string, teamId: string) => {
            const team = get().getTeamById(teamId);
            if (!team) return false;
            return team.teamRepresentative === userId || team.teamMembers.includes(userId);
          },

          isTeamRepresentative: (userId: string, teamId: string) => {
            const team = get().getTeamById(teamId);
            return team?.teamRepresentative === userId || false;
          },

          getUserRole: (userId: string, teamId: string) => {
            const team = get().getTeamById(teamId);
            if (!team) return null;

            if (team.teamRepresentative === userId) return 'representative';
            if (team.teamMembers.includes(userId)) return 'member';
            return null;
          },

          // --- CACHE MANAGEMENT ---
          invalidateTeamsCache: () => {
            set(state => {
              state.teams = [];
              state.teamsWithDetails = {};
              state.selectedTeam = null;
              state.lastUpdated = null;
              state.lastDoc = null;
              state.hasMore = true;
              state.currentPage = 1;
            });
          },

          refreshTeams: async () => {
            get().invalidateTeamsCache();
            await get().fetchTeams(true);
          },

          // --- CLEANUP ---
          cleanup: () => {
            const { subscriptions } = get();
            Object.values(subscriptions).forEach(unsubscribe => unsubscribe());

            set(state => {
              state.subscriptions = {};
            });
          },
        }))
      ),
      {
        name: 'teams-store',
        version: 1,
        partialize: (state) => ({
          // Only persist essential data, not subscriptions or loading states
          teams: state.teams,
          userTeams: state.userTeams,
          searchQuery: state.searchQuery,
          filters: state.filters,
          selectedTeam: state.selectedTeam,
          lastUpdated: state.lastUpdated,
        }),
      }
    ),
    { name: 'teams-store', enabled: process.env.NODE_ENV === 'development' }
  )
);

// Selectors for specific data access
export const useTeams = () => useTeamsStore(state => state.teams);
export const useSelectedTeam = () => useTeamsStore(state => state.selectedTeam);
export const useTeamsLoading = () => useTeamsStore(state => state.loading);
export const useTeamsError = () => useTeamsStore(state => state.error);
export const useUserTeams = () => useTeamsStore(state => state.userTeams);
export const useTeamSearch = () => useTeamsStore(state => ({
  searchQuery: state.searchQuery,
  setSearchQuery: state.setSearchQuery,
  searchTeams: state.searchTeams
}));
export const useTeamFilters = () => useTeamsStore(state => ({
  filters: state.filters,
  setFilters: state.setFilters
}));