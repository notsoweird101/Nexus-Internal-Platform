import { getCache, setCache } from '@/app/utils/cacheManager';
import { ref, get, onValue, off } from 'firebase/database';
import { database } from '@/app/utils/init-firebase';

interface ForumUserData {
  uid: string;
  email: string;
  name: string;
  type: string;
  project: string;
}

export class ForumUserService {
  private static ALL_KEY = 'forum-users';
  private static TS_KEY  = 'forum-users-ts';
  private static TTL     = 5 * 60 * 1000;

  /* -------------------------------------------------- */
  static async getAllUsers(): Promise<Record<string, any>> {
    const cached = await getCache(this.ALL_KEY);
    const ts     = await getCache(this.TS_KEY) ?? 0;
    if (cached && Date.now() - ts < this.TTL) return cached;

    const snap = await get(ref(database, 'invitedUsers'));
    const data = snap.exists() ? snap.val() : {};
    await setCache(this.ALL_KEY, data);
    await setCache(this.TS_KEY, Date.now());
    return data;
  }

  static async getUserData(uid: string): Promise<ForumUserData | null> {
    if (!uid) return null;
    const key = `forum-user-${uid}`;
    const cached = await getCache(key);
    if (cached) return cached;

    const all = await this.getAllUsers();
    if (!all[uid]) return null;

    const user: ForumUserData = { uid, ...all[uid] };
    await setCache(key, user);
    return user;
  }

  static async checkUserPermission(uid: string, perm: string): Promise<boolean> {
    const data = await this.getUserData(uid);
    if (!data) return false;
    const role = (data.type ?? '').toUpperCase();
    switch (perm.toLowerCase()) {
      case 'admin': return role === 'ADMIN';
      case 'create_category':
      case 'create_forum':
      case 'delete_any_post':
        return role === 'ADMIN';
      case 'create_private_post':
      case 'moderate_post':
      case 'receive_report_notifications':
        return ['ADMIN','DOMAIN EXPERT TL','IN-HOUSE TEAM TL','GENERAL AGENTS'].includes(role);
      default: return false;
    }
  }

  /* Real-time subscription (optional) */
  static subscribe(cb: (u: Record<string, any>) => void): () => void {
    const refUsers = ref(database, 'invitedUsers');
    const handler = onValue(refUsers, async s => {
      const val = s.val() ?? {};
      await setCache(this.ALL_KEY, val);
      await setCache(this.TS_KEY, Date.now());
      cb(val);
    });
    return () => off(refUsers, 'value', handler);
  }
}
