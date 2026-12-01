// Pure policy helpers, shared by session handling and regression tests.
const roleAliases: Record<string, string> = {
  admin: 'ADMIN', 'general agents': 'ADMIN', generalagents: 'ADMIN',
  'domain expert tl': 'Domain Expert TL', 'in-house team tl': 'In-House Team TL',
  'agent trainer tl': 'Agent Trainer TL', 'domain expert': 'Domain Expert',
  'in-house team': 'In-House Team', 'agent trainer': 'Agent Trainer',
};

export function canonicalRole(value: unknown): string | null {
  const key = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return Object.hasOwn(roleAliases, key) ? roleAliases[key] : null;
}

export function activeInvitation(record: any, email: string, uid: string): boolean {
  return Boolean(record && typeof record.email === 'string' && email && uid
    && record.email.toLowerCase() === email.toLowerCase()
    && ['Invited', 'Joined'].includes(record.status)
    && ['Forum', 'Trainee'].includes(record.access)
    && record.enabled !== false && record.disabled !== true
    && canonicalRole(record.type)
    && (!record.firebaseUid || record.firebaseUid === uid));
}

export function validApplicationId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

export function sameOrigin(origin: string | null, expected: string, fetchSite: string | null): boolean {
  return origin === expected && fetchSite !== 'cross-site';
}
