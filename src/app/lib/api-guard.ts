import 'server-only';

import type { NextRequest } from 'next/server';
import type { UserType } from '../types/user.types';
import { getSession } from './get-session';
import { initializeFirebaseAdmin } from './firebase-admin';
import { ApiError, INTEGRATION_TIMEOUT_MS, isEmail, isRecord, withTimeout } from './integration-runtime';

// Canonical types and legacy admin aliases match types/user.types.ts and config/permissions-matrix.ts.
// Do not import the client permission store or consult cookie/request roles for authorization.
const roles: Record<string, UserType> = {
  admin: 'ADMIN',
  'general agents': 'ADMIN',
  generalagents: 'ADMIN',
  'domain expert tl': 'Domain Expert TL',
  'in-house team tl': 'In-House Team TL',
  'agent trainer tl': 'Agent Trainer TL',
  'domain expert': 'Domain Expert',
  'in-house team': 'In-House Team',
  'agent trainer': 'Agent Trainer',
};

export function requireSameOrigin(request: NextRequest) {
  // Fail closed even for CLI clients: they must supply Origin explicitly. Referer/forwarded
  // headers and an absent Origin are not proof that a request is non-browser traffic.
  if (request.headers.get('origin') !== (process.env.APP_ORIGIN || request.nextUrl.origin) ||
      request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new ApiError(403, 'INVALID_ORIGIN', 'A same-origin Origin header is required.');
  }
}

export async function requireApiUser(
  request: NextRequest,
  options: { admin?: boolean; mutating?: boolean } = {},
) {
  const session = await getSession();
  if (!session || session.isLoggedIn !== true || typeof session.userId !== 'string' ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(session.userId) || !isEmail(session.email) ||
      !Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now()) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to use this API.');
  }
  if (options.mutating) requireSameOrigin(request);

  let invitation: unknown;
  try {
    const snapshot = await withTimeout(
      initializeFirebaseAdmin().database().ref(`invitedUsers/${session.userId}`).get(),
      INTEGRATION_TIMEOUT_MS,
      new ApiError(503, 'AUTH_UNAVAILABLE', 'Authorization service is unavailable. Try again later.'),
    );
    invitation = snapshot.val();
  } catch {
    throw new ApiError(503, 'AUTH_UNAVAILABLE', 'Authorization service is unavailable. Try again later.');
  }

  if (!isRecord(invitation) || !isEmail(invitation.email) ||
      invitation.email.toLowerCase() !== session.email.toLowerCase() ||
      (invitation.status !== 'Invited' && invitation.status !== 'Joined') ||
      (invitation.access !== 'Forum' && invitation.access !== 'Trainee') ||
      invitation.enabled === false || invitation.disabled === true) {
    throw new ApiError(403, 'FORBIDDEN', 'Your invitation does not permit access to this API.');
  }

  const roleKey = typeof invitation.type === 'string' ? invitation.type.trim().toLowerCase() : '';
  const role = Object.hasOwn(roles, roleKey) ? roles[roleKey] : undefined;
  if (!role || (options.admin && (role !== 'ADMIN' || invitation.access !== 'Forum'))) {
    throw new ApiError(403, 'FORBIDDEN', 'This API requires an active Forum administrator.');
  }

  return { userId: session.userId, email: invitation.email, role, access: invitation.access };
}
