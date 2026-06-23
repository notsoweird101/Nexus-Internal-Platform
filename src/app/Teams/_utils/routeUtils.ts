// Team route utilities
export function parseTeamRoute(segments: string[]): {
  teamId?: string;
  action?: string;
  subAction?: string;
} {
  const [teamId, action, subAction] = segments;

  return {
    teamId,
    action,
    subAction,
  };
}

export function buildTeamRoute(teamId?: string, action?: string, subAction?: string): string {
  const parts = ['/teams'];
  if (teamId) parts.push(teamId);
  if (action) parts.push(action);
  if (subAction) parts.push(subAction);
  return parts.join('/');
}

export function buildTeamEvalRoute(teamId: string, evalType?: string, category?: string): string {
  const parts = ['/teams', teamId, 'evaluation'];
  if (evalType) parts.push(evalType);
  if (category) parts.push(category);
  return parts.join('/');
}

export function formatTeamName(teamName: string): string {
  return teamName
    .replace(/-/g, ' ')
    .replace(/([A-Z])/g, ' $1')
    .replace(/\b\w/g, l => l.toUpperCase())
    .trim();
}

export function slugifyTeamName(teamName: string): string {
  return teamName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getTeamTabFromRoute(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean);
  const teamIndex = segments.indexOf('teams');

  if (teamIndex !== -1 && segments.length > teamIndex + 2) {
    return segments[teamIndex + 2]; // The tab after /teams/[teamId]/
  }

  return 'overview';
}

export function isTeamRoute(pathname: string): boolean {
  return pathname.startsWith('/teams');
}

export function isTeamDetailRoute(pathname: string): boolean {
  const segments = pathname.split('/').filter(Boolean);
  return segments[0] === 'teams' && segments.length >= 2 && segments[1] !== 'create';
}