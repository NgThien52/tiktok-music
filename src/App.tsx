import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import {
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardPaste,
  Clock,
  Download,
  Edit3,
  Folder,
  GripVertical,
  Loader2,
  Music,
  Palette,
  Play,
  Plus,
  Save,
  Scissors,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AudioStudioView } from './components/AudioStudioView';
import { LoopMode, PlayerControls } from './components/PlayerControls';
import { SettingsView } from './components/SettingsView';
import { ThemeBackdrop } from './components/ThemeBackdrop';
import { ThemeStoreView } from './components/ThemeStoreView';
import { migrateLocalData } from './models/migration';
import {
  applyThemePresetToDocument,
  getThemePresetById,
  resolveActiveThemePreset,
} from './models/themes';
import { AppSettings, FirebaseConfigInput, PlaylistRecord, TrackRecord } from './models/types';
import { readClipboardText } from './ota';
import {
  audioBufferToWav,
  blobToDataUrl,
  fetchTextOrJson,
  formatTime,
  saveBlobFile,
} from './services/audioUtils';
import {
  connectFirebaseSync,
  disconnectFirebaseSync,
  getSavedFirebaseConfig,
  mergeByUpdatedAt,
  normalizePlaylistRecord,
  normalizeTrackRecord,
  pushAllToRemote,
  pushPlaylistToRemote,
  pushTrackToRemote,
  saveFirebaseConfig,
} from './services/firebaseSync';
import {
  deleteAudioBlob,
  getAudioBlob,
  loadSettingsLocal,
  requestPersistentStorage,
  saveAudioBlob,
  savePlaylistsLocal,
  saveSettingsLocal,
  saveTracksLocal,
} from './services/storage';

type SortMode = 'newest' | 'oldest' | 'az' | 'custom';
type AppTab = 'library' | 'studio' | 'themes' | 'settings';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('library');
  const [tracks, setTracks] = useState<TrackRecord[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettingsLocal());

  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  const [urlInput, setUrlInput] = useState('');
  const [isFetching, setIsFetching] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError: boolean }>({ text: '', isError: false });
  const [toastMsg, setToastMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const [toastLeaving, setToastLeaving] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});
  const [exitingTrackIds, setExitingTrackIds] = useState<Set<string>>(new Set());

  // Multi-select
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modals
  const [catModalTrackIds, setCatModalTrackIds] = useState<string[] | null>(null);
  const [isTimerModalOpen, setIsTimerModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);

  // Sleep timer
  const [timerRemainSec, setTimerRemainSec] = useState<number | null>(null);
  const timerEndRef = useRef<number | null>(null);

  // Sync
  const [firebaseConfig, setFirebaseConfig] = useState<FirebaseConfigInput | null>(() => getSavedFirebaseConfig());
  const [syncStatus, setSyncStatus] = useState<'disconnected' | 'connected' | 'error'>('disconnected');

  // Audio player state
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loopMode, setLoopMode] = useState<LoopMode>(() => {
    const saved = localStorage.getItem('tt_repeat_mode');
    return saved === 'all' || saved === 'off' || saved === 'one' ? saved : 'one';
  });
  const [isShuffle, setIsShuffle] = useState(() => localStorage.getItem('tt_is_shuffle') === 'true');
  const [isFxOpen, setIsFxOpen] = useState(false);
  const [pointA, setPointA] = useState<number | null>(null);
  const [pointB, setPointB] = useState<number | null>(null);
  const [playbackRate, setPlaybackRate] = useState(1);

  // Audio FX settings
  const [isLoudnessOn, setIsLoudnessOn] = useState(() => localStorage.getItem('tt_loudness_on') !== 'false');
  const [isNormOn, setIsNormOn] = useState(() => localStorage.getItem('tt_norm_on') !== 'false');
  const [isBassOn, setIsBassOn] = useState(() => localStorage.getItem('tt_bass_on') === 'true');
  const [isShakeEnabled, setIsShakeEnabled] = useState(() => localStorage.getItem('tt_shake_on') === 'true');
  const [isVisualizerOn, setIsVisualizerOn] = useState(() => localStorage.getItem('tt_visualizer_on') !== 'false');

  // Refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);
  const isAdvancingRef = useRef(false);
  const tracksRef = useRef<TrackRecord[]>([]);
  const playlistsRef = useRef<PlaylistRecord[]>([]);
  const visibleTracksRef = useRef<TrackRecord[]>([]);
  const currentTrackIdRef = useRef<string | null>(null);
  const loopModeRef = useRef<LoopMode>(loopMode);
  const isShuffleRef = useRef<boolean>(isShuffle);
  const pointARef = useRef<number | null>(null);
  const pointBRef = useRef<number | null>(null);
  const playbackRateRef = useRef<number>(1);
  const dragSrcIdRef = useRef<string | null>(null);

  // Web Audio API refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const preGainRef = useRef<GainNode | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const bassFilterRef = useRef<BiquadFilterNode | null>(null);
  const trebleFilterRef = useRef<BiquadFilterNode | null>(null);
  const visualizerRafRef = useRef<number | null>(null);
  const isVisualizerOnRef = useRef(isVisualizerOn);

  isVisualizerOnRef.current = isVisualizerOn;

  const localAudioInputRef = useRef<HTMLInputElement | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  tracksRef.current = tracks;
  playlistsRef.current = playlists;
  currentTrackIdRef.current = currentTrackId;
  loopModeRef.current = loopMode;
  isShuffleRef.current = isShuffle;
  pointARef.current = pointA;
  pointBRef.current = pointB;
  playbackRateRef.current = playbackRate;

  const setStatus = useCallback((text: string, isError = false) => {
    setStatusMsg({ text, isError });
    if (text && !text.startsWith('Đang')) {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (toastHideTimerRef.current) clearTimeout(toastHideTimerRef.current);
      setToastLeaving(false);
      setToastMsg({ text, isError });
      toastTimerRef.current = setTimeout(() => {
        setToastLeaving(true);
        toastHideTimerRef.current = setTimeout(() => {
          setToastMsg(null);
          setToastLeaving(false);
        }, 220);
      }, 3000);
    }
  }, []);

  const activeThemePreset = useMemo(
    () => resolveActiveThemePreset(settings.theme, settings.themeId),
    [settings.theme, settings.themeId],
  );

  // Theme application
  useEffect(() => {
    const applyTheme = () => {
      const preset = resolveActiveThemePreset(settings.theme, settings.themeId);
      applyThemePresetToDocument(preset);
    };
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [settings.theme, settings.themeId]);

  const handleApplyThemeId = (themeId: string) => {
    const preset = getThemePresetById(themeId);
    const next: AppSettings = {
      ...settings,
      theme: preset.isLight ? 'light' : 'dark',
      themeId: preset.id,
      updatedAt: Date.now(),
    };
    setSettings(next);
    saveSettingsLocal(next);
    applyThemePresetToDocument(preset);
    setStatus(`Đã áp dụng chủ đề: ${preset.name}`);
  };

  // Active (non-deleted) lists
  const activePlaylists = useMemo(() => playlists.filter((p) => !p.deleted), [playlists]);
  const activeTracks = useMemo(() => tracks.filter((t) => !t.deleted), [tracks]);

  const visibleTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list =
      selectedPlaylistId === 'all'
        ? [...activeTracks]
        : activeTracks.filter((t) => Array.isArray(t.playlistIds) && t.playlistIds.includes(selectedPlaylistId));

    if (q) {
      list = list.filter(
        (t) =>
          (t.title || '').toLowerCase().includes(q) ||
          (t.author || '').toLowerCase().includes(q),
      );
    }

    if (sortMode === 'newest') {
      list.sort((a, b) => (b.createdAt || b.updatedAt) - (a.createdAt || a.updatedAt));
    } else if (sortMode === 'oldest') {
      list.sort((a, b) => (a.createdAt || a.updatedAt) - (b.createdAt || b.updatedAt));
    } else if (sortMode === 'az') {
      list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'vi'));
    } else {
      list.sort((a, b) => (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER));
    }
    return list;
  }, [activeTracks, selectedPlaylistId, searchQuery, sortMode]);

  visibleTracksRef.current = visibleTracks;

  const currentTrack = useMemo(
    () => activeTracks.find((t) => t.id === currentTrackId) || null,
    [activeTracks, currentTrackId],
  );

  // Audio Graph & Visualizer phân đoạn đơn sắc #2563EB đối xứng từ tâm
  const renderVisualizerFrame = useCallback((drawIdle = false) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const targetW = Math.max(1, Math.floor(rect.width * dpr));
    const targetH = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!isVisualizerOnRef.current || drawIdle) return;

    const analyser = analyserRef.current;
    if (!analyser) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    const barCount = Math.max(24, Math.floor(rect.width / 12));
    const gap = 4 * dpr;
    const barWidth = (canvas.width - gap * (barCount - 1)) / barCount;
    const segHeight = 4 * dpr;
    const segGap = 2 * dpr;
    const accentRgb =
      getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim() || '226, 232, 240';

    const rawHeights = new Array(barCount).fill(0);
    for (let i = 0; i < barCount; i++) {
      const centerDist = Math.abs(i - (barCount - 1) / 2) / Math.max(1, (barCount - 1) / 2);
      const binCenter = 2 + Math.floor(centerDist * (bufferLength * 0.42));
      const b0 = dataArray[Math.max(1, binCenter - 1)] || 0;
      const b1 = dataArray[binCenter] || 0;
      const b2 = dataArray[Math.min(bufferLength - 1, binCenter + 1)] || 0;
      const rawVal = (b0 + b1 * 2 + b2) / 4;
      if (rawVal <= 2) continue;
      const normalized = Math.pow(rawVal / 255, 1.15);
      rawHeights[i] = Math.min(1, normalized * (0.9 + centerDist * 0.2));
    }

    for (let i = 0; i < barCount; i++) {
      const left = rawHeights[Math.max(0, i - 1)];
      const mid = rawHeights[i];
      const right = rawHeights[Math.min(barCount - 1, i + 1)];
      const smoothVal = left * 0.22 + mid * 0.56 + right * 0.22;
      if (smoothVal <= 0.02) continue;

      const barHeight = Math.min(canvas.height * 0.82, smoothVal * (canvas.height * 0.82));
      const x = i * (barWidth + gap);
      const alpha = (0.32 + 0.48 * smoothVal).toFixed(2);
      ctx.fillStyle = `rgba(${accentRgb}, ${alpha})`;

      let currentY = canvas.height;
      while (currentY > canvas.height - barHeight) {
        const drawH = Math.min(segHeight, currentY - (canvas.height - barHeight));
        ctx.beginPath();
        ctx.roundRect(x, currentY - drawH, barWidth, drawH, 2 * dpr);
        ctx.fill();
        currentY -= segHeight + segGap;
      }
    }
  }, []);

  const stopVisualizerLoop = useCallback(() => {
    if (visualizerRafRef.current !== null) {
      cancelAnimationFrame(visualizerRafRef.current);
      visualizerRafRef.current = null;
    }
  }, []);

  const startVisualizerLoop = useCallback(() => {
    stopVisualizerLoop();
    if (!isVisualizerOnRef.current || document.hidden) return;
    const audio = audioRef.current;
    if (!audio || audio.paused) {
      renderVisualizerFrame(true);
      return;
    }

    let lastFrameTime = 0;
    const tick = (now: number) => {
      if (!isVisualizerOnRef.current || document.hidden || !audioRef.current || audioRef.current.paused) {
        visualizerRafRef.current = null;
        if (!document.hidden) renderVisualizerFrame(true);
        return;
      }
      if (now - lastFrameTime >= 15.5) {
        lastFrameTime = now;
        renderVisualizerFrame(false);
      }
      visualizerRafRef.current = requestAnimationFrame(tick);
    };
    visualizerRafRef.current = requestAnimationFrame(tick);
  }, [renderVisualizerFrame, stopVisualizerLoop]);

  useEffect(() => {
    if (isPlaying && isVisualizerOn) {
      startVisualizerLoop();
    } else {
      stopVisualizerLoop();
      renderVisualizerFrame(true);
    }
  }, [isPlaying, isVisualizerOn, startVisualizerLoop, stopVisualizerLoop, renderVisualizerFrame]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        stopVisualizerLoop();
      } else if (isVisualizerOnRef.current) {
        if (audioRef.current && !audioRef.current.paused) startVisualizerLoop();
        else renderVisualizerFrame(true);
      }
    };
    const onResize = () => {
      if (!audioRef.current || audioRef.current.paused) {
        renderVisualizerFrame(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      stopVisualizerLoop();
    };
  }, [startVisualizerLoop, stopVisualizerLoop, renderVisualizerFrame]);

  const initAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || audioCtxRef.current) return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    audioCtxRef.current = ctx;

    const source = ctx.createMediaElementSource(audio);
    const preGain = ctx.createGain();
    preGain.gain.value = isLoudnessOn ? (isNormOn ? 1.45 : 1.38) : isNormOn ? 1.2 : 1.0;

    const bass = ctx.createBiquadFilter();
    bass.type = 'lowshelf';
    bass.frequency.value = 120;
    bass.gain.value = isBassOn ? 8 : 0;

    const treble = ctx.createBiquadFilter();
    treble.type = 'highshelf';
    treble.frequency.value = 9000;
    treble.gain.value = isLoudnessOn ? 2.5 : 0;

    const compressor = ctx.createDynamicsCompressor();
    const useLimiter = isLoudnessOn || isNormOn;
    compressor.threshold.value = useLimiter ? -14 : 0;
    compressor.knee.value = 12;
    compressor.ratio.value = useLimiter ? 4 : 1;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.2;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;

    source.connect(preGain);
    preGain.connect(bass);
    bass.connect(treble);
    treble.connect(compressor);
    compressor.connect(analyser);
    analyser.connect(ctx.destination);

    preGainRef.current = preGain;
    bassFilterRef.current = bass;
    trebleFilterRef.current = treble;
    compressorRef.current = compressor;
    analyserRef.current = analyser;

    startVisualizerLoop();
  }, [isBassOn, isLoudnessOn, isNormOn, startVisualizerLoop]);

  useEffect(() => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;
    let targetGain = 1.0;
    if (isLoudnessOn && isNormOn) targetGain = 1.45;
    else if (isLoudnessOn) targetGain = 1.38;
    else if (isNormOn) targetGain = 1.2;

    preGainRef.current?.gain.setTargetAtTime(targetGain, now, 0.05);
    trebleFilterRef.current?.gain.setTargetAtTime(isLoudnessOn ? 2.5 : 0, now, 0.05);
    bassFilterRef.current?.gain.setTargetAtTime(isBassOn ? 8 : 0, now, 0.05);

    if (compressorRef.current) {
      const useLimiter = isLoudnessOn || isNormOn;
      compressorRef.current.threshold.setTargetAtTime(useLimiter ? -14 : 0, now, 0.05);
      compressorRef.current.ratio.setTargetAtTime(useLimiter ? 4 : 1, now, 0.05);
    }
  }, [isLoudnessOn, isNormOn, isBassOn]);

  // Media Session
  const updateMediaSession = useCallback((track: TrackRecord, forcePlaying = false) => {
    if (!('mediaSession' in navigator)) return;
    const artSrc = track.coverUrl || new URL('./logo.png?v=2', window.location.href).href;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title || 'TikTok Music',
      artist: track.author || 'TikTok',
      artwork: [{ src: artSrc, sizes: '512x512', type: 'image/png' }],
    });
    const audio = audioRef.current;
    navigator.mediaSession.playbackState = forcePlaying || (audio && !audio.paused) ? 'playing' : 'paused';
  }, []);

  // Playback core
  const playTrackById = useCallback(
    async (id: string) => {
      isAdvancingRef.current = false;
      const track = tracksRef.current.find((t) => t.id === id && !t.deleted);
      const audio = audioRef.current;
      if (!track || !audio) return;

      setPointA(null);
      setPointB(null);
      setCurrentTrackId(id);

      let blob = await getAudioBlob(id);
      if (!blob && track.audioUrl) {
        try {
          setStatus(`Đang tải âm thanh đồng bộ: ${track.title}...`);
          blob = (await fetchTextOrJson(track.audioUrl, 'blob')) as Blob;
          await saveAudioBlob(id, blob);
        } catch {
          setStatus('Không thể tải tệp âm thanh cho bài hát này.', true);
          return;
        }
      }
      if (!blob) {
        setStatus('Bài hát này chỉ có metadata, chưa có tệp âm thanh cục bộ.', true);
        return;
      }

      const prevUrl = currentObjectUrlRef.current;
      const nextUrl = URL.createObjectURL(blob);
      currentObjectUrlRef.current = nextUrl;

      if (prevUrl) {
        let revoked = false;
        const revokePrev = () => {
          if (revoked) return;
          revoked = true;
          URL.revokeObjectURL(prevUrl);
        };
        audio.addEventListener('loadeddata', revokePrev, { once: true });
        audio.addEventListener('canplay', revokePrev, { once: true });
        setTimeout(revokePrev, 1500);
      }

      const rate = playbackRateRef.current || 1;
      audio.src = nextUrl;
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      updateMediaSession(track, true);

      try {
        initAudioGraph();
        if (audioCtxRef.current?.state === 'suspended') {
          // Không await resume() vì trên Android WebView khi tắt màn hình có thể bị treo, chặn audio.play()
          audioCtxRef.current.resume().catch(() => {});
        }
        await audio.play();
        audio.playbackRate = rate;
      } catch (err) {
        console.warn('[Audio] play failed:', err);
      }
    },
    [initAudioGraph, setStatus, updateMediaSession],
  );

  const nextTrack = useCallback(() => {
    const pool = visibleTracksRef.current.length > 0 ? visibleTracksRef.current : tracksRef.current.filter((t) => !t.deleted);
    if (pool.length === 0) return;

    if (isShuffleRef.current && pool.length > 1) {
      const candidates = pool.filter((t) => t.id !== currentTrackIdRef.current);
      playTrackById(candidates[Math.floor(Math.random() * candidates.length)].id);
      return;
    }
    const curIdx = pool.findIndex((t) => t.id === currentTrackIdRef.current);
    playTrackById(pool[(curIdx + 1) % pool.length].id);
  }, [playTrackById]);

  const prevTrack = useCallback(() => {
    const pool = visibleTracksRef.current.length > 0 ? visibleTracksRef.current : tracksRef.current.filter((t) => !t.deleted);
    if (pool.length === 0) return;

    if (isShuffleRef.current && pool.length > 1) {
      const candidates = pool.filter((t) => t.id !== currentTrackIdRef.current);
      playTrackById(candidates[Math.floor(Math.random() * candidates.length)].id);
      return;
    }
    const curIdx = pool.findIndex((t) => t.id === currentTrackIdRef.current);
    playTrackById(pool[(curIdx - 1 + pool.length) % pool.length].id);
  }, [playTrackById]);

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    const pool = visibleTracksRef.current.length > 0 ? visibleTracksRef.current : tracksRef.current.filter((t) => !t.deleted);
    if (!audio.src && pool.length > 0) {
      const startTrack = isShuffleRef.current
        ? pool[Math.floor(Math.random() * pool.length)]
        : pool[0];
      await playTrackById(startTrack.id);
      return;
    }
    if (audio.paused) {
      try {
        initAudioGraph();
        if (audioCtxRef.current?.state === 'suspended') {
          await audioCtxRef.current.resume();
        }
        await audio.play();
      } catch (err) {
        console.warn('[Audio] resume failed:', err);
      }
    } else {
      audio.pause();
    }
  }, [initAudioGraph, playTrackById]);

  // MediaSession action handlers & Android Notification controls
  useEffect(() => {
    (window as any).__mediaControl = (action: string) => {
      if (action === 'toggle') togglePlay();
      else if (action === 'play') {
        if (audioRef.current?.paused) togglePlay();
      } else if (action === 'pause') {
        audioRef.current?.pause();
      } else if (action === 'next') nextTrack();
      else if (action === 'prev') prevTrack();
    };
    (window as any).__mediaSeek = (positionMs: number) => {
      if (audioRef.current && Number.isFinite(positionMs) && positionMs >= 0) {
        audioRef.current.currentTime = positionMs / 1000;
        setCurrentTime(positionMs / 1000);
      }
    };
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack());
      navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
    }
    return () => {
      delete (window as any).__mediaControl;
      delete (window as any).__mediaSeek;
    };
  }, [nextTrack, prevTrack, togglePlay]);

  useEffect(() => {
    try {
      const bridge = (window as any).AndroidShareBridge;
      if (bridge && typeof bridge.updatePlaybackNotification === 'function') {
        if (currentTrack) {
          const durMs = Math.round((duration || currentTrack.durationSec || 0) * 1000);
          const posMs = Math.round((audioRef.current?.currentTime || 0) * 1000);
          bridge.updatePlaybackNotification(
            currentTrack.title,
            currentTrack.author || 'TikTok Music',
            currentTrack.coverUrl || '',
            isPlaying,
            durMs,
            posMs,
          );
        } else {
          bridge.updatePlaybackNotification('', '', '', false, 0, 0);
        }
      }
    } catch {}
  }, [currentTrack, isPlaying, duration]);

  // Audio events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    let lastSavedSec = 0;

    const handleCompletion = () => {
      if (loopModeRef.current === 'one' || isAdvancingRef.current) return;
      const pool = visibleTracksRef.current.length > 0 ? visibleTracksRef.current : tracksRef.current.filter((t) => !t.deleted);
      if (pool.length === 0) return;

      if (loopModeRef.current === 'all') {
        isAdvancingRef.current = true;
        nextTrack();
      } else {
        const curIdx = pool.findIndex((t) => t.id === currentTrackIdRef.current);
        if (isShuffleRef.current || (curIdx >= 0 && curIdx + 1 < pool.length)) {
          isAdvancingRef.current = true;
          nextTrack();
        }
      }
    };

    const onPlay = () => {
      initAudioGraph();
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      setIsPlaying(true);
      try {
        (window as any).AndroidShareBridge?.setPlaybackWakeLock?.(true);
      } catch {}
      const t = tracksRef.current.find((item) => item.id === currentTrackIdRef.current);
      if (t) updateMediaSession(t, true);
    };

    const onPause = () => {
      setIsPlaying(false);
      try {
        (window as any).AndroidShareBridge?.setPlaybackWakeLock?.(false);
      } catch {}
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    };

    const onTimeUpdate = () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      if (pointARef.current !== null && pointBRef.current !== null && audio.currentTime >= pointBRef.current) {
        audio.currentTime = pointARef.current;
      }
      // Fallback chuyển bài khi tắt màn hình nếu sự kiện ended bị trễ trên Android WebView
      if (
        pointARef.current === null &&
        pointBRef.current === null &&
        loopModeRef.current !== 'one' &&
        audio.duration > 1 &&
        audio.duration - audio.currentTime <= 0.25 &&
        !audio.paused
      ) {
        const pool =
          visibleTracksRef.current.length > 0
            ? visibleTracksRef.current
            : tracksRef.current.filter((t) => !t.deleted);
        const curIdx = pool.findIndex((t) => t.id === currentTrackIdRef.current);
        const hasNext =
          loopModeRef.current === 'all' ||
          isShuffleRef.current ||
          (curIdx >= 0 && curIdx + 1 < pool.length);
        if (hasNext) {
          handleCompletion();
          return;
        }
      }
      setCurrentTime(audio.currentTime);
      setDuration(audio.duration);

      if (currentTrackIdRef.current && Math.abs(audio.currentTime - lastSavedSec) >= 1) {
        lastSavedSec = audio.currentTime;
        localStorage.setItem(
          'tt_resume_state',
          JSON.stringify({ trackId: currentTrackIdRef.current, time: audio.currentTime }),
        );
      }
    };

    const onLoadedMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        const curId = currentTrackIdRef.current;
        if (curId) {
          const cur = tracksRef.current.find((t) => t.id === curId);
          if (cur && !cur.durationSec) {
            const updated = tracksRef.current.map((t) =>
              t.id === curId ? { ...t, durationSec: Math.round(audio.duration) } : t,
            );
            setTracks(updated);
            saveTracksLocal(updated);
          }
        }
      }
      audio.playbackRate = playbackRateRef.current || 1;
    };

    const onEnded = () => handleCompletion();
    const onError = () => {
      if (!currentTrackIdRef.current || isAdvancingRef.current) return;
      setTimeout(() => {
        if (!currentTrackIdRef.current || isAdvancingRef.current) return;
        isAdvancingRef.current = true;
        nextTrack();
      }, 300);
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [initAudioGraph, nextTrack, updateMediaSession]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.loop = loopMode === 'one';
    }
  }, [loopMode]);

  // Add Track from TikTok URL
  const handleAddTrack = useCallback(
    async (overrideUrl?: string) => {
      const rawUrl = (overrideUrl ?? urlInput).trim();
      if (!rawUrl) {
        setStatus('Vui lòng dán link video TikTok!', true);
        return;
      }
      const urlMatch = rawUrl.match(/https?:\/\/[^\s"'<>]+/);
      if (!urlMatch) {
        setStatus('Link không hợp lệ!', true);
        return;
      }
      let targetUrl = urlMatch[0];
      const iframeMatch = targetUrl.match(/\/player\/v1\/(\d{15,25})/);
      if (iframeMatch) {
        targetUrl = `https://www.tiktok.com/@tiktok/video/${iframeMatch[1]}`;
      }
      if (targetUrl.includes('/music/')) {
        setStatus('Hãy mở 1 video dùng nhạc này và copy link video nhé!', true);
        return;
      }

      setIsFetching(true);
      setStatus('Đang trích xuất âm thanh gốc...');

      try {
        const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(targetUrl)}`;
        const json = await fetchTextOrJson(apiUrl, 'json');
        if (json.code !== 0 || !json.data) {
          throw new Error(json.msg || 'Không lấy được dữ liệu từ video này.');
        }

        const data = json.data;
        const audioUrl = data.music_info?.play || data.music || data.play;
        const title =
          data.music_info?.title ||
          (data.title ? String(data.title).slice(0, 60) : `Nhạc TikTok #${Date.now().toString().slice(-4)}`);
        const author = data.music_info?.author || data.author?.nickname || 'TikTok Creator';
        const coverUrl = data.music_info?.cover || data.cover || '';
        const durationSec = Number(data.music_info?.duration || data.duration || 0);

        if (!audioUrl) throw new Error('Không tìm thấy luồng âm thanh.');

        setStatus('Đang lưu nhạc vào bộ nhớ máy...');
        const audioBlob = (await fetchTextOrJson(audioUrl, 'blob')) as Blob;

        const now = Date.now();
        const newId = `trk_${now}_${Math.random().toString(36).slice(2, 6)}`;
        const newTrack: TrackRecord = {
          id: newId,
          title,
          author,
          sourceUrl: targetUrl,
          audioUrl,
          coverUrl,
          durationSec,
          playlistIds: selectedPlaylistId === 'all' ? [] : [selectedPlaylistId],
          createdAt: now,
          updatedAt: now,
          deleted: false,
          hasLocalBlob: true,
        };

        await saveAudioBlob(newId, audioBlob);
        const updatedTracks = [...tracksRef.current, newTrack];
        setTracks(updatedTracks);
        saveTracksLocal(updatedTracks);

        if (firebaseConfig && syncStatus === 'connected') {
          await pushTrackToRemote(firebaseConfig.syncRoomKey, newTrack).catch(() => {});
        }

        setUrlInput('');
        setStatus(`Đã thêm: ${title}`);
      } catch (err: any) {
        setStatus(`Lỗi: ${err?.message || 'Không thể tải nhạc.'}`, true);
      } finally {
        setIsFetching(false);
      }
    },
    [firebaseConfig, selectedPlaylistId, setStatus, syncStatus, urlInput],
  );

  // Firebase Sync setup
  const setupFirebase = useCallback(
    async (cfg: FirebaseConfigInput | null) => {
      if (!cfg) {
        await disconnectFirebaseSync();
        setSyncStatus('disconnected');
        return;
      }
      let initialPushDone = false;
      const ok = await connectFirebaseSync(
        cfg,
        (remoteTracks, remotePlaylists) => {
          // Chuẩn hóa bản ghi từ Firebase (Firebase xóa mảng rỗng playlistIds/trackIds)
          const cleanRemoteTracks: Record<string, TrackRecord> = {};
          for (const [id, t] of Object.entries(remoteTracks || {})) {
            if (t && typeof t.updatedAt === 'number') {
              cleanRemoteTracks[id] = normalizeTrackRecord(t, id);
            }
          }
          const cleanRemotePlaylists: Record<string, PlaylistRecord> = {};
          for (const [id, p] of Object.entries(remotePlaylists || {})) {
            if (p && typeof p.updatedAt === 'number') {
              cleanRemotePlaylists[id] = normalizePlaylistRecord(p, id);
            }
          }

          const trackMerge = mergeByUpdatedAt(tracksRef.current, cleanRemoteTracks);
          const playlistMerge = mergeByUpdatedAt(playlistsRef.current, cleanRemotePlaylists);
          if (trackMerge.changed) {
            setTracks(trackMerge.merged);
            saveTracksLocal(trackMerge.merged);
          }
          if (playlistMerge.changed) {
            setPlaylists(playlistMerge.merged);
            savePlaylistsLocal(playlistMerge.merged);
          }
          if (!initialPushDone) {
            initialPushDone = true;
            for (const t of trackMerge.merged) {
              const r = cleanRemoteTracks[t.id];
              if (!r || t.updatedAt > (r.updatedAt || 0)) {
                pushTrackToRemote(cfg.syncRoomKey, t).catch(() => {});
              }
            }
            for (const p of playlistMerge.merged) {
              const r = cleanRemotePlaylists[p.id];
              if (!r || p.updatedAt > (r.updatedAt || 0)) {
                pushPlaylistToRemote(cfg.syncRoomKey, p).catch(() => {});
              }
            }
          }
          setSyncStatus('connected');
        },
        () => {
          setSyncStatus('error');
        },
      );
      setSyncStatus(ok ? 'connected' : 'error');
    },
    [],
  );

  // Initial load & migration
  useEffect(() => {
    let mounted = true;
    (async () => {
      await requestPersistentStorage();
      const migrated = await migrateLocalData();
      if (!mounted) return;
      setSettings(migrated.settings);
      setTracks(migrated.tracks);
      setPlaylists(migrated.playlists);

      // Restore last playback
      try {
        const saved = JSON.parse(localStorage.getItem('tt_resume_state') || 'null');
        if (saved?.trackId) {
          const found = migrated.tracks.find((t) => t.id === saved.trackId && !t.deleted);
          if (found) {
            const blob = await getAudioBlob(found.id);
            if (blob && audioRef.current && mounted) {
              const url = URL.createObjectURL(blob);
              currentObjectUrlRef.current = url;
              setCurrentTrackId(found.id);
              audioRef.current.src = url;
              audioRef.current.addEventListener(
                'loadedmetadata',
                () => {
                  if (audioRef.current && saved.time && saved.time < audioRef.current.duration) {
                    audioRef.current.currentTime = saved.time;
                    setCurrentTime(saved.time);
                    setDuration(audioRef.current.duration);
                  }
                },
                { once: true },
              );
              updateMediaSession(found);
            }
          }
        }
      } catch {}

      if (firebaseConfig) {
        await setupFirebase(firebaseConfig);
      }

      // Check incoming shared URL
      const bridge = (window as any).AndroidShareBridge;
      if (bridge && typeof bridge.consumePendingText === 'function') {
        try {
          const nativeShared = bridge.consumePendingText();
          if (nativeShared) {
            const match = String(nativeShared).match(/https?:\/\/[^\s"'<>]+/);
            const clean = match ? match[0] : String(nativeShared).trim();
            if (clean) {
              setUrlInput(clean);
              setStatus('Đã nhận link từ TikTok, đang tải nhạc...');
              setTimeout(() => handleAddTrack(clean), 300);
            }
          }
        } catch {}
      } else {
        const params = new URLSearchParams(window.location.search);
        const rawShared = [params.get('url'), params.get('text'), params.get('title')].filter(Boolean).join(' ');
        if (rawShared) {
          window.history.replaceState({}, document.title, window.location.pathname);
          const match = rawShared.match(/https?:\/\/[^\s"'<>]+/);
          const clean = match ? match[0] : rawShared.trim();
          if (clean) {
            setUrlInput(clean);
            setStatus('Đã nhận link từ TikTok, đang tải nhạc...');
            setTimeout(() => handleAddTrack(clean), 300);
          }
        }
      }
    })();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Listen to native share events
  useEffect(() => {
    const handleShare = (raw: string) => {
      const match = raw.match(/https?:\/\/[^\s"'<>]+/);
      const clean = match ? match[0] : raw.trim();
      if (!clean) return;
      setUrlInput(clean);
      setStatus('Đã nhận link từ TikTok, đang tải nhạc...');
      setTimeout(() => handleAddTrack(clean), 300);
    };

    (window as any).handleSharedTikTokUrl = handleShare;
    const onEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (typeof detail === 'string') handleShare(detail);
    };
    window.addEventListener('tiktokSharedUrl', onEvent);
    return () => {
      window.removeEventListener('tiktokSharedUrl', onEvent);
    };
  }, [handleAddTrack, setStatus]);

  // Hardware back button handling (both @capacitor/app and MainActivity bridge)
  const handleHardwareBack = useCallback(() => {
    if (isBackupModalOpen) {
      setIsBackupModalOpen(false);
      return true;
    }
    if (isTimerModalOpen) {
      setIsTimerModalOpen(false);
      return true;
    }
    if (catModalTrackIds !== null) {
      setCatModalTrackIds(null);
      return true;
    }
    if (isFxOpen) {
      setIsFxOpen(false);
      return true;
    }
    if (isSelectMode) {
      setIsSelectMode(false);
      setSelectedIds(new Set());
      return true;
    }
    if (activeTab !== 'library') {
      setActiveTab('library');
      return true;
    }
    return false;
  }, [activeTab, catModalTrackIds, isBackupModalOpen, isFxOpen, isSelectMode, isTimerModalOpen]);

  useEffect(() => {
    (window as any).__handleHardwareBack = handleHardwareBack;
    const listener = CapacitorApp.addListener('backButton', () => {
      handleHardwareBack();
    });
    return () => {
      listener.then((h) => h.remove()).catch(() => {});
    };
  }, [handleHardwareBack]);

  // Sleep timer interval
  useEffect(() => {
    if (timerRemainSec === null) return;
    const id = setInterval(() => {
      if (!timerEndRef.current) return;
      const remainMs = timerEndRef.current - Date.now();
      const audio = audioRef.current;
      if (remainMs <= 0) {
        clearInterval(id);
        timerEndRef.current = null;
        setTimerRemainSec(null);
        if (audio) {
          audio.pause();
          audio.volume = 1;
        }
        setStatus('Đã hết giờ hẹn, nhạc đã tạm dừng.');
        return;
      }
      if (remainMs <= 30000 && audio && !audio.paused) {
        audio.volume = Math.max(0.02, remainMs / 30000);
      }
      setTimerRemainSec(Math.ceil(remainMs / 1000));
    }, 500);
    return () => clearInterval(id);
  }, [setStatus, timerRemainSec]);

  // Shake to skip
  useEffect(() => {
    if (!isShakeEnabled) return;
    let lastShakeTime = 0;
    let lastX: number | null = null;
    let lastY: number | null = null;
    let lastZ: number | null = null;

    const onMotion = (e: DeviceMotionEvent) => {
      const audio = audioRef.current;
      if (!audio || audio.paused) return;
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.x === null || acc.y === null || acc.z === null) return;

      if (lastX !== null && lastY !== null && lastZ !== null) {
        const delta = Math.abs(acc.x - lastX) + Math.abs(acc.y - lastY) + Math.abs(acc.z - lastZ);
        const now = Date.now();
        if (delta > 32 && now - lastShakeTime > 1200) {
          lastShakeTime = now;
          if (navigator.vibrate) navigator.vibrate(60);
          nextTrack();
          setStatus('Đã chuyển bài bằng thao tác lắc');
        }
      }
      lastX = acc.x;
      lastY = acc.y;
      lastZ = acc.z;
    };

    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [isShakeEnabled, nextTrack, setStatus]);

  // Actions
  const handlePaste = async () => {
    try {
      const raw = (await readClipboardText()).trim();
      if (!raw) return;
      const match = raw.match(/https?:\/\/[^\s"'<>]*tiktok\.com[^\s"'<>]*/i);
      if (match) {
        setUrlInput(match[0]);
        handleAddTrack(match[0]);
      } else {
        setUrlInput(raw);
      }
    } catch {}
  };

  const handleLocalFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const now = Date.now();
    const added: TrackRecord[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const id = `trk_${now}_${i}_${Math.random().toString(36).slice(2, 6)}`;
      await saveAudioBlob(id, file);
      const record: TrackRecord = {
        id,
        title: file.name.replace(/\.[^/.]+$/, ''),
        author: 'Tệp trên thiết bị',
        sourceUrl: '',
        audioUrl: '',
        coverUrl: '',
        durationSec: 0,
        playlistIds: selectedPlaylistId === 'all' ? [] : [selectedPlaylistId],
        createdAt: now + i,
        updatedAt: now + i,
        deleted: false,
        hasLocalBlob: true,
      };
      added.push(record);
      if (firebaseConfig && syncStatus === 'connected') {
        await pushTrackToRemote(firebaseConfig.syncRoomKey, record).catch(() => {});
      }
    }
    const next = [...tracks, ...added];
    setTracks(next);
    saveTracksLocal(next);
    e.target.value = '';
    setStatus(`Đã nhập ${files.length} tệp âm thanh từ máy.`);
  };

  const createPlaylist = async () => {
    const name = prompt('Nhập tên mục nhạc mới:');
    if (!name || !name.trim()) return;
    const now = Date.now();
    const newPl: PlaylistRecord = {
      id: `cat_${now}`,
      name: name.trim(),
      trackIds: [],
      updatedAt: now,
      deleted: false,
    };
    const next = [...playlists, newPl];
    setPlaylists(next);
    savePlaylistsLocal(next);
    setSelectedPlaylistId(newPl.id);
    if (firebaseConfig && syncStatus === 'connected') {
      await pushPlaylistToRemote(firebaseConfig.syncRoomKey, newPl).catch(() => {});
    }
  };

  const deletePlaylist = async (e: React.MouseEvent, playlistId: string) => {
    e.stopPropagation();
    if (!confirm('Xóa mục này? (Các bài nhạc bên trong vẫn được giữ lại ở mục Tất cả)')) return;
    const now = Date.now();
    const nextPlaylists = playlists.map((p) =>
      p.id === playlistId ? { ...p, deleted: true, updatedAt: now } : p,
    );
    const nextTracks = tracks.map((t) =>
      Array.isArray(t.playlistIds) && t.playlistIds.includes(playlistId)
        ? { ...t, playlistIds: t.playlistIds.filter((id) => id !== playlistId), updatedAt: now }
        : t,
    );
    setPlaylists(nextPlaylists);
    setTracks(nextTracks);
    savePlaylistsLocal(nextPlaylists);
    saveTracksLocal(nextTracks);
    if (selectedPlaylistId === playlistId) setSelectedPlaylistId('all');

    if (firebaseConfig && syncStatus === 'connected') {
      await pushAllToRemote(firebaseConfig.syncRoomKey, nextTracks, nextPlaylists).catch(() => {});
    }
  };

  const assignTracksToPlaylist = async (playlistId: string | null) => {
    if (!catModalTrackIds?.length) return;
    const now = Date.now();
    const idSet = new Set(catModalTrackIds);
    const nextTracks = tracks.map((t) => {
      if (!idSet.has(t.id)) return t;
      return {
        ...t,
        playlistIds: playlistId ? [playlistId] : [],
        updatedAt: now,
      };
    });
    setTracks(nextTracks);
    saveTracksLocal(nextTracks);
    setCatModalTrackIds(null);
    if (isSelectMode) {
      setIsSelectMode(false);
      setSelectedIds(new Set());
    }
    if (firebaseConfig && syncStatus === 'connected') {
      for (const t of nextTracks.filter((x) => idSet.has(x.id))) {
        await pushTrackToRemote(firebaseConfig.syncRoomKey, t).catch(() => {});
      }
    }
  };

  const renameTrack = async (track: TrackRecord) => {
    const newTitle = prompt('Nhập tên mới cho bài hát:', track.title);
    if (!newTitle || !newTitle.trim()) return;
    const now = Date.now();
    const updated: TrackRecord = { ...track, title: newTitle.trim(), updatedAt: now };
    const next = tracks.map((t) => (t.id === track.id ? updated : t));
    setTracks(next);
    saveTracksLocal(next);
    if (currentTrackId === track.id) updateMediaSession(updated);
    if (firebaseConfig && syncStatus === 'connected') {
      await pushTrackToRemote(firebaseConfig.syncRoomKey, updated).catch(() => {});
    }
  };

  const deleteTracksByIds = async (ids: string[]) => {
    const idSet = new Set(ids);
    setExitingTrackIds((prev) => {
      const nextSet = new Set(prev);
      ids.forEach((id) => nextSet.add(id));
      return nextSet;
    });
    await new Promise((r) => setTimeout(r, 180));

    const now = Date.now();
    const next = tracks.map((t) => (idSet.has(t.id) ? { ...t, deleted: true, updatedAt: now } : t));
    setTracks(next);
    saveTracksLocal(next);
    setExitingTrackIds((prev) => {
      const nextSet = new Set(prev);
      ids.forEach((id) => nextSet.delete(id));
      return nextSet;
    });

    for (const id of ids) {
      await deleteAudioBlob(id);
      if (id === currentTrackId) {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.src = '';
        }
        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }
        setCurrentTrackId(null);
        setIsPlaying(false);
      }
    }

    if (firebaseConfig && syncStatus === 'connected') {
      for (const t of next.filter((x) => idSet.has(x.id))) {
        await pushTrackToRemote(firebaseConfig.syncRoomKey, t).catch(() => {});
      }
    }
  };

  const downloadTrackById = async (track: TrackRecord) => {
    const blob = await getAudioBlob(track.id);
    if (!blob) {
      setStatus('Chưa có tệp âm thanh cục bộ để tải.', true);
      return;
    }
    const safeName = track.title.replace(/[\\/:*?"<>|]/g, '_').trim() || `tiktok-audio-${track.id}`;
    try {
      await saveBlobFile(blob, `${safeName}.mp3`, 'audio/mpeg');
      setStatus(`Đã tải: ${safeName}.mp3`);
    } catch (err: any) {
      setStatus(`Lỗi tải tệp: ${err?.message}`, true);
    }
  };

  const handleReorder = async (fromId: string, toId: string) => {
    const list = [...visibleTracks];
    const fromIdx = list.findIndex((t) => t.id === fromId);
    const toIdx = list.findIndex((t) => t.id === toId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);

    const now = Date.now();
    const orderMap = new Map<string, number>();
    list.forEach((item, idx) => orderMap.set(item.id, idx));

    const next = tracks.map((t) =>
      orderMap.has(t.id) ? { ...t, sortOrder: orderMap.get(t.id), updatedAt: now } : t,
    );
    setTracks(next);
    saveTracksLocal(next);
  };

  // Trim & Export WAV
  const handleExportTrimmed = async () => {
    if (!currentTrack) {
      alert('Hãy chọn một bài hát trước!');
      return;
    }
    const blob = await getAudioBlob(currentTrack.id);
    if (!blob) return;
    const startSec = pointA ?? 0;
    const endSec = pointB ?? duration;
    if (endSec <= startSec) {
      alert('Khoảng cắt không hợp lệ!');
      return;
    }
    setStatus('Đang xử lý cắt đoạn âm thanh...');
    try {
      const tempCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const arrayBuf = await blob.arrayBuffer();
      const audioBuf = await tempCtx.decodeAudioData(arrayBuf);

      const sampleRate = audioBuf.sampleRate;
      const startOffset = Math.floor(startSec * sampleRate);
      const endOffset = Math.min(Math.floor(endSec * sampleRate), audioBuf.length);
      const frameCount = endOffset - startOffset;

      const trimmedBuf = tempCtx.createBuffer(audioBuf.numberOfChannels, frameCount, sampleRate);
      for (let ch = 0; ch < audioBuf.numberOfChannels; ch++) {
        const oldData = audioBuf.getChannelData(ch);
        const newData = trimmedBuf.getChannelData(ch);
        for (let i = 0; i < frameCount; i++) {
          newData[i] = oldData[startOffset + i];
        }
      }
      const wavBlob = audioBufferToWav(trimmedBuf);
      const safeName = currentTrack.title.replace(/[\\/:*?"<>|]/g, '_').trim() || 'cut-audio';
      await saveBlobFile(wavBlob, `${safeName}_cut.wav`, 'audio/wav');
      setStatus(`Đã tải đoạn cắt (${(endSec - startSec).toFixed(1)}s) về máy!`);
    } catch (err: any) {
      setStatus(`Lỗi cắt âm thanh: ${err?.message}`, true);
    }
  };

  // Backup & Restore
  const handleExportBackup = async () => {
    setIsBackupModalOpen(false);
    setStatus('Đang đóng gói dữ liệu sao lưu...');
    try {
      const serialized = [];
      for (const t of activeTracks) {
        const blob = await getAudioBlob(t.id);
        const base64Audio = blob ? await blobToDataUrl(blob) : null;
        serialized.push({ ...t, base64Audio });
      }
      const payload = {
        version: 2,
        exportedAt: new Date().toISOString(),
        playlists: activePlaylists,
        tracks: serialized,
      };
      const jsonBlob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      await saveBlobFile(jsonBlob, `TTMusic_Backup_${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
      setStatus(`Đã xuất file sao lưu (${activeTracks.length} bài hát)!`);
    } catch (err: any) {
      setStatus(`Lỗi sao lưu: ${err?.message}`, true);
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsBackupModalOpen(false);
    setStatus('Đang khôi phục dữ liệu...');
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.tracks)) throw new Error('File sao lưu không hợp lệ.');

      const now = Date.now();
      const importedPlaylists: PlaylistRecord[] = [...playlists];
      const catIdMap = new Map<string, string>();
      const sourceCats = Array.isArray(data.playlists) ? data.playlists : Array.isArray(data.categories) ? data.categories : [];

      for (const c of sourceCats) {
        const newPid = `cat_${now}_${Math.random().toString(36).slice(2, 6)}`;
        catIdMap.set(String(c.id), newPid);
        importedPlaylists.push({
          id: newPid,
          name: c.name || 'Mục nhạc',
          trackIds: [],
          updatedAt: now,
          deleted: false,
        });
      }

      const importedTracks: TrackRecord[] = [...tracks];
      let restoredCount = 0;
      for (const t of data.tracks) {
        const newTid = `trk_${now}_${restoredCount}_${Math.random().toString(36).slice(2, 6)}`;
        if (t.base64Audio) {
          const res = await fetch(t.base64Audio);
          const blob = await res.blob();
          await saveAudioBlob(newTid, blob);
        }
        const mappedPids: string[] = [];
        if (Array.isArray(t.playlistIds)) {
          for (const pid of t.playlistIds) {
            const mapped = catIdMap.get(String(pid));
            if (mapped) mappedPids.push(mapped);
          }
        } else if (t.categoryId && catIdMap.has(String(t.categoryId))) {
          mappedPids.push(catIdMap.get(String(t.categoryId))!);
        }

        importedTracks.push({
          id: newTid,
          title: t.title || 'Nhạc khôi phục',
          author: t.author || 'TikTok',
          sourceUrl: t.sourceUrl || '',
          audioUrl: t.audioUrl || '',
          coverUrl: t.coverUrl || t.cover || '',
          durationSec: t.durationSec || 0,
          playlistIds: mappedPids,
          createdAt: t.createdAt || now,
          updatedAt: now,
          deleted: false,
          hasLocalBlob: Boolean(t.base64Audio),
        });
        restoredCount++;
      }

      setPlaylists(importedPlaylists);
      setTracks(importedTracks);
      savePlaylistsLocal(importedPlaylists);
      saveTracksLocal(importedTracks);
      e.target.value = '';
      setStatus(`Đã khôi phục thành công ${restoredCount} bài hát!`);
    } catch (err: any) {
      setStatus(`Lỗi khôi phục: ${err?.message}`, true);
    }
  };

  const setSleepTimer = (minutes: number) => {
    setIsTimerModalOpen(false);
    if (audioRef.current) audioRef.current.volume = 1;
    if (!minutes || minutes <= 0) {
      timerEndRef.current = null;
      setTimerRemainSec(null);
      setStatus('Đã tắt hẹn giờ.');
      return;
    }
    timerEndRef.current = Date.now() + minutes * 60 * 1000;
    setTimerRemainSec(minutes * 60);
    setStatus(`Sẽ tự động tắt nhạc sau ${minutes} phút.`);
  };

  const canDrag = sortMode === 'custom' && !searchQuery.trim() && !isSelectMode;

  const showPlayer = activeTab === 'library' || activeTab === 'studio';

  return (
    <div
      className="relative mx-auto min-h-screen max-w-[600px] px-4"
      style={{
        paddingTop: 'calc(10px + env(safe-area-inset-top, 0px))',
        paddingBottom: showPlayer
          ? 'calc(210px + env(safe-area-inset-bottom, 0px))'
          : 'calc(76px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Lớp nền nghệ thuật đa tầng cố định theo chủ đề đang chọn */}
      <ThemeBackdrop preset={activeThemePreset} variant="fullscreen" />
      {/* Toast Notification */}
      {toastMsg && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
          <div
            className={`${toastLeaving ? 'toast-exit' : 'toast-enter'} flex max-w-full items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-md`}
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-card) 92%, transparent)',
              borderColor: toastMsg.isError ? 'var(--danger)' : 'var(--accent)',
              color: toastMsg.isError ? 'var(--danger)' : 'var(--text-main)',
              willChange: 'transform, opacity',
            }}
          >
            <CheckCircle2
              className="h-4 w-4 shrink-0"
              style={{ color: toastMsg.isError ? 'var(--danger)' : 'var(--accent)' }}
            />
            <span className="truncate">{toastMsg.text}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="mb-2 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight" style={{ color: 'var(--text-main)' }}>
            <img
              src="./logo.png?v=2"
              alt="TikTok Music"
              className="h-7 w-7 rounded-lg border object-contain p-0.5 shadow-sm tt-smooth hover:scale-105"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-card)',
              }}
            />
            <span>TikTok Music</span>
          </h1>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab('settings')}
              title="Trạng thái đồng bộ dữ liệu"
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tt-smooth active:scale-95"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isFetching
                    ? 'animate-pulse bg-slate-200'
                    : syncStatus === 'connected'
                      ? 'bg-emerald-500'
                      : syncStatus === 'error'
                        ? 'bg-red-500'
                        : 'bg-slate-400'
                }`}
              />
              <span className="hidden xs:inline sm:inline">
                {isFetching
                  ? 'Đang lưu...'
                  : syncStatus === 'connected'
                    ? 'Đã đồng bộ'
                    : syncStatus === 'error'
                      ? 'Lỗi đồng bộ'
                      : 'Lưu trên máy'}
              </span>
              <span className="xs:hidden sm:hidden">
                {syncStatus === 'connected' ? 'Đồng bộ' : 'Lưu máy'}
              </span>
            </button>
          </div>
        </div>

        {activeTab === 'library' && (
        <div className="grid grid-cols-4 gap-1.5">
          <button
            onClick={() => {
              setIsSelectMode((v) => !v);
              setSelectedIds(new Set());
            }}
            className="inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold tt-smooth active:scale-95"
            style={{
              backgroundColor: isSelectMode ? 'var(--accent)' : 'var(--bg-card)',
              borderColor: isSelectMode ? 'var(--accent)' : 'var(--border-color)',
              color: isSelectMode ? 'var(--accent-text)' : 'var(--text-main)',
            }}
          >
            {isSelectMode ? <X className="h-3.5 w-3.5" /> : <CheckSquare className="h-3.5 w-3.5" />}
            <span>{isSelectMode ? 'Hủy' : 'Chọn'}</span>
          </button>

          <button
            onClick={() => setIsTimerModalOpen(true)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold tt-smooth active:scale-95"
            style={{
              backgroundColor: timerRemainSec !== null ? 'var(--accent)' : 'var(--bg-card)',
              borderColor: timerRemainSec !== null ? 'var(--accent)' : 'var(--border-color)',
              color: timerRemainSec !== null ? 'var(--accent-text)' : 'var(--text-main)',
            }}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{timerRemainSec !== null ? formatTime(timerRemainSec) : 'Hẹn giờ'}</span>
          </button>

          <button
            onClick={() => localAudioInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold tt-smooth active:scale-95"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>File</span>
          </button>

          <button
            onClick={() => setIsBackupModalOpen(true)}
            title="Sao lưu / Khôi phục"
            className="inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold tt-smooth active:scale-95"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          >
            <Save className="h-3.5 w-3.5" />
            <span>Lưu</span>
          </button>
        </div>
        )}
      </header>

      <input
        ref={localAudioInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={handleLocalFiles}
      />
      <input
        ref={backupFileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleImportBackup}
      />

      {activeTab === 'studio' && (
        <AudioStudioView
          tracks={activeTracks}
          currentTrack={currentTrack}
          currentTime={currentTime}
          playbackRate={playbackRate}
          pointA={pointA}
          pointB={pointB}
          onChangeSpeed={(rate) => {
            setPlaybackRate(rate);
            if (audioRef.current) {
              audioRef.current.defaultPlaybackRate = rate;
              audioRef.current.playbackRate = rate;
            }
          }}
          onSetPointA={(sec) => setPointA(sec)}
          onSetPointB={(sec) => setPointB(sec)}
          onPlayTrackAt={async (trackId, startSec) => {
            await playTrackById(trackId);
            if (startSec !== undefined && audioRef.current) {
              setTimeout(() => {
                if (audioRef.current) audioRef.current.currentTime = startSec;
              }, 120);
            }
          }}
          onSaveCreatedTrack={async (blob, title, author, durationSec, coverUrl) => {
            const now = Date.now();
            const id = `studio_${now}_${Math.random().toString(36).slice(2, 6)}`;
            await saveAudioBlob(id, blob);
            const newTrack: TrackRecord = {
              id,
              title,
              author,
              sourceUrl: '',
              audioUrl: '',
              coverUrl,
              durationSec,
              playlistIds: selectedPlaylistId !== 'all' ? [selectedPlaylistId] : [],
              createdAt: now,
              updatedAt: now,
              deleted: false,
              hasLocalBlob: true,
            };
            const next = [newTrack, ...tracks];
            tracksRef.current = next;
            setTracks(next);
            saveTracksLocal(next);
            if (firebaseConfig && syncStatus === 'connected') {
              pushTrackToRemote(firebaseConfig.syncRoomKey, newTrack).catch(() => {});
            }
            setStatus(`Đã lưu "${title}" vào Thư viện!`);
            setActiveTab('library');
            await playTrackById(id);
          }}
          onNotify={(msg, isError) => setStatus(msg, isError)}
        />
      )}

      {activeTab === 'themes' && (
        <ThemeStoreView
          activeThemeId={activeThemePreset.id}
          onApplyTheme={handleApplyThemeId}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsView
          isLoudnessOn={isLoudnessOn}
          onToggleLoudness={() => {
            const next = !isLoudnessOn;
            setIsLoudnessOn(next);
            localStorage.setItem('tt_loudness_on', String(next));
          }}
          isNormOn={isNormOn}
          onToggleNorm={() => {
            const next = !isNormOn;
            setIsNormOn(next);
            localStorage.setItem('tt_norm_on', String(next));
          }}
          isBassOn={isBassOn}
          onToggleBass={() => {
            const next = !isBassOn;
            setIsBassOn(next);
            localStorage.setItem('tt_bass_on', String(next));
          }}
          isShakeEnabled={isShakeEnabled}
          onToggleShake={async () => {
            if (!isShakeEnabled && typeof (DeviceMotionEvent as any)?.requestPermission === 'function') {
              try {
                const perm = await (DeviceMotionEvent as any).requestPermission();
                if (perm !== 'granted') return;
              } catch {}
            }
            const next = !isShakeEnabled;
            setIsShakeEnabled(next);
            localStorage.setItem('tt_shake_on', String(next));
          }}
          isVisualizerOn={isVisualizerOn}
          onToggleVisualizer={() => {
            const next = !isVisualizerOn;
            setIsVisualizerOn(next);
            localStorage.setItem('tt_visualizer_on', String(next));
          }}
          syncStatus={syncStatus}
          savedFirebaseConfig={firebaseConfig}
          onSaveFirebaseConfig={async (cfg) => {
            saveFirebaseConfig(cfg);
            setFirebaseConfig(cfg);
            await setupFirebase(cfg);
          }}
          onForceSync={async () => {
            if (firebaseConfig) {
              await pushAllToRemote(firebaseConfig.syncRoomKey, tracks, playlists);
              setStatus('Đã đồng bộ dữ liệu lên Firebase!');
            }
          }}
          onExportBackup={handleExportBackup}
          onImportBackup={() => backupFileInputRef.current?.click()}
        />
      )}

      {activeTab === 'library' && (
      <>
      {/* URL Input (gọn gàng, bỏ nút Dán) */}
      <div className="mb-1.5 flex gap-1.5">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Nhập hoặc chia sẻ link TikTok..."
          className="min-w-0 flex-1 rounded-lg border px-3 py-1.5 text-xs outline-none tt-smooth"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-color)',
            color: 'var(--text-main)',
          }}
        />
        <button
          onClick={() => handleAddTrack()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold tt-smooth active:scale-95 disabled:opacity-60"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-text)',
          }}
        >
          {isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{isFetching ? 'Đang lấy...' : 'Lấy nhạc'}</span>
        </button>
      </div>

      {isFetching && (
        <div
          className="mb-1.5 h-1 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-input)' }}
        >
          <div
            className="animate-progress-slide h-full w-1/3 rounded-full"
            style={{ backgroundColor: 'var(--accent)' }}
          />
        </div>
      )}

      {statusMsg.text && (
        <div
          className="mb-1.5 min-h-[16px] px-1 text-[11px] font-medium"
          style={{ color: statusMsg.isError ? 'var(--danger)' : 'var(--text-muted)' }}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Search & Sort */}
      <div className="mb-2 flex gap-1.5">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tên bài hoặc tác giả..."
            className="w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          />
        </div>
        <select
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as SortMode)}
          className="rounded-lg border px-2 py-1.5 text-xs outline-none"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-color)',
            color: 'var(--text-main)',
          }}
        >
          <option value="newest">Mới nhất</option>
          <option value="oldest">Cũ nhất</option>
          <option value="az">Tên A → Z</option>
          <option value="custom">Thủ công</option>
        </select>
      </div>

      {/* Compact Folder Cards Shelf */}
      <section className="mb-2">
        <div className="mb-1.5 flex items-center justify-between">
          <span
            className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            <Folder className="h-3 w-3" />
            Thư mục ({activePlaylists.length + 1})
          </span>
          <button
            onClick={createPlaylist}
            className="tt-smooth inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold active:scale-95"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          >
            <Plus className="h-3 w-3" />
            Tạo mục
          </button>
        </div>

        <div className="scrollbar-none flex items-center gap-2 overflow-x-auto pb-1">
          {/* Compact Card Tất cả */}
          {(() => {
            const isAllActive = selectedPlaylistId === 'all';
            const firstAllCover = activeTracks.find((t) => t.coverUrl && !brokenCovers[t.id])?.coverUrl;
            return (
              <button
                type="button"
                onClick={() => {
                  setSelectedPlaylistId('all');
                  setSelectedIds(new Set());
                }}
                className="tt-smooth flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left active:scale-95"
                style={{
                  backgroundColor: isAllActive ? 'var(--accent)' : 'var(--bg-card)',
                  borderColor: isAllActive ? 'var(--accent)' : 'var(--border-color)',
                  color: isAllActive ? 'var(--accent-text)' : 'var(--text-main)',
                }}
              >
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border"
                  style={{
                    backgroundColor: isAllActive ? 'rgba(15, 23, 42, 0.12)' : 'var(--bg-input)',
                    borderColor: isAllActive ? 'rgba(15, 23, 42, 0.18)' : 'var(--border-color)',
                  }}
                >
                  {firstAllCover ? (
                    <img src={firstAllCover} alt="Tất cả" className="h-full w-full object-cover" />
                  ) : (
                    <Music className="h-3.5 w-3.5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold leading-tight">Tất cả</div>
                  <div
                    className="text-[10px] leading-tight"
                    style={{
                      color: isAllActive ? 'rgba(15, 23, 42, 0.72)' : 'var(--text-muted)',
                    }}
                  >
                    {activeTracks.length} bài
                  </div>
                </div>
              </button>
            );
          })()}

          {/* Compact Cards các thư mục tự tạo */}
          {activePlaylists.map((pl) => {
            const isActive = selectedPlaylistId === pl.id;
            const plTracks = activeTracks.filter((t) => Array.isArray(t.playlistIds) && t.playlistIds.includes(pl.id));
            const cover = plTracks.find((t) => t.coverUrl && !brokenCovers[t.id])?.coverUrl;

            return (
              <div
                key={pl.id}
                onClick={() => {
                  setSelectedPlaylistId(pl.id);
                  setSelectedIds(new Set());
                }}
                className="tt-smooth flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border py-1.5 pl-2.5 pr-1.5 text-left active:scale-95"
                style={{
                  backgroundColor: isActive ? 'var(--accent)' : 'var(--bg-card)',
                  borderColor: isActive ? 'var(--accent)' : 'var(--border-color)',
                  color: isActive ? 'var(--accent-text)' : 'var(--text-main)',
                }}
              >
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border"
                  style={{
                    backgroundColor: isActive ? 'rgba(15, 23, 42, 0.12)' : 'var(--bg-input)',
                    borderColor: isActive ? 'rgba(15, 23, 42, 0.18)' : 'var(--border-color)',
                  }}
                >
                  {cover ? (
                    <img src={cover} alt={pl.name} className="h-full w-full object-cover" />
                  ) : (
                    <Folder className="h-3.5 w-3.5" />
                  )}
                </div>
                <div className="max-w-[92px] min-w-0">
                  <div className="truncate text-xs font-bold leading-tight">{pl.name}</div>
                  <div
                    className="text-[10px] leading-tight"
                    style={{
                      color: isActive ? 'rgba(15, 23, 42, 0.72)' : 'var(--text-muted)',
                    }}
                  >
                    {plTracks.length} bài
                  </div>
                </div>
                <button
                  type="button"
                  title="Xóa mục"
                  onClick={(e) => deletePlaylist(e, pl.id)}
                  className="tt-smooth inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md hover:bg-red-500/20 hover:text-red-400 active:scale-90"
                  style={{
                    color: isActive ? 'rgba(15, 23, 42, 0.65)' : 'var(--text-muted)',
                  }}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Batch Toolbar */}
      {isSelectMode && (
        <div
          className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-color)',
          }}
        >
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const allSelected = visibleTracks.length > 0 && visibleTracks.every((t) => selectedIds.has(t.id));
                if (allSelected) {
                  setSelectedIds(new Set());
                } else {
                  setSelectedIds(new Set(visibleTracks.map((t) => t.id)));
                }
              }}
              className="rounded-lg border px-2.5 py-1 font-semibold"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-color)',
              }}
            >
              {visibleTracks.length > 0 && visibleTracks.every((t) => selectedIds.has(t.id))
                ? 'Bỏ chọn hết'
                : 'Chọn tất cả'}
            </button>
            <span>Đã chọn: {selectedIds.size}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              disabled={selectedIds.size === 0}
              onClick={() => setCatModalTrackIds(Array.from(selectedIds))}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold disabled:opacity-40"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
            >
              <Folder className="h-3.5 w-3.5" /> Mục
            </button>
            <button
              disabled={selectedIds.size === 0}
              onClick={async () => {
                for (const id of selectedIds) {
                  const t = tracks.find((item) => item.id === id);
                  if (t) {
                    await downloadTrackById(t);
                    await new Promise((r) => setTimeout(r, 300));
                  }
                }
                setIsSelectMode(false);
                setSelectedIds(new Set());
              }}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold disabled:opacity-40"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
            >
              <Download className="h-3.5 w-3.5" /> Tải
            </button>
            <button
              disabled={selectedIds.size === 0}
              onClick={async () => {
                if (!confirm(`Xóa vĩnh viễn ${selectedIds.size} bài hát đã chọn?`)) return;
                await deleteTracksByIds(Array.from(selectedIds));
                setIsSelectMode(false);
                setSelectedIds(new Set());
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/15 px-2.5 py-1 font-semibold text-red-400 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" /> Xóa
            </button>
          </div>
        </div>
      )}

      {/* Playlist Header */}
      <div
        className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider"
        style={{ color: 'var(--text-muted)' }}
      >
        <span>
          Mục: {activePlaylists.find((p) => p.id === selectedPlaylistId)?.name || 'Tất cả'}
        </span>
        <span>{visibleTracks.length} bài</span>
      </div>

      {/* Playlist */}
      <div className="flex flex-col gap-1.5">
        {visibleTracks.length === 0 ? (
          <div
            className="animate-fade-in-up flex flex-col items-center rounded-2xl border px-5 py-10 text-center shadow-lg"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div
              className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl shadow-md"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
            >
              <Music className="h-7 w-7" />
            </div>
            <div className="mb-1 text-sm font-bold" style={{ color: 'var(--text-main)' }}>
              Chưa có bài hát nào
            </div>
            <p className="mb-4 max-w-[280px] text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Dán liên kết video TikTok hoặc chọn tệp MP3 có sẵn trên thiết bị để phát ngoại tuyến.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={handlePaste}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold tt-smooth active:scale-95"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                Dán link TikTok
              </button>
              <button
                onClick={() => localAudioInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold tt-smooth active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-main)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Nhập file từ máy
              </button>
            </div>
          </div>
        ) : (
          visibleTracks.map((t, index) => {
            const isCurrent = t.id === currentTrackId;
            const isSelected = isSelectMode && selectedIds.has(t.id);
            const catObj = activePlaylists.find((p) => Array.isArray(t.playlistIds) && t.playlistIds.includes(p.id));
            const hasCover = Boolean(t.coverUrl) && !brokenCovers[t.id];

            return (
              <div
                key={t.id}
                data-track-id={t.id}
                draggable={canDrag}
                onDragStart={() => {
                  dragSrcIdRef.current = t.id;
                }}
                onDragOver={(e) => {
                  if (canDrag) e.preventDefault();
                }}
                onDrop={() => {
                  if (canDrag && dragSrcIdRef.current && dragSrcIdRef.current !== t.id) {
                    handleReorder(dragSrcIdRef.current, t.id);
                  }
                  dragSrcIdRef.current = null;
                }}
                className={`group tt-smooth animate-track-enter flex items-center gap-2 rounded-xl border px-2 py-1.5 shadow-sm backdrop-blur-xs ${
                  exitingTrackIds.has(t.id) ? 'track-exiting' : ''
                }`}
                style={{
                  animationDelay: `${index < 10 ? index * 30 : 0}ms`,
                  backgroundColor:
                    isCurrent || isSelected
                      ? 'color-mix(in srgb, var(--bg-input) 82%, transparent)'
                      : 'color-mix(in srgb, var(--bg-card) 74%, transparent)',
                  borderColor: isCurrent || isSelected ? 'var(--accent)' : 'var(--border-color)',
                  willChange: isCurrent ? 'transform' : undefined,
                }}
              >
                {canDrag && (
                  <div
                    className="cursor-grab touch-none p-1"
                    style={{ color: 'var(--text-muted)' }}
                    onTouchStart={() => {
                      dragSrcIdRef.current = t.id;
                    }}
                    onTouchEnd={(e) => {
                      const touch = e.changedTouches[0];
                      const el = document
                        .elementFromPoint(touch.clientX, touch.clientY)
                        ?.closest('[data-track-id]') as HTMLElement | null;
                      const targetId = el?.dataset.trackId;
                      if (dragSrcIdRef.current && targetId && dragSrcIdRef.current !== targetId) {
                        handleReorder(dragSrcIdRef.current, targetId);
                      }
                      dragSrcIdRef.current = null;
                    }}
                  >
                    <GripVertical className="h-4 w-4" />
                  </div>
                )}

                {isSelectMode && (
                  <button
                    onClick={() => {
                      const next = new Set(selectedIds);
                      if (next.has(t.id)) next.delete(t.id);
                      else next.add(t.id);
                      setSelectedIds(next);
                    }}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition duration-150"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent)' : 'transparent',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--text-muted)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    {isSelected && <Check className="h-3 w-3" />}
                  </button>
                )}

                <div
                  onClick={() => {
                    if (isSelectMode) {
                      const next = new Set(selectedIds);
                      if (next.has(t.id)) next.delete(t.id);
                      else next.add(t.id);
                      setSelectedIds(next);
                    } else {
                      playTrackById(t.id);
                    }
                  }}
                  className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border"
                  style={{
                    borderColor: isCurrent ? 'var(--accent)' : 'var(--border-color)',
                    backgroundColor: 'var(--bg-input)',
                  }}
                >
                  {hasCover ? (
                    <img
                      src={t.coverUrl}
                      onError={() => setBrokenCovers((prev) => ({ ...prev, [t.id]: true }))}
                      alt={t.title}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  ) : (
                    <Music className="h-5 w-5" style={{ color: 'var(--accent)' }} />
                  )}

                  {!(isCurrent && isPlaying) && !isSelectMode && (
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/45 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <Play className="ml-0.5 h-5 w-5 text-slate-100" />
                    </div>
                  )}

                  {isCurrent && isPlaying && (
                    <div className="absolute inset-0 flex items-end justify-center gap-0.5 bg-slate-950/60 pb-2.5">
                      <span className="eq-bar-1 w-0.5 rounded bg-slate-200" />
                      <span className="eq-bar-2 w-0.5 rounded bg-slate-400" />
                      <span className="eq-bar-3 w-0.5 rounded bg-slate-200" />
                    </div>
                  )}
                </div>

                <div
                  onClick={() => {
                    if (isSelectMode) {
                      const next = new Set(selectedIds);
                      if (next.has(t.id)) next.delete(t.id);
                      else next.add(t.id);
                      setSelectedIds(next);
                    } else {
                      playTrackById(t.id);
                    }
                  }}
                  className="min-w-0 flex-1 cursor-pointer"
                >
                  <div className="truncate text-[13px] font-semibold leading-tight" style={{ color: 'var(--text-main)' }}>
                    {t.title}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="min-w-0 truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {t.author}
                    </span>
                    {t.durationSec > 0 && (
                      <span className="shrink-0 text-[10px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        • {formatTime(t.durationSec)}
                      </span>
                    )}
                    {selectedPlaylistId === 'all' && catObj && (
                      <span
                        className="shrink-0 rounded px-1.5 py-0.5 text-[9px]"
                        style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-muted)' }}
                      >
                        {catObj.name}
                      </span>
                    )}
                  </div>
                </div>

                {!isSelectMode && (
                  <div className="flex shrink-0 items-center gap-0" style={{ color: 'var(--text-muted)' }}>
                    <button
                      onClick={() => downloadTrackById(t)}
                      title="Tải file MP3"
                      className="rounded-lg p-1 transition duration-150 hover:bg-slate-500/15 active:scale-90"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setCatModalTrackIds([t.id])}
                      title="Chuyển mục"
                      className="rounded-lg p-1 transition duration-150 hover:bg-slate-500/15 active:scale-90"
                    >
                      <Folder className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => renameTrack(t)}
                      title="Đổi tên"
                      className="rounded-lg p-1 transition duration-150 hover:bg-slate-500/15 active:scale-90"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => deleteTracksByIds([t.id])}
                      title="Xóa"
                      className="rounded-lg p-1 transition duration-150 hover:bg-red-500/15 hover:text-red-400 active:scale-90"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      </>
      )}

      {/* Category Modal */}
      {catModalTrackIds && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          onClick={() => setCatModalTrackIds(null)}
        >
          <div
            className="w-full max-w-[350px] rounded-2xl border p-4 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-3 text-base font-bold">
              {catModalTrackIds.length > 1
                ? `Chuyển ${catModalTrackIds.length} bài vào mục`
                : 'Chọn mục cho bài hát'}
            </h3>
            <div className="mb-3 flex max-h-60 flex-col gap-2 overflow-y-auto">
              <button
                onClick={() => assignTracksToPlaylist(null)}
                className="rounded-xl border px-3 py-2.5 text-left text-sm"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
              >
                Không thuộc mục riêng (Chỉ ở Tất cả)
              </button>
              {activePlaylists.map((pl) => (
                <button
                  key={pl.id}
                  onClick={() => assignTracksToPlaylist(pl.id)}
                  className="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
                >
                  <Folder className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  <span>{pl.name}</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => setCatModalTrackIds(null)}
              className="w-full rounded-xl border py-2 text-sm font-semibold"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Sleep Timer Modal */}
      {isTimerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          onClick={() => setIsTimerModalOpen(false)}
        >
          <div
            className="w-full max-w-[350px] rounded-2xl border p-4 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
              <Clock className="h-4 w-4" style={{ color: 'var(--accent)' }} /> Hẹn giờ tắt nhạc (Fade-out)
            </h3>
            <div className="mb-3 flex flex-col gap-2">
              {[0, 15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  onClick={() => setSleepTimer(m)}
                  className="rounded-xl border px-3 py-2.5 text-left text-sm"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
                >
                  {m === 0 ? 'Tắt hẹn giờ' : `${m} phút`}
                </button>
              ))}
              <button
                onClick={() => {
                  const mins = parseInt(prompt('Nhập số phút hẹn giờ tắt nhạc:') || '', 10);
                  if (mins > 0) setSleepTimer(mins);
                }}
                className="rounded-xl border px-3 py-2.5 text-left text-sm"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
              >
                Nhập số phút tùy chỉnh...
              </button>
            </div>
            <button
              onClick={() => setIsTimerModalOpen(false)}
              className="w-full rounded-xl border py-2 text-sm font-semibold"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Backup Modal */}
      {isBackupModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          onClick={() => setIsBackupModalOpen(false)}
        >
          <div
            className="w-full max-w-[350px] rounded-2xl border p-4 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-2 flex items-center gap-2 text-base font-bold">
              <Save className="h-4 w-4" style={{ color: 'var(--accent)' }} /> Sao lưu & Khôi phục
            </h3>
            <p className="mb-3 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Xuất toàn bộ danh sách nhạc và phân mục ra 1 file dự phòng để chuyển sang thiết bị khác.
            </p>
            <div className="mb-3 flex flex-col gap-2">
              <button
                onClick={handleExportBackup}
                className="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
              >
                <Upload className="h-4 w-4" style={{ color: 'var(--accent)' }} /> Xuất file sao lưu (.json)
              </button>
              <button
                onClick={() => backupFileInputRef.current?.click()}
                className="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
              >
                <Download className="h-4 w-4" style={{ color: 'var(--accent)' }} /> Khôi phục từ file sao lưu
              </button>
            </div>
            <button
              onClick={() => setIsBackupModalOpen(false)}
              className="w-full rounded-xl border py-2 text-sm font-semibold"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Bottom Player (hiện ở tab Thư viện & Chỉnh nhạc; ẩn ở tab Chủ đề & Cài đặt) */}
      {showPlayer && (
      <PlayerControls
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        loopMode={loopMode}
        isShuffle={isShuffle}
        isStudioActive={activeTab === 'studio'}
        isVisualizerOn={isVisualizerOn}
        canvasRef={canvasRef}
        onTogglePlay={togglePlay}
        onPrev={prevTrack}
        onNext={nextTrack}
        onToggleShuffle={() => {
          const next = !isShuffle;
          setIsShuffle(next);
          localStorage.setItem('tt_is_shuffle', String(next));
        }}
        onToggleLoop={() => {
          const next: LoopMode = loopMode === 'one' ? 'all' : loopMode === 'all' ? 'off' : 'one';
          setLoopMode(next);
          localStorage.setItem('tt_repeat_mode', next);
        }}
        onSeek={(percent) => {
          if (audioRef.current && duration > 0) {
            audioRef.current.currentTime = (percent / 100) * duration;
          }
        }}
        onOpenStudio={() => {
          setActiveTab((prev) => (prev === 'studio' ? 'library' : 'studio'));
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
      )}

      {/* Bottom Navigation Tab Bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-xl"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-card) 86%, transparent)',
          borderColor: 'var(--border-color)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div className="mx-auto grid h-[54px] max-w-[600px] grid-cols-4">
          {(
            [
              { id: 'library', label: 'Thư viện', icon: Music },
              { id: 'studio', label: 'Chỉnh nhạc', icon: Scissors },
              { id: 'themes', label: 'Chủ đề', icon: Palette },
              { id: 'settings', label: 'Cài đặt', icon: Settings },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="tt-smooth relative flex flex-col items-center justify-center gap-0.5 active:scale-95"
                style={{
                  color: active ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {active && (
                  <span
                    className="absolute top-0 h-0.5 w-8 rounded-b-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
                <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.4 : 1.8} />
                <span className={`text-[10px] ${active ? 'font-bold' : 'font-medium'}`}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <audio ref={audioRef} crossOrigin="anonymous" />
    </div>
  );
}
