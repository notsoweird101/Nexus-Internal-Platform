import { Team, TeamStats, TeamSearchFilters, TeamWithDetails } from '../_types/team.types';
import { UserProfile } from '../../types/user.types';

// Query key factories for React Query
export const teamQueryKeys = {
  all: ['teams'] as const,
  lists: () => [...teamQueryKeys.all, 'list'] as const,
  list: (filters?: TeamSearchFilters) => [...teamQueryKeys.lists(), { filters }] as const,
  details: () => [...teamQueryKeys.all, 'detail'] as const,
  detail: (id: string) => [...teamQueryKeys.details(), id] as const,
  stats: (id: string) => [...teamQueryKeys.detail(id), 'stats'] as const,
  members: (id: string) => [...teamQueryKeys.detail(id), 'members'] as const,
  evaluation: (id: string) => [...teamQueryKeys.detail(id), 'evaluation'] as const,
  userTeams: (userId: string) => [...teamQueryKeys.all, 'user', userId] as const,
  search: (query: string, filters?: TeamSearchFilters) =>
    [...teamQueryKeys.all, 'search', { query, filters }] as const,
} as const;

// Query options for different team operations
export const teamQueryOptions = {
  list: (filters?: TeamSearchFilters) => ({
    queryKey: teamQueryKeys.list(filters),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  }),

  detail: (id: string) => ({
    queryKey: teamQueryKeys.detail(id),
    staleTime: 3 * 60 * 1000, // 3 minutes
    gcTime: 10 * 60 * 1000,
  }),

  stats: (id: string) => ({
    queryKey: teamQueryKeys.stats(id),
    staleTime: 2 * 60 * 1000, // 2 minutes - stats update more frequently
    gcTime: 5 * 60 * 1000,
  }),

  userTeams: (userId: string) => ({
    queryKey: teamQueryKeys.userTeams(userId),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  }),

  search: (query: string, filters?: TeamSearchFilters) => ({
    queryKey: teamQueryKeys.search(query, filters),
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  }),
} as const;

// Prefetch utilities
export interface TeamPrefetchOptions {
  teamId?: string;
  userId?: string;
  filters?: TeamSearchFilters;
  withStats?: boolean;
  withMembers?: boolean;
}

export function getTeamPrefetchQueries(options: TeamPrefetchOptions) {
  const queries = [];

  // Always prefetch teams list
  queries.push({
    ...teamQueryOptions.list(options.filters),
  });

  // Prefetch specific team if teamId provided
  if (options.teamId) {
    queries.push({
      ...teamQueryOptions.detail(options.teamId),
    });

    if (options.withStats) {
      queries.push({
        ...teamQueryOptions.stats(options.teamId),
      });
    }
  }

  // Prefetch user teams if userId provided
  if (options.userId) {
    queries.push({
      ...teamQueryOptions.userTeams(options.userId),
    });
  }

  return queries;
}

// Query invalidation patterns
export const teamInvalidationPatterns = {
  // Invalidate all team-related queries
  all: () => ({ queryKey: teamQueryKeys.all }),

  // Invalidate team lists (when creating/deleting teams)
  lists: () => ({ queryKey: teamQueryKeys.lists() }),

  // Invalidate specific team (when updating team)
  team: (teamId: string) => ({ queryKey: teamQueryKeys.detail(teamId) }),

  // Invalidate team stats (when updating production data)
  stats: (teamId: string) => ({ queryKey: teamQueryKeys.stats(teamId) }),

  // Invalidate user teams (when user joins/leaves teams)
  userTeams: (userId: string) => ({ queryKey: teamQueryKeys.userTeams(userId) }),

  // Invalidate search results
  search: () => ({ queryKey: [...teamQueryKeys.all, 'search'] }),
} as const;

// Query mutation optimistic updates
export interface OptimisticTeamUpdate {
  teamId: string;
  updates: Partial<Team>;
}

export function getOptimisticTeamUpdate(update: OptimisticTeamUpdate) {
  return {
    queryKey: teamQueryKeys.detail(update.teamId),
    updater: (old: Team | undefined) => {
      if (!old) return undefined;
      return { ...old, ...update.updates, updatedAt: new Date() as any };
    },
  };
}

export function getOptimisticStatsUpdate(teamId: string, stats: Partial<TeamStats>) {
  return {
    queryKey: teamQueryKeys.stats(teamId),
    updater: (old: TeamStats | undefined) => {
      if (!old) return undefined;
      return { ...old, ...stats, lastUpdated: new Date() as any };
    },
  };
}

// Query data transformers
export function transformTeamWithDetails(
  team: Team,
  userProfiles: Record<string, UserProfile>,
  stats?: TeamStats
): TeamWithDetails {
  const representativeProfile = userProfiles[team.teamRepresentative] || null;
  const membersProfiles = team.teamMembers
    .map(memberId => userProfiles[memberId])
    .filter(Boolean);

  const onlineMembersCount = membersProfiles.filter(member => member.isOnline).length +
    (representativeProfile?.isOnline ? 1 : 0);

  return {
    ...team,
    representativeProfile,
    membersProfiles,
    stats,
    onlineMembersCount
  };
}

// Query error handlers
export const teamQueryErrorHandlers = {
  teamNotFound: (teamId: string) => new Error(`Team with ID ${teamId} not found`),
  unauthorized: () => new Error('You do not have permission to access this team'),
  networkError: () => new Error('Unable to connect to team service'),
  validationError: (message: string) => new Error(`Validation failed: ${message}`),
} as const;