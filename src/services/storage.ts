import { AppSettings, PlaylistRecord, TrackRecord } from '../models/types';
import {
  CURRENT_SCHEMA_VERSION,
  PLAYLISTS_KEY,
  SETTINGS_KEY,
  TRACKS_KEY,
} from '../models/migration';

const DB_NAME = 'TikTokAudioDB';
const BLOB_STORE = 'audio_blobs';
const LEGACY_TRACKS_STORE = 'tracks';
const LEGACY_CATS_STORE = 'categories';

let dbInstance: IDBDatabase | null = null;

function openAudioDB(): Promise<IDBDatabase> {
  if (dbInstance) return Promise.resolve(dbInstance);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 3);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(LEGACY_TRACKS_STORE)) {
        db.createObjectStore(LEGACY_TRACKS_STORE, { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains(LEGACY_CATS_STORE)) {
        db.createObjectStore(LEGACY_CATS_STORE, { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = (e) => {
      dbInstance = (e.target as IDBOpenDBRequest).result;
      resolve(dbInstance);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioBlob(trackId: string, blob: Blob): Promise<void> {
  const db = await openAudioDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readwrite');
    const req = tx.objectStore(BLOB_STORE).put({ id: trackId, blob, updatedAt: Date.now() });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getAudioBlob(trackId: string): Promise<Blob | null> {
  const db = await openAudioDB();
  // 1. Thử lấy từ store mới (id dạng string)
  const fromNew = await new Promise<Blob | null>((resolve) => {
    const tx = db.transaction(BLOB_STORE, 'readonly');
    const req = tx.objectStore(BLOB_STORE).get(trackId);
    req.onsuccess = () => resolve(req.result?.blob || null);
    req.onerror = () => resolve(null);
  });
  if (fromNew) return fromNew;

  // 2. Fallback: nếu là bản ghi migrate từ bản cũ (trk_<numericId>), đọc từ store tracks cũ
  if (trackId.startsWith('trk_') && db.objectStoreNames.contains(LEGACY_TRACKS_STORE)) {
    const numericId = Number(trackId.slice(4));
    if (Number.isFinite(numericId)) {
      const legacyBlob = await new Promise<Blob | null>((resolve) => {
        const tx = db.transaction(LEGACY_TRACKS_STORE, 'readonly');
        const req = tx.objectStore(LEGACY_TRACKS_STORE).get(numericId);
        req.onsuccess = () => resolve(req.result?.blob || null);
        req.onerror = () => resolve(null);
      });
      if (legacyBlob) {
        // Cache sang store mới để lần sau đọc nhanh hơn
        await saveAudioBlob(trackId, legacyBlob).catch(() => {});
        return legacyBlob;
      }
    }
  }
  return null;
}

export async function deleteAudioBlob(trackId: string): Promise<void> {
  const db = await openAudioDB();
  await new Promise<void>((resolve) => {
    const tx = db.transaction(BLOB_STORE, 'readwrite');
    tx.objectStore(BLOB_STORE).delete(trackId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export function loadTracksLocal(): TrackRecord[] {
  try {
    const raw = localStorage.getItem(TRACKS_KEY);
    return raw ? (JSON.parse(raw) as TrackRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveTracksLocal(tracks: TrackRecord[]): void {
  localStorage.setItem(TRACKS_KEY, JSON.stringify(tracks));
}

export function loadPlaylistsLocal(): PlaylistRecord[] {
  try {
    const raw = localStorage.getItem(PLAYLISTS_KEY);
    return raw ? (JSON.parse(raw) as PlaylistRecord[]) : [];
  } catch {
    return [];
  }
}

export function savePlaylistsLocal(playlists: PlaylistRecord[]): void {
  localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists));
}

export function loadSettingsLocal(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw) as AppSettings;
  } catch {}
  return {
    theme: 'dark',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: Date.now(),
  };
}

export function saveSettingsLocal(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function requestPersistentStorage(): Promise<void> {
  if (navigator.storage && navigator.storage.persist) {
    try {
      await navigator.storage.persist();
    } catch {}
  }
}
