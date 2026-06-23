import {
  useQuery,
  useMutation,
  useQueryClient,
  useInfiniteQuery,
  UseQueryResult,
  UseMutationResult,
  UseInfiniteQueryResult
} from '@tanstack/react-query';
import { TeamService } from '../_services/team-service';
import {
  Team,
  TeamWithDetails,
  TeamSearchFilters,
  CreateTeamData,
  UpdateTeamData,
  TeamStats
} from '../_types/team.types';
import { useTeamsStore } from '../_stores/teams-store';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { useMemo } from 'react';

// Query Keys
export const TEAMS_QUERY_KEYS = {
  all: ['teams'] as const,
  lists: () => [...TEAMS_QUERY_KEYS.all, 'list'] as const,
  list: (filters: TeamSearchFilters) => [...TEAMS_QUERY_KEYS.lists(), filters] as const,
  details: () => [...TEAMS_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...TEAMS_QUERY_KEYS.details(), id] as const,
  stats: (id: string) => [...TEAMS_QUERY_KEYS.detail(id), 'stats'] as const,
  userTeams: (userId: string) => [...TEAMS_QUERY_KEYS.all, 'user', userId] as const,
  search: (query: string, filters: TeamSearchFilters) =>
    [...TEAMS_QUERY_KEYS.all, 'search', query, filters] as const,
} as const;

// --- QUERY HOOKS ---

export function useTeams(filters?: TeamSearchFilters) {
  return useQuery({
    queryKey: TEAMS_QUERY_KEYS.list(filters || {}),
    queryFn: () => TeamService.searchTeams(filters || {}),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useInfiniteTeams(pageSize: number = 20) {
  return useInfiniteQuery({
    queryKey: [...TEAMS_QUERY_KEYS.lists(), 'infinite'],
    queryFn: ({ pageParam }) => TeamService.getTeams(pageSize, pageParam || null),
    initialPageParam: null as any,
    getNextPageParam: (lastPage) => lastPage.hasMore ? lastPage.lastDoc : undefined,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

export function useTeam(teamId: string, enabled: boolean = true) {
  return useQuery({
    queryKey: TEAMS_QUERY_KEYS.detail(teamId),
    queryFn: () => TeamService.getTeamById(teamId),
    enabled: enabled && !!teamId,
    staleTime: 3 * 60 * 1000, // 3 minutes
    gcTime: 10 * 60 * 1000,
  });
}

export function useTeamWithDetails(teamId: string): {
  data: TeamWithDetails | null;
  isLoading: boolean;
  error: Error | null;
} {
  const { userProfiles, loading: userProfilesLoading } = useGlobalUserData();
  const { buildTeamWithDetails, getTeamWithDetails } = useTeamsStore();

  const {
    data: team,
    isLoading: teamLoading,
    error: teamError
  } = useTeam(teamId);

  const {
    data: stats,
    isLoading: statsLoading
  } = useTeamStats(teamId);

  return useMemo(() => {
    const isLoading = teamLoading || userProfilesLoading || statsLoading;
    const error = teamError as Error | null;

    if (!team || isLoading) {
      return { data: null, isLoading, error };
    }

    // Try to get cached details first
    const cachedDetails = getTeamWithDetails(teamId, userProfiles);
    if (cachedDetails && stats) {
      const updatedDetails = { ...cachedDetails, stats };
      return { data: updatedDetails, isLoading: false, error };
    }

    // Build fresh details
    const teamWithDetails = buildTeamWithDetails(team, userProfiles);
    if (stats) {
      teamWithDetails.stats = stats;
    }

    return { data: teamWithDetails, isLoading: false, error };
  }, [team, userProfiles, stats, teamLoading, userProfilesLoading, statsLoading, teamError, teamId, buildTeamWithDetails, getTeamWithDetails]);
}

export function useTeamStats(teamId: string, enabled: boolean = true) {
  return useQuery({
    queryKey: TEAMS_QUERY_KEYS.stats(teamId),
    queryFn: () => TeamService.getTeamStats(teamId),
    enabled: enabled && !!teamId,
    staleTime: 2 * 60 * 1000, // 2 minutes - stats update more frequently
    gcTime: 5 * 60 * 1000,
  });
}

export function useUserTeams(userId: string, enabled: boolean = true) {
  return useQuery({
    queryKey: TEAMS_QUERY_KEYS.userTeams(userId),
    queryFn: () => TeamService.getUserTeams(userId),
    enabled: enabled && !!userId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

export function useSearchTeams(
  query: string,
  filters: TeamSearchFilters,
  enabled: boolean = true
) {
  const searchFilters = { ...filters, query: query.trim() || undefined };

  return useQuery({
    queryKey: TEAMS_QUERY_KEYS.search(query, filters),
    queryFn: () => TeamService.searchTeams(searchFilters),
    enabled: enabled && (!!query.trim() || Object.keys(filters).length > 0),
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
}

// --- MUTATION HOOKS ---

export function useCreateTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamData, createdBy }: { teamData: CreateTeamData; createdBy: string }) =>
      TeamService.createTeam(teamData, createdBy),
    onSuccess: (teamId, variables) => {
      // Invalidate and refetch teams lists
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.lists() });

      // Invalidate user teams for the creator
      queryClient.invalidateQueries({
        queryKey: TEAMS_QUERY_KEYS.userTeams(variables.createdBy)
      });

      // Invalidate user teams for representative and members
      queryClient.invalidateQueries({
        queryKey: TEAMS_QUERY_KEYS.userTeams(variables.teamData.teamRepresentative)
      });
      variables.teamData.teamMembers.forEach(memberId => {
        queryClient.invalidateQueries({
          queryKey: TEAMS_QUERY_KEYS.userTeams(memberId)
        });
      });
    },
    onError: (error) => {
      console.error('Failed to create team:', error);
    },
  });
}

export function useUpdateTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, updates }: { teamId: string; updates: UpdateTeamData }) =>
      TeamService.updateTeam(teamId, updates),
    onSuccess: (_, variables) => {
      const { teamId } = variables;

      // Update team detail cache
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.detail(teamId) });

      // Update lists that might contain this team
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.lists() });

      // If team members/representative changed, update their user teams
      if (variables.updates.teamRepresentative || variables.updates.teamMembers) {
        // Get current team data to compare changes
        const currentTeam = queryClient.getQueryData<Team>(TEAMS_QUERY_KEYS.detail(teamId));

        if (currentTeam) {
          // Invalidate old representative
          queryClient.invalidateQueries({
            queryKey: TEAMS_QUERY_KEYS.userTeams(currentTeam.teamRepresentative)
          });

          // Invalidate old members
          currentTeam.teamMembers.forEach(memberId => {
            queryClient.invalidateQueries({
              queryKey: TEAMS_QUERY_KEYS.userTeams(memberId)
            });
          });
        }

        // Invalidate new representative
        if (variables.updates.teamRepresentative) {
          queryClient.invalidateQueries({
            queryKey: TEAMS_QUERY_KEYS.userTeams(variables.updates.teamRepresentative)
          });
        }

        // Invalidate new members
        if (variables.updates.teamMembers) {
          variables.updates.teamMembers.forEach(memberId => {
            queryClient.invalidateQueries({
              queryKey: TEAMS_QUERY_KEYS.userTeams(memberId)
            });
          });
        }
      }
    },
    onError: (error) => {
      console.error('Failed to update team:', error);
    },
  });
}

export function useDeleteTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (teamId: string) => TeamService.deleteTeam(teamId),
    onSuccess: (_, teamId) => {
      // Remove from cache
      queryClient.removeQueries({ queryKey: TEAMS_QUERY_KEYS.detail(teamId) });
      queryClient.removeQueries({ queryKey: TEAMS_QUERY_KEYS.stats(teamId) });

      // Invalidate lists
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.lists() });

      // Invalidate all user teams (since we don't know who was in the team)
      queryClient.invalidateQueries({
        queryKey: [...TEAMS_QUERY_KEYS.all, 'user']
      });
    },
    onError: (error) => {
      console.error('Failed to delete team:', error);
    },
  });
}

export function useAddTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, memberId }: { teamId: string; memberId: string }) =>
      TeamService.addTeamMember(teamId, memberId),
    onSuccess: (_, { teamId, memberId }) => {
      // Invalidate team details and stats
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.detail(teamId) });
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.stats(teamId) });

      // Invalidate lists
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.lists() });

      // Invalidate user teams for the new member
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.userTeams(memberId) });
    },
    onError: (error) => {
      console.error('Failed to add team member:', error);
    },
  });
}

export function useRemoveTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, memberId }: { teamId: string; memberId: string }) =>
      TeamService.removeTeamMember(teamId, memberId),
    onSuccess: (_, { teamId, memberId }) => {
      // Invalidate team details and stats
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.detail(teamId) });
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.stats(teamId) });

      // Invalidate lists
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.lists() });

      // Invalidate user teams for the removed member
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.userTeams(memberId) });
    },
    onError: (error) => {
      console.error('Failed to remove team member:', error);
    },
  });
}

export function useUpdateTeamStats() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, stats }: { teamId: string; stats: Partial<TeamStats> }) =>
      TeamService.updateTeamStats(teamId, stats),
    onSuccess: (_, { teamId, stats }) => {
      // Update stats cache optimistically
      queryClient.setQueryData(TEAMS_QUERY_KEYS.stats(teamId), (oldStats: TeamStats | undefined) => {
        if (!oldStats) return undefined;
        return { ...oldStats, ...stats };
      });

      // Invalidate after a delay to ensure fresh data
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEYS.stats(teamId) });
      }, 1000);
    },
    onError: (error) => {
      console.error('Failed to update team stats:', error);
    },
  });
}

// --- COMPOSITE HOOKS ---

// Hook that combines team data with current user's context
export function useTeamWithUserContext(teamId: string): {
  team: Team | undefined;
  isLoading: boolean;
  error: Error | null;
  userRole: 'representative' | 'member' | null;
  canEdit: boolean;
  canManage: boolean;
  canDelete: boolean;
} {
  const { data: team, isLoading: teamLoading, error } = useTeam(teamId);
  const { userProfiles, getUser } = useGlobalUserData();

  // Get current user ID from session/storage
  const getCurrentUserId = () => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('userID') || localStorage.getItem('userAutoID') || null;
    }
    return null;
  };

  const currentUserId = getCurrentUserId();
  const currentUser = currentUserId ? getUser(currentUserId) : null;

  return useMemo(() => {
    if (!team || !currentUser) {
      return {
        team,
        isLoading: teamLoading,
        error,
        userRole: null,
        canEdit: false,
        canManage: false,
        canDelete: false,
      };
    }

    const userRole = team.teamRepresentative === currentUserId
      ? 'representative' as const
      : team.teamMembers.includes(currentUserId!)
        ? 'member' as const
        : null;

    const isAdmin = currentUser.type === 'ADMIN';
    const isRepresentative = userRole === 'representative';

    return {
      team,
      isLoading: teamLoading,
      error,
      userRole,
      canEdit: isAdmin || isRepresentative,
      canManage: isAdmin || isRepresentative,
      canDelete: isAdmin,
    };
  }, [team, currentUser, currentUserId, teamLoading, error]);
}

// Hook for teams dashboard/overview data
export function useTeamsDashboard(userId: string) {
  const { data: userTeams, isLoading: userTeamsLoading } = useUserTeams(userId);
  const { data: allTeams, isLoading: allTeamsLoading } = useTeams();
  const { userProfiles } = useGlobalUserData();

  return useMemo(() => {
    const isLoading = userTeamsLoading || allTeamsLoading;

    if (isLoading || !userTeams || !allTeams) {
      return {
        userTeams: [],
        totalTeams: 0,
        teamsAsRepresentative: [],
        teamsAsMember: [],
        isLoading,
        error: null,
      };
    }

    const teamsAsRepresentative = userTeams.filter(team => team.teamRepresentative === userId);
    const teamsAsMember = userTeams.filter(team =>
      team.teamMembers.includes(userId) && team.teamRepresentative !== userId
    );

    return {
      userTeams,
      totalTeams: allTeams.length,
      teamsAsRepresentative,
      teamsAsMember,
      isLoading: false,
      error: null,
    };
  }, [userTeams, allTeams, userId, userTeamsLoading, allTeamsLoading]);
}