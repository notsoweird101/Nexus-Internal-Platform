// /utils/cacheManager.ts - COMPLETE ENHANCED VERSION
import { openDB } from 'idb';

const DB_NAME = 'firebase-cache';
const STORE_NAME = 'cacheStore';
const DEFAULT_TTL = 10 * 60 * 1000; // 10 minutes

async function getDB() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME);
        // ✅ Add index for faster queries
        store.createIndex('timestamp', 'timestamp');
      }
    },
  });
}

export async function getCache(path: string): Promise<any | null> {
  try {
    const db = await getDB();
    const entry = await db.get(STORE_NAME, path);

    if (!entry) return null;

    const isExpired = Date.now() - entry.timestamp > (entry.ttl || DEFAULT_TTL);
    if (isExpired) {
      // Auto-cleanup expired entries
      await db.delete(STORE_NAME, path);
      return null;
    }
    
    console.log('🎯 CACHE HIT:', path.slice(-10));
    return entry.data;
  } catch (error) {
    console.warn('⚠️ Cache read error:', error);
    return null;
  }
}


export async function setCache(path: string, data: any, customTTL?: number): Promise<void> {
  try {
    const db = await getDB();
    await db.put(STORE_NAME, { 
      data, 
      timestamp: Date.now(),
      ttl: customTTL || DEFAULT_TTL 
    }, path);
    console.log('💾 CACHE SET:', path.slice(-10));
  } catch (error) {
    console.warn('⚠️ Cache write error:', error);
  }
}

export async function invalidateCache(path: string): Promise<void> {
  try {
    const db = await getDB();
    await db.delete(STORE_NAME, path);
    console.log('🗑️ CACHE INVALIDATED:', path.slice(-10));
  } catch (error) {
    console.warn('⚠️ Cache invalidation error:', error);
  }
}

export async function clearAllCache(): Promise<void> {
  try {
    const db = await getDB();
    await db.clear(STORE_NAME);
    console.log('🧹 ALL CACHE CLEARED');
  } catch (error) {
    console.warn('⚠️ Cache clear error:', error);
  }
}

// ✅ NEW: Cache-first fetch with fallback
export async function getCacheWithFallback(path: string, fetchFn: () => Promise<any>): Promise<any> {
  // Try cache first
  const cached = await getCache(path);
  if (cached) {
    console.log('🎯 CACHE HIT:', path.slice(-10));
    return cached;
  }
  
  // Fetch fresh data and cache it
  try {
    console.log('📡 CACHE MISS: Fetching fresh data for', path.slice(-10));
    const fresh = await fetchFn();
    await setCache(path, fresh);
    return fresh;
  } catch (error) {
    console.warn('⚠️ Fetch failed, no fallback available');
    throw error;
  }
}

// ✅ NEW: Batch operations for better performance
export async function setBatchCache(entries: { path: string, data: any, ttl?: number }[]): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    
    await Promise.all(entries.map(entry => 
      tx.store.put({
        data: entry.data,
        timestamp: Date.now(),
        ttl: entry.ttl || DEFAULT_TTL
      }, entry.path)
    ));
    
    await tx.done;
    console.log('💾 BATCH CACHE SET:', entries.length, 'entries');
  } catch (error) {
    console.warn('⚠️ Batch cache error:', error);
  }
}

// ✅ NEW: Smart cache cleanup
export async function cleanupExpiredCache(): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const index = tx.store.index('timestamp');
    
    const cutoff = Date.now() - (24 * 60 * 60 * 1000); // 24 hours ago
    const range = IDBKeyRange.upperBound(cutoff);
    
    for await (const cursor of index.iterate(range)) {
      await cursor.delete();
    }
    
    await tx.done;
    console.log('🧹 CACHE: Cleaned up expired entries');
  } catch (error) {
    console.warn('⚠️ Cache cleanup error:', error);
  }
}

export async function invalidateCacheByPrefix(prefix: string): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const keys = await store.getAllKeys();
    
    for (const key of keys) {
      if (typeof key === 'string' && key.startsWith(prefix)) {
        await store.delete(key);
        console.log('🗑️ CACHE: Invalidated by prefix:', key.slice(-10));
      }
    }
    
    await tx.done;
    console.log('🗑️ CACHE: Prefix invalidation completed for:', prefix);
  } catch (error) {
    console.warn('⚠️ Cache prefix invalidation error:', error);
  }
}

// Add to your exports


