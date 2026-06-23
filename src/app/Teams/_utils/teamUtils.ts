import { Team, TeamWithDetails } from '../_types/team.types';

export function calculateTrend(current: number, previous: number | undefined): 'up' | 'down' | 'stable' {
  if (!previous) return 'stable';
  if (current > previous) return 'up';
  if (current < previous) return 'down';
  return 'stable';
}

export function calculateTrendValue(current: number, previous: number | undefined): string {
  if (!previous) return '';
  const diff = current - previous;
  const sign = diff > 0 ? '+' : '';
  return `${sign}${diff.toFixed(1)}`;
}

export function formatDate(timestamp: Date | string, format: 'short' | 'long' = 'short'): string {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);

  if (format === 'long') {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  });
}

export function calculateProductionRate(team: Team): number {
  return team.todayCurrentProduction || 0;
}

export function calculateAverageProductionRate(teams: Team[]): number {
  if (teams.length === 0) return 0;

  const total = teams.reduce((sum, team) => sum + calculateProductionRate(team), 0);
  return total / teams.length;
}

export function getTotalMembers(team: Team): number {
  return team.teamMembers.length + 1; // +1 for representative
}

export function sortTeamsByPerformance(teams: Team[], order: 'asc' | 'desc' = 'desc'): Team[] {
  return [...teams].sort((a, b) => {
    const aRate = calculateProductionRate(a);
    const bRate = calculateProductionRate(b);
    return order === 'desc' ? bRate - aRate : aRate - bRate;
  });
}

export function filterTeamsByProductionRate(
  teams: Team[],
  minRate: number,
  maxRate: number = Infinity
): Team[] {
  return teams.filter(team => {
    const rate = calculateProductionRate(team);
    return rate >= minRate && rate <= maxRate;
  });
}

export function getTeamPerformanceStatus(team: Team): 'high' | 'medium' | 'low' {
  const production = calculateProductionRate(team);
  const avgProduction = team.dailyAverageProduction || 0;

  if (production > avgProduction * 1.2) return 'high';
  if (production < avgProduction * 0.8) return 'low';
  return 'medium';
}

export function calculateTeamHealthScore(teamWithDetails: TeamWithDetails): number {
  let score = 0;

  // Activity factor (40% weight)
  if (teamWithDetails.isActive) {
    score += 40;
  }

  // Online members factor (30% weight)
  const totalMembers = getTotalMembers(teamWithDetails);
  const onlineRatio = totalMembers > 0 ? teamWithDetails.onlineMembersCount / totalMembers : 0;
  score += onlineRatio * 30;

  // Production factor (30% weight)
  const currentProduction = teamWithDetails.todayCurrentProduction || 0;
  const avgProduction = teamWithDetails.dailyAverageProduction || 0;

  if (avgProduction > 0) {
    const productionRatio = Math.min(currentProduction / avgProduction, 2); // Cap at 200%
    score += productionRatio * 15;
  }

  return Math.min(Math.round(score), 100);
}

export function getHealthScoreColor(score: number): string {
  if (score >= 80) return 'text-green-400';
  if (score >= 60) return 'text-yellow-400';
  if (score >= 40) return 'text-orange-400';
  return 'text-red-400';
}

export function getHealthScoreBadge(score: number): {
  color: string;
  bgColor: string;
  label: string;
} {
  if (score >= 80) return {
    color: 'text-green-300',
    bgColor: 'bg-green-600/20',
    label: 'Excellent'
  };
  if (score >= 60) return {
    color: 'text-yellow-300',
    bgColor: 'bg-yellow-600/20',
    label: 'Good'
  };
  if (score >= 40) return {
    color: 'text-orange-300',
    bgColor: 'bg-orange-600/20',
    label: 'Fair'
  };
  return {
    color: 'text-red-300',
    bgColor: 'bg-red-600/20',
    label: 'Needs Attention'
  };
}

export function generateTeamInsights(teams: Team[]): string[] {
  const insights: string[] = [];

  if (teams.length === 0) return insights;

  // Find top performer
  const topPerformer = teams.reduce((best, team) =>
    calculateProductionRate(team) > calculateProductionRate(best) ? team : best, teams[0]);
  insights.push(`${topPerformer.teamName} has the highest production rate`);

  // Active teams count
  const activeTeams = teams.filter(team => team.isActive);
  insights.push(`${activeTeams.length} out of ${teams.length} teams are currently active`);

  // Average team size
  const avgTeamSize = teams.reduce((sum, team) => sum + getTotalMembers(team), 0) / teams.length;
  insights.push(`Average team size is ${Math.round(avgTeamSize)} members`);

  // Teams with eval enabled
  const evalEnabledTeams = teams.filter(team => team.allowedTeamEvaluation);
  if (evalEnabledTeams.length > 0) {
    insights.push(`${evalEnabledTeams.length} teams have evaluation tracking enabled`);
  }

  return insights;
}

// Export team data to different formats
export function exportTeamData(teams: Team[], format: 'csv' | 'json' = 'csv'): string {
  if (format === 'json') {
    return JSON.stringify(teams, null, 2);
  }

  // CSV format
  const headers = [
    'Team Name',
    'Description',
    'Representative',
    'Members Count',
    'Active Status',
    'Today Production',
    'Avg Daily Production',
    'Evaluation Enabled',
    'Created Date'
  ];

  const rows = teams.map(team => [
    team.teamName,
    team.teamDescription,
    team.teamRepresentative,
    getTotalMembers(team),
    team.isActive ? 'Active' : 'Inactive',
    team.todayCurrentProduction || 0,
    team.dailyAverageProduction || 0,
    team.allowedTeamEvaluation ? 'Yes' : 'No',
    formatDate(team.createdAt.toDate(), 'long')
  ]);

  return [headers, ...rows].map(row => row.join(',')).join('\n');
}