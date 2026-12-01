'use strict';

const { Timestamp, FieldValue } = require('firebase-admin/firestore');
const clone = value => structuredClone(value);
const get = (root, path) => path.split('/').filter(Boolean).reduce((node, key) => node?.[key] ?? null, root);

function set(root, path, value) {
  if (!path) return clone(value ?? {});
  const result = clone(root);
  const keys = path.split('/');
  const ancestors = [];
  let node = result;
  for (const key of keys.slice(0, -1)) {
    if (!node[key] || typeof node[key] !== 'object') node[key] = {};
    ancestors.push([node, key]);
    node = node[key];
  }
  if (value === null) delete node[keys.at(-1)];
  else node[keys.at(-1)] = clone(value);
  for (const [parent, key] of ancestors.reverse()) {
    if (Object.keys(parent[key]).length === 0) delete parent[key];
  }
  return result;
}

class MemoryRtdb {
  constructor(root = {}) {
    this.root = clone(root);
    this.revision = 0;
    this.commits = [];
    this.callbackCalls = 0;
    this.failRootCommits = 0;
    this.failClaims = 0;
    this.dropRootAcks = 0;
    this.failReleases = false;
    this.uncached = false;
  }
  async read(path) { return clone(get(this.root, path)); }
  mutate(path, value) {
    this.root = set(this.root, path, value);
    this.revision++;
  }
  async transaction(path, reduce) {
    if (this.uncached) {
      this.callbackCalls++;
      if (reduce(null) === undefined) return { committed: false, value: null };
    }
    for (let attempt = 0; attempt < 100; attempt++) {
      const revision = this.revision;
      const before = clone(get(this.root, path));
      this.callbackCalls++;
      const proposed = reduce(before);
      if (proposed === undefined) return { committed: false, value: before };
      // Yield before compare-and-swap so concurrent workers really contend.
      await Promise.resolve();
      const hookName = path === '' ? 'beforeRootCommit' : 'beforeItemCommit';
      const hook = this[hookName];
      if (hook) {
        this[hookName] = undefined;
        await hook({ path, before, proposed });
      }
      if (revision !== this.revision) continue;
      if (path === '' && this.failRootCommits-- > 0) throw new Error('simulated atomic commit failure');
      if (path && proposed?._scheduler?.token && this.failClaims-- > 0) throw new Error('simulated claim failure');
      if (path && proposed?.processing === false && this.failReleases) throw new Error('simulated release failure');
      this.root = set(this.root, path, proposed);
      this.revision++;
      this.commits.push({ path, before, after: clone(proposed) });
      if (path === '' && this.dropRootAcks-- > 0) throw new Error('simulated lost acknowledgement after server commit');
      return { committed: true, value: clone(proposed) };
    }
    throw new Error('test transaction retry limit');
  }
}

function cloneFirestore(value) {
  if (value instanceof Timestamp || value instanceof FieldValue) return value;
  if (Array.isArray(value)) return value.map(cloneFirestore);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cloneFirestore(item)]));
  return value;
}

class MemoryFirestore {
  constructor(documents = {}, now = () => Date.now()) {
    this.documents = cloneFirestore(documents);
    this.versions = new Map();
    this.now = now;
    this.commits = [];
    this.queries = [];
    this.callbackCalls = 0;
    this.failIds = new Set();
  }
  mutate(id, value) {
    if (value === null) delete this.documents[id];
    else this.documents[id] = cloneFirestore(value);
    this.versions.set(id, (this.versions.get(id) ?? 0) + 1);
  }
  async listScheduled(afterId, limit) {
    this.queries.push({ afterId, limit });
    if (this.failQueryNumber === this.queries.length) throw new Error('simulated query failure');
    return Object.keys(this.documents).sort().filter(id => (!afterId || id > afterId) && this.documents[id].status === 'scheduled').slice(0, limit);
  }
  async transactPost(id, reduce) {
    for (let attempt = 0; attempt < 100; attempt++) {
      const version = this.versions.get(id) ?? 0;
      const before = cloneFirestore(this.documents[id] ?? null);
      this.callbackCalls++;
      const patch = reduce(before);
      await Promise.resolve();
      if (this.beforeCommit) {
        const hook = this.beforeCommit;
        this.beforeCommit = undefined;
        await hook({ id, before, patch });
      }
      if ((this.versions.get(id) ?? 0) !== version) continue;
      if (patch === undefined) return false;
      if (this.failIds.has(id)) throw new Error('simulated Firestore commit failure');
      if (!this.documents[id]) throw new Error('update cannot recreate a deleted document');
      const resolved = cloneFirestore(patch);
      if (resolved.publishedAt instanceof FieldValue) resolved.publishedAt = Timestamp.fromMillis(this.now());
      this.mutate(id, { ...this.documents[id], ...resolved });
      this.commits.push({ id, patch, before });
      if (this.dropNextAck) {
        this.dropNextAck = false;
        throw new Error('simulated lost Firestore acknowledgement');
      }
      return true;
    }
    throw new Error('test transaction retry limit');
  }
}

module.exports = { MemoryRtdb, MemoryFirestore, get };
