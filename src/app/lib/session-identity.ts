import 'server-only';
import { initializeFirebaseAdmin } from './firebase-admin';
import { activeInvitation, canonicalRole, validApplicationId } from './auth-policy';
import { SessionData, SESSION_TTL_SECONDS } from './session-config';

export class IdentityError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function syncClaims(uid: string, identity: SessionData | null) {
  const auth = initializeFirebaseAdmin().auth();
  const user = await auth.getUser(uid);
  const existing = user.customClaims || {};
  const desired = {
    nexusUserId: identity?.userId || '', nexusRole: identity?.userType || '',
    nexusAccess: identity?.access || '', nexusEnabled: Boolean(identity),
  };
  if (Object.entries(desired).some(([key, value]) => existing[key] !== value)) {
    await auth.setCustomUserClaims(uid, { ...existing, ...desired });
  }
}

function identityFromRecord(userId: string, uid: string, record: any, expiresAt: number): SessionData {
  return {
    firebaseUid: uid, userId, userType: canonicalRole(record.type)!,
    email: record.email.toLowerCase(), name: String(record.name || '').slice(0, 120),
    photoURL: String(record.profileImage || '').slice(0, 2048), access: record.access,
    isLoggedIn: true, expiresAt,
  };
}

export async function createIdentity(idToken: string): Promise<SessionData> {
  const admin = initializeFirebaseAdmin();
  let decoded;
  try { decoded = await admin.auth().verifyIdToken(idToken, true); }
  catch { throw new IdentityError(401, 'The Firebase sign-in token is invalid or expired.'); }
  if (!decoded.email || decoded.email_verified !== true) {
    throw new IdentityError(403, 'A verified invited email address is required.');
  }

  const email = decoded.email.toLowerCase();
  const result = await admin.database().ref('invitedUsers').orderByChild('email').equalTo(email).get();
  const entries = Object.entries(result.val() || {});
  if (entries.length !== 1) {
    await syncClaims(decoded.uid, null);
    throw new IdentityError(403, 'No unique active invitation exists for this email. Contact an administrator.');
  }
  const [userId, value] = entries[0];
  if (!validApplicationId(userId) || !activeInvitation(value, email, decoded.uid)) {
    await syncClaims(decoded.uid, null);
    throw new IdentityError(403, 'This invitation is inactive or bound to another account.');
  }

  // Atomic first-sign-in binding. Only the Admin SDK may set identity, role,
  // join status, and join date; none are accepted from the browser request.
  const bound = await admin.database().ref(`invitedUsers/${userId}`).transaction(record => {
    // RTDB invokes the reducer first with its local cache, which may be null
    // after an indexed query. Propose a no-op null, not an abort: the server CAS
    // supplies the actual record on retry. Never resurrect a deleted invitation.
    if (record === null) return null;
    if (!activeInvitation(record, email, decoded.uid)) return;
    return {
      ...record, firebaseUid: decoded.uid, status: 'Joined',
      joiningdate: record.joiningdate && record.joiningdate !== '-' ? record.joiningdate : new Date().toISOString().slice(0, 10),
      lastSeen: Date.now(),
    };
  });
  if (!bound.committed || !activeInvitation(bound.snapshot.val(), email, decoded.uid)) {
    throw new IdentityError(403, 'The invitation changed during sign in. Try again.');
  }
  const identity = identityFromRecord(userId, decoded.uid, bound.snapshot.val(), Date.now() + SESSION_TTL_SECONDS * 1000);
  await syncClaims(decoded.uid, identity);
  return identity;
}

export async function refreshIdentity(session: SessionData): Promise<SessionData | null> {
  if (!session.isLoggedIn || !session.firebaseUid || !validApplicationId(session.userId)
    || !Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now()) return null;
  const admin = initializeFirebaseAdmin();
  const [snapshot, user] = await Promise.all([
    admin.database().ref(`invitedUsers/${session.userId}`).get(),
    admin.auth().getUser(session.firebaseUid),
  ]);
  const record = snapshot.val();
  if (user.disabled || !user.emailVerified || user.email?.toLowerCase() !== session.email
    || !activeInvitation(record, session.email, session.firebaseUid)) {
    await syncClaims(session.firebaseUid, null);
    return null;
  }
  const identity = identityFromRecord(session.userId, session.firebaseUid, record, session.expiresAt);
  await syncClaims(session.firebaseUid, identity);
  return identity;
}
