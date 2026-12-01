import { Database } from 'firebase-admin/database';
import { FieldPath, Firestore } from 'firebase-admin/firestore';
import { FirestoreStore } from './firestore';
import { RtdbStore } from './rtdb';

export function adminRtdbStore(database: Database): RtdbStore {
  return {
    async read(path) {
      return (await database.ref(path || '/').get()).val();
    },
    async transaction(path, reduce) {
      // RTDB's SDK rejects ref(''); the worker uses '' to mean a root CAS.
      const result = await database.ref(path || '/').transaction(reduce, undefined, false);
      return { committed: result.committed, value: result.snapshot.val() };
    },
  };
}

export function adminFirestoreStore(firestore: Firestore): FirestoreStore {
  return {
    async listScheduled(afterId, limit) {
      let query = firestore.collection('postshift')
        .where('status', '==', 'scheduled')
        .orderBy(FieldPath.documentId())
        .limit(limit);
      if (afterId !== undefined) query = query.startAfter(afterId);
      return (await query.get()).docs.map(document => document.id);
    },
    async transactPost(id, reduce) {
      const reference = firestore.collection('postshift').doc(id);
      return firestore.runTransaction(async transaction => {
        const snapshot = await transaction.get(reference);
        const patch = reduce(snapshot.exists ? snapshot.data() : null);
        if (patch === undefined) return false;
        transaction.update(reference, patch);
        return true;
      });
    },
  };
}
