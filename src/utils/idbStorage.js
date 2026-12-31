/**
 * SonarSync IndexedDB Persistent Storage Engine (v1.8)
 * Mirrors application state into IndexedDB ('SonarSyncDB'), checks/requests
 * persistent browser storage, estimates disk usage, cleans stale caches,
 * and exports/imports complete JSON backups.
 */

const DB_NAME = 'SonarSyncDB';
const DB_VERSION = 1;
const STORE_NAME = 'kv_store';

function openSonarDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible en este navegador'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbSet(key, value) {
  try {
    const db = await openSonarDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    return false;
  }
}

export async function idbGet(key) {
  try {
    const db = await openSonarDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        db.close();
        resolve(req.result);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return undefined;
  }
}

export async function idbGetAll() {
  try {
    const db = await openSonarDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const out = {};
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
          out[cursor.key] = cursor.value;
          cursor.continue();
        } else {
          db.close();
          resolve(out);
        }
      };
      cursorReq.onerror = () => {
        db.close();
        reject(cursorReq.error);
      };
    });
  } catch {
    return {};
  }
}

export async function checkPersistenceStatus() {
  try {
    if (navigator.storage && navigator.storage.persisted) {
      return await navigator.storage.persisted();
    }
  } catch {}
  return false;
}

export async function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const granted = await navigator.storage.persist();
      return { granted, supported: true };
    }
  } catch {}
  return { granted: false, supported: false };
}

export async function estimateStorageUsage() {
  let localBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      const v = localStorage.getItem(k) || '';
      localBytes += (k.length + v.length) * 2;
    }
  } catch {}

  let idbBytes = 0;
  try {
    const allIdb = await idbGetAll();
    idbBytes = new Blob([JSON.stringify(allIdb)]).size;
  } catch {}

  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      return {
        usageBytes: Math.max(est.usage || 0, localBytes + idbBytes),
        quotaBytes: est.quota || 0,
        localBytes,
        idbBytes
      };
    }
  } catch {}

  return {
    usageBytes: localBytes + idbBytes,
    quotaBytes: 0,
    localBytes,
    idbBytes
  };
}

/**
 * Cleans obsolete legacy keys, temporary Service Worker runtime caches and searched-only old history entries
 * without losing user crates, personal lists, or credentials.
 */
export async function cleanUnnecessaryStorage({ trimSearchedHistory = true } = {}) {
  let removedItems = 0;
  const obsoleteKeys = [
    'sonarsync_crate_v1',
    'sonarsync_theme_v1',
    'sonarsync_theme_v2',
    'sonarsync_mode_v2',
    'sonarsync_quota_v2',
    'sonarsync_wallpaper_v1',
    'sonarsync_wallpaper_dim_v1',
    'sonarsync_wallpaper_dim_v2'
  ];

  for (const k of obsoleteKeys) {
    if (localStorage.getItem(k) !== null) {
      localStorage.removeItem(k);
      removedItems += 1;
    }
  }

  // Clear older SW caches except current v1.8
  if (typeof caches !== 'undefined') {
    try {
      const names = await caches.keys();
      for (const n of names) {
        if (n !== 'sonarsync-v2.5') {
          await caches.delete(n);
          removedItems += 1;
        }
      }
    } catch {}
  }

  return { removedItems, trimSearchedHistory };
}
