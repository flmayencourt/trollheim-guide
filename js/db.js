// Couche IndexedDB pour Trollheim Guide

const DB_NAME = 'TrollheimGuideDB';
const DB_VERSION = 1;

let dbInstance = null;

export function openDB() {
  if (dbInstance) return Promise.resolve(dbInstance);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('questions_history')) {
        const s = db.createObjectStore('questions_history', { keyPath: 'id', autoIncrement: true });
        s.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!db.objectStoreNames.contains('knowledge_base')) {
        const s = db.createObjectStore('knowledge_base', { keyPath: 'id', autoIncrement: true });
        s.createIndex('topic', 'topic', { unique: true });
        s.createIndex('category', 'category', { unique: false });
      }
      if (!db.objectStoreNames.contains('patch_notes')) {
        const s = db.createObjectStore('patch_notes', { keyPath: 'id', autoIncrement: true });
        s.createIndex('version', 'version', { unique: false });
      }
      if (!db.objectStoreNames.contains('map_snapshots')) {
        const s = db.createObjectStore('map_snapshots', { keyPath: 'id', autoIncrement: true });
        s.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
    req.onsuccess = (e) => {
      dbInstance = e.target.result;
      resolve(dbInstance);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

async function getAll(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function addItem(storeName, item) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).add(item);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putItem(storeName, item) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).put(item);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function deleteItem(storeName, id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// --- Questions History ---
export async function getQuestionsHistory() {
  const items = await getAll('questions_history');
  return items.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

export async function saveQuestion(question, answer, tags = []) {
  return addItem('questions_history', {
    timestamp: new Date().toISOString(),
    question,
    answer,
    tags
  });
}

export async function deleteQuestion(id) {
  return deleteItem('questions_history', id);
}

// --- Knowledge Base (alimentée automatiquement par Gemini) ---
export async function getKnowledgeBase() {
  const items = await getAll('knowledge_base');
  return items.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
}

export async function upsertKnowledge({ topic, category = 'mecanique', content, version_tag = 'test', status = 'decouvert', ingredients = [] }) {
  if (!topic || !content) return null;
  const db = await openDB();
  const normalizedTopic = topic.trim();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('knowledge_base', 'readwrite');
    const store = tx.objectStore('knowledge_base');
    const idx = store.index('topic');
    const req = idx.get(normalizedTopic);
    req.onsuccess = () => {
      const existing = req.result;
      const record = {
        ...(existing ? { id: existing.id } : {}),
        topic: normalizedTopic,
        category: ['ressource', 'recette', 'biome', 'mecanique'].includes(category) ? category : 'mecanique',
        content: content.trim(),
        version_tag: version_tag || (existing?.version_tag ?? 'test'),
        status: status || (existing?.status ?? 'decouvert'),
        ingredients: Array.isArray(ingredients) && ingredients.length > 0 ? ingredients : (existing?.ingredients || []),
        updated_at: new Date().toISOString()
      };
      const putReq = store.put(record);
      putReq.onsuccess = () => resolve(record);
      putReq.onerror = () => reject(putReq.error);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteKnowledge(id) {
  return deleteItem('knowledge_base', id);
}

// --- Patch Notes ---
export async function getPatchNotes() {
  const items = await getAll('patch_notes');
  return items.sort((a, b) => new Date(b.date) - new Date(a.date));
}

export async function savePatchNote(patch) {
  return addItem('patch_notes', {
    date: new Date().toISOString(),
    ...patch
  });
}

// --- Map Snapshots ---
export async function getMapSnapshots() {
  const items = await getAll('map_snapshots');
  return items.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

export async function saveMapSnapshot(snapshot) {
  return addItem('map_snapshots', {
    timestamp: new Date().toISOString(),
    ...snapshot
  });
}

export async function deleteMapSnapshot(id) {
  return deleteItem('map_snapshots', id);
}

// --- Export / Import JSON ---
export async function exportDatabase() {
  const [questions_history, knowledge_base, patch_notes, map_snapshots] = await Promise.all([
    getAll('questions_history'),
    getAll('knowledge_base'),
    getAll('patch_notes'),
    getAll('map_snapshots')
  ]);
  return {
    exported_at: new Date().toISOString(),
    app: 'trollheim-guide',
    data: { questions_history, knowledge_base, patch_notes, map_snapshots }
  };
}

export async function importDatabase(payload) {
  if (!payload || !payload.data) throw new Error('Format JSON invalide.');
  const db = await openDB();
  const stores = ['questions_history', 'knowledge_base', 'patch_notes', 'map_snapshots'];
  for (const name of stores) {
    const items = payload.data[name] || [];
    if (!Array.isArray(items)) continue;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(name, 'readwrite');
      const store = tx.objectStore(name);
      store.clear();
      for (const item of items) store.put(item);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
}

export async function clearAllStores() {
  const db = await openDB();
  const stores = ['questions_history', 'knowledge_base', 'patch_notes', 'map_snapshots'];
  for (const name of stores) {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(name, 'readwrite');
      tx.objectStore(name).clear();
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
}
