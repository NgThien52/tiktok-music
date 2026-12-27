import { AppSettings, PlaylistRecord, TrackRecord } from './types';

export const CURRENT_SCHEMA_VERSION = 2;
export const SETTINGS_KEY = 'tt_app_settings';
export const TRACKS_KEY = 'tt_tracks_v2';
export const PLAYLISTS_KEY = 'tt_playlists_v2';

const LEGACY_DB_NAME = 'TikTokAudioDB';
const LEGACY_STORE_TRACKS = 'tracks';
const LEGACY_STORE_CATS = 'categories';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function readLegacyIndexedDB(): Promise<{ tracks: any[]; categories: any[] }> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve({ tracks: [], categories: [] });
      return;
    }
    try {
      const req = indexedDB.open(LEGACY_DB_NAME, 2);
      req.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(LEGACY_STORE_TRACKS)) {
          db.createObjectStore(LEGACY_STORE_TRACKS, { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(LEGACY_STORE_CATS)) {
          db.createObjectStore(LEGACY_STORE_CATS, { keyPath: 'id', autoIncrement: true });
        }
      };
      req.onsuccess = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        const tracks: any[] = [];
        const categories: any[] = [];
        const stores: string[] = [];
        if (db.objectStoreNames.contains(LEGACY_STORE_TRACKS)) stores.push(LEGACY_STORE_TRACKS);
        if (db.objectStoreNames.contains(LEGACY_STORE_CATS)) stores.push(LEGACY_STORE_CATS);
        if (stores.length === 0) {
          db.close();
          resolve({ tracks, categories });
          return;
        }
        const tx = db.transaction(stores, 'readonly');
        if (stores.includes(LEGACY_STORE_TRACKS)) {
          tx.objectStore(LEGACY_STORE_TRACKS).getAll().onsuccess = (ev) => {
            tracks.push(...((ev.target as IDBRequest).result || []));
          };
        }
        if (stores.includes(LEGACY_STORE_CATS)) {
          tx.objectStore(LEGACY_STORE_CATS).getAll().onsuccess = (ev) => {
            categories.push(...((ev.target as IDBRequest).result || []));
          };
        }
        tx.oncomplete = () => {
          db.close();
          resolve({ tracks, categories });
        };
        tx.onerror = () => {
          db.close();
          resolve({ tracks: [], categories: [] });
        };
      };
      req.onerror = () => resolve({ tracks: [], categories: [] });
    } catch {
      resolve({ tracks: [], categories: [] });
    }
  });
}

export async function migrateLocalData(): Promise<{
  settings: AppSettings;
  tracks: TrackRecord[];
  playlists: PlaylistRecord[];
}> {
  const now = Date.now();
  const savedSettings = readJson<Partial<AppSettings>>(SETTINGS_KEY, {});
  const currentTracks = readJson<TrackRecord[]>(TRACKS_KEY, []);
  const currentPlaylists = readJson<PlaylistRecord[]>(PLAYLISTS_KEY, []);

  // Chuẩn hóa bản ghi nếu thiếu updatedAt hoặc sai định dạng
  const normalizedTracks: TrackRecord[] = currentTracks.map((t, idx) => ({
    id: String(t.id || `trk_legacy_${idx}_${now}`),
    title: t.title || 'Không rõ tiêu đề',
    author: t.author || 'TikTok',
    sourceUrl: t.sourceUrl || '',
    audioUrl: t.audioUrl || '',
    coverUrl: t.coverUrl || '',
    durationSec: typeof t.durationSec === 'number' ? t.durationSec : 0,
    playlistIds: Array.isArray(t.playlistIds) ? t.playlistIds.map(String) : [],
    sortOrder: typeof t.sortOrder === 'number' ? t.sortOrder : idx,
    createdAt: typeof t.createdAt === 'number' ? t.createdAt : now,
    updatedAt: typeof t.updatedAt === 'number' ? t.updatedAt : now,
    deleted: Boolean(t.deleted),
    hasLocalBlob: t.hasLocalBlob ?? true,
  }));

  const normalizedPlaylists: PlaylistRecord[] = currentPlaylists.map((p, idx) => ({
    id: String(p.id || `cat_legacy_${idx}_${now}`),
    name: p.name || 'Mục nhạc',
    trackIds: Array.isArray(p.trackIds) ? p.trackIds.map(String) : [],
    updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : now,
    deleted: Boolean(p.deleted),
  }));

  const schemaVersion = typeof savedSettings.schemaVersion === 'number' ? savedSettings.schemaVersion : 1;

  if (schemaVersion < CURRENT_SCHEMA_VERSION) {
    const legacy = await readLegacyIndexedDB();
    const trackMap = new Map(normalizedTracks.map((t) => [t.id, t]));
    const playlistMap = new Map(normalizedPlaylists.map((p) => [p.id, p]));

    for (const cat of legacy.categories) {
      const pid = `cat_${cat.id}`;
      if (!playlistMap.has(pid)) {
        playlistMap.set(pid, {
          id: pid,
          name: cat.name || 'Mục nhạc',
          trackIds: [],
          updatedAt: now,
          deleted: false,
        });
      }
    }

    for (const t of legacy.tracks) {
      const tid = `trk_${t.id}`;
      const pid = t.categoryId ? `cat_${t.categoryId}` : null;
      if (!trackMap.has(tid)) {
        trackMap.set(tid, {
          id: tid,
          title: t.title || 'Nhạc TikTok',
          author: t.author || 'TikTok Creator',
          sourceUrl: t.sourceUrl || '',
          audioUrl: t.audioUrl || '',
          coverUrl: t.cover || '',
          durationSec: 0,
          playlistIds: pid ? [pid] : [],
          sortOrder: typeof t.sortOrder === 'number' ? t.sortOrder : undefined,
          createdAt: typeof t.createdAt === 'number' ? t.createdAt : now,
          updatedAt: typeof t.updatedAt === 'number' ? t.updatedAt : (t.createdAt || now),
          deleted: false,
          hasLocalBlob: Boolean(t.blob),
        });
      }
      if (pid && playlistMap.has(pid)) {
        const pl = playlistMap.get(pid)!;
        if (!pl.trackIds.includes(tid)) {
          pl.trackIds.push(tid);
        }
      }
    }

    const migratedTracks = Array.from(trackMap.values());
    const migratedPlaylists = Array.from(playlistMap.values());
    localStorage.setItem(TRACKS_KEY, JSON.stringify(migratedTracks));
    localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(migratedPlaylists));

    const settings: AppSettings = {
      theme: savedSettings.theme || 'dark',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: now,
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return { settings, tracks: migratedTracks, playlists: migratedPlaylists };
  }

  const settings: AppSettings = {
    theme: savedSettings.theme || 'dark',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: typeof savedSettings.updatedAt === 'number' ? savedSettings.updatedAt : now,
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  localStorage.setItem(TRACKS_KEY, JSON.stringify(normalizedTracks));
  localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(normalizedPlaylists));

  return { settings, tracks: normalizedTracks, playlists: normalizedPlaylists };
}
