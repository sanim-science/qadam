// Профиль ребёнка, фото мест, записи голоса и истории хранятся только на этом устройстве — в IndexedDB.

const DB_NAME = 'qadam';
const STORE = 'kv';
let dbPromise = null;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function run(mode, fn) {
  return open().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

export const idbGet = key => run('readonly', s => s.get(key));
export const idbSet = (key, value) => run('readwrite', s => s.put(value, key));
export const idbDel = key => run('readwrite', s => s.delete(key));
