/**
 * IndexedDB 存储：喂奶 / 尿布 / 睡觉
 * 启动时自动清理 7 天前的数据
 */
const DB_NAME = 'baby-feed-db';
const DB_VERSION = 1;
const RETENTION_DAYS = 7;

const STORES = {
  feeding: 'feeding',
  diaper: 'diaper',
  sleep: 'sleep',
};

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORES.feeding)) {
        const s = db.createObjectStore(STORES.feeding, { keyPath: 'id' });
        s.createIndex('at', 'at', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.diaper)) {
        const s = db.createObjectStore(STORES.diaper, { keyPath: 'id' });
        s.createIndex('at', 'at', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.sleep)) {
        const s = db.createObjectStore(STORES.sleep, { keyPath: 'id' });
        s.createIndex('startAt', 'startAt', { unique: false });
      }
    };
  });
  return dbPromise;
}

function tx(store, mode = 'readonly') {
  return openDB().then(
    (db) => db.transaction(store, mode).objectStore(store)
  );
}

function genId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function cutoffMs() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (RETENTION_DAYS - 1));
  return d.getTime();
}

async function purgeOld() {
  const cut = cutoffMs();
  for (const store of Object.values(STORES)) {
    const rows = await getAll(store);
    for (const v of rows) {
      const ts = store === STORES.sleep ? v.startAt : v.at;
      if (ts < cut) await remove(store, v.id);
    }
  }
}

function getAll(store) {
  return tx(store).then(
    (os) =>
      new Promise((resolve, reject) => {
        const req = os.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      })
  );
}

function put(store, record) {
  return tx(store, 'readwrite').then(
    (os) =>
      new Promise((resolve, reject) => {
        const req = os.put(record);
        req.onsuccess = () => resolve(record);
        req.onerror = () => reject(req.error);
      })
  );
}

function remove(store, id) {
  return tx(store, 'readwrite').then(
    (os) =>
      new Promise((resolve, reject) => {
        const req = os.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      })
  );
}

function getById(store, id) {
  return tx(store).then(
    (os) =>
      new Promise((resolve, reject) => {
        const req = os.get(id);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
  );
}

const BabyDB = {
  async init() {
    await openDB();
    await purgeOld();
  },

  async isEmpty() {
    const [f, d, s] = await Promise.all([
      getAll(STORES.feeding),
      getAll(STORES.diaper),
      getAll(STORES.sleep),
    ]);
    return f.length === 0 && d.length === 0 && s.length === 0;
  },

  async clearAll() {
    for (const store of Object.values(STORES)) {
      const rows = await getAll(store);
      for (const v of rows) await remove(store, v.id);
    }
  },

  async bulkImport({ feeding = [], diaper = [], sleep = [] }) {
    const db = await openDB();
    const batches = [
      [STORES.feeding, feeding],
      [STORES.diaper, diaper],
      [STORES.sleep, sleep],
    ];
    for (const [store, rows] of batches) {
      if (!rows.length) continue;
      await new Promise((resolve, reject) => {
        const t = db.transaction(store, 'readwrite');
        const os = t.objectStore(store);
        rows.forEach((r) => os.put(r));
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      });
    }
  },

  feeding: {
    async list() {
      const rows = await getAll(STORES.feeding);
      return rows.sort((a, b) => b.at - a.at);
    },
    async add({ at, amountMl, note = '' }) {
      return put(STORES.feeding, {
        id: genId(),
        at,
        amountMl: Number(amountMl),
        note,
      });
    },
    async update(id, data) {
      const old = await getById(STORES.feeding, id);
      if (!old) throw new Error('not found');
      return put(STORES.feeding, { ...old, ...data, id });
    },
    async remove(id) {
      return remove(STORES.feeding, id);
    },
    async get(id) {
      return getById(STORES.feeding, id);
    },
  },

  diaper: {
    async list() {
      const rows = await getAll(STORES.diaper);
      return rows.sort((a, b) => b.at - a.at);
    },
    async add({ at, type }) {
      return put(STORES.diaper, { id: genId(), at, type });
    },
    async update(id, data) {
      const old = await getById(STORES.diaper, id);
      if (!old) throw new Error('not found');
      return put(STORES.diaper, { ...old, ...data, id });
    },
    async remove(id) {
      return remove(STORES.diaper, id);
    },
    async get(id) {
      return getById(STORES.diaper, id);
    },
  },

  sleep: {
    async list() {
      const rows = await getAll(STORES.sleep);
      return rows.sort((a, b) => b.startAt - a.startAt);
    },
    async addStart({ startAt }) {
      return put(STORES.sleep, {
        id: genId(),
        startAt,
        endAt: null,
      });
    },
    async endOngoing(id, endAt) {
      const old = await getById(STORES.sleep, id);
      if (!old) throw new Error('not found');
      return put(STORES.sleep, { ...old, endAt });
    },
    async getOngoing() {
      const rows = await this.list();
      return rows.find((r) => r.endAt == null) || null;
    },
    async update(id, data) {
      const old = await getById(STORES.sleep, id);
      if (!old) throw new Error('not found');
      return put(STORES.sleep, { ...old, ...data, id });
    },
    async remove(id) {
      return remove(STORES.sleep, id);
    },
    async get(id) {
      return getById(STORES.sleep, id);
    },
  },
};
