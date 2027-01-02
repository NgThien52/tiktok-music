import { FirebaseApp, deleteApp, getApps, initializeApp } from 'firebase/app';
import { Database, Unsubscribe, getDatabase, onValue, ref, set } from 'firebase/database';
import { FirebaseConfigInput, PlaylistRecord, TrackRecord } from '../models/types';

export const FIREBASE_CONFIG_STORAGE_KEY = 'tt_firebase_sync_config';

let activeApp: FirebaseApp | null = null;
let activeDb: Database | null = null;
let activeUnsubscribe: Unsubscribe | null = null;

export function getSavedFirebaseConfig(): FirebaseConfigInput | null {
  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FirebaseConfigInput;
      if (parsed.apiKey && parsed.databaseURL && parsed.projectId && parsed.syncRoomKey) {
        return parsed;
      }
    }
  } catch {}

  const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const envDbUrl = import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined;
  const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const envRoom = localStorage.getItem('tt_sync_room_key') || '';
  if (envApiKey && envDbUrl && envProjectId && envRoom.length >= 16) {
    return {
      apiKey: envApiKey,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
      databaseURL: envDbUrl,
      projectId: envProjectId,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
      appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
      syncRoomKey: envRoom,
    };
  }
  return null;
}

export function saveFirebaseConfig(config: FirebaseConfigInput | null): void {
  if (!config) {
    localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY);
    return;
  }
  localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export async function disconnectFirebaseSync(): Promise<void> {
  if (activeUnsubscribe) {
    activeUnsubscribe();
    activeUnsubscribe = null;
  }
  activeDb = null;
  if (activeApp) {
    try {
      await deleteApp(activeApp);
    } catch {}
    activeApp = null;
  }
}

export async function connectFirebaseSync(
  config: FirebaseConfigInput,
  onRemoteUpdate: (remoteTracks: Record<string, TrackRecord>, remotePlaylists: Record<string, PlaylistRecord>) => void,
  onError?: (err: Error) => void,
): Promise<boolean> {
  await disconnectFirebaseSync();
  if (!config.apiKey || !config.databaseURL || !config.projectId || config.syncRoomKey.length < 16) {
    return false;
  }

  try {
    const existing = getApps().find((a) => a.name === 'ttmusic-sync');
    if (existing) {
      await deleteApp(existing);
    }
    activeApp = initializeApp(
      {
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        databaseURL: config.databaseURL,
        projectId: config.projectId,
        storageBucket: config.storageBucket,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId,
      },
      'ttmusic-sync',
    );
    activeDb = getDatabase(activeApp);

    const rootRef = ref(activeDb, `users/${config.syncRoomKey}/ttmusic`);
    activeUnsubscribe = onValue(
      rootRef,
      (snapshot) => {
        const val = snapshot.val() || {};
        const remoteTracks = (val.tracks || {}) as Record<string, TrackRecord>;
        const remotePlaylists = (val.playlists || {}) as Record<string, PlaylistRecord>;
        onRemoteUpdate(remoteTracks, remotePlaylists);
      },
      (error) => {
        onError?.(error);
      },
    );
    return true;
  } catch (err) {
    onError?.(err as Error);
    return false;
  }
}

export async function pushTrackToRemote(syncRoomKey: string, track: TrackRecord): Promise<void> {
  if (!activeDb || !syncRoomKey || syncRoomKey.length < 16) return;
  const { hasLocalBlob: _ignore, ...clean } = track;
  await set(ref(activeDb, `users/${syncRoomKey}/ttmusic/tracks/${track.id}`), clean);
}

export async function pushPlaylistToRemote(syncRoomKey: string, playlist: PlaylistRecord): Promise<void> {
  if (!activeDb || !syncRoomKey || syncRoomKey.length < 16) return;
  await set(ref(activeDb, `users/${syncRoomKey}/ttmusic/playlists/${playlist.id}`), playlist);
}

export async function pushAllToRemote(
  syncRoomKey: string,
  tracks: TrackRecord[],
  playlists: PlaylistRecord[],
): Promise<void> {
  if (!activeDb || !syncRoomKey || syncRoomKey.length < 16) return;
  const tracksObj: Record<string, Omit<TrackRecord, 'hasLocalBlob'>> = {};
  for (const t of tracks) {
    const { hasLocalBlob: _ignore, ...clean } = t;
    tracksObj[t.id] = clean;
  }
  const playlistsObj: Record<string, PlaylistRecord> = {};
  for (const p of playlists) {
    playlistsObj[p.id] = p;
  }
  await set(ref(activeDb, `users/${syncRoomKey}/ttmusic`), {
    tracks: tracksObj,
    playlists: playlistsObj,
  });
}

export function mergeByUpdatedAt<T extends { id: string; updatedAt: number }>(
  localList: T[],
  remoteMap: Record<string, T>,
): { merged: T[]; changed: boolean } {
  const map = new Map<string, T>();
  for (const item of localList) {
    if (!item || !item.id) continue;
    map.set(item.id, item);
  }
  let changed = false;
  for (const [id, remote] of Object.entries(remoteMap || {})) {
    if (!remote || typeof remote.updatedAt !== 'number') continue;
    const local = map.get(id);
    if (!local || remote.updatedAt > local.updatedAt) {
      map.set(id, { ...remote, id });
      changed = true;
    }
  }
  return { merged: Array.from(map.values()), changed };
}

export function normalizeTrackRecord(t: Partial<TrackRecord>, fallbackId: string): TrackRecord {
  const now = Date.now();
  return {
    id: String(t.id || fallbackId),
    title: typeof t.title === 'string' && t.title.trim() ? t.title : 'Không rõ tiêu đề',
    author: typeof t.author === 'string' ? t.author : 'TikTok',
    sourceUrl: typeof t.sourceUrl === 'string' ? t.sourceUrl : '',
    audioUrl: typeof t.audioUrl === 'string' ? t.audioUrl : '',
    coverUrl: typeof t.coverUrl === 'string' ? t.coverUrl : '',
    durationSec: typeof t.durationSec === 'number' && Number.isFinite(t.durationSec) ? t.durationSec : 0,
    playlistIds: Array.isArray(t.playlistIds) ? t.playlistIds.map(String) : [],
    sortOrder: typeof t.sortOrder === 'number' ? t.sortOrder : undefined,
    createdAt: typeof t.createdAt === 'number' ? t.createdAt : now,
    updatedAt: typeof t.updatedAt === 'number' ? t.updatedAt : now,
    deleted: Boolean(t.deleted),
    hasLocalBlob: t.hasLocalBlob,
  };
}

export function normalizePlaylistRecord(p: Partial<PlaylistRecord>, fallbackId: string): PlaylistRecord {
  const now = Date.now();
  return {
    id: String(p.id || fallbackId),
    name: typeof p.name === 'string' && p.name.trim() ? p.name : 'Mục nhạc',
    trackIds: Array.isArray(p.trackIds) ? p.trackIds.map(String) : [],
    updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : now,
    deleted: Boolean(p.deleted),
  };
}
