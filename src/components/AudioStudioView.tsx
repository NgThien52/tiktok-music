import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Layers,
  Loader2,
  Music,
  Play,
  Plus,
  Save,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { TrackRecord } from '../models/types';
import { audioBufferToWav, formatTime, saveBlobFile } from '../services/audioUtils';
import { getAudioBlob } from '../services/storage';

interface AudioStudioViewProps {
  tracks: TrackRecord[];
  currentTrack: TrackRecord | null;
  currentTime: number;
  playbackRate: number;
  pointA: number | null;
  pointB: number | null;
  onChangeSpeed: (rate: number) => void;
  onSetPointA: (sec: number | null) => void;
  onSetPointB: (sec: number | null) => void;
  onPlayTrackAt: (trackId: string, startSec?: number) => void;
  onSaveCreatedTrack: (blob: Blob, title: string, author: string, durationSec: number, coverUrl?: string) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

type StudioSubTab = 'trim' | 'merge';

export const AudioStudioView: React.FC<AudioStudioViewProps> = ({
  tracks,
  currentTrack,
  currentTime,
  playbackRate,
  pointA,
  pointB,
  onChangeSpeed,
  onSetPointA,
  onSetPointB,
  onPlayTrackAt,
  onSaveCreatedTrack,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTab>('trim');
  const [selectedTrackId, setSelectedTrackId] = useState<string>(currentTrack?.id || tracks[0]?.id || '');

  // Trim state
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(0);
  const [trackDuration, setTrackDuration] = useState<number>(0);
  const [fadeIn, setFadeIn] = useState<boolean>(false);
  const [fadeOut, setFadeOut] = useState<boolean>(true);
  const [trimOutputTitle, setTrimOutputTitle] = useState<string>('');
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [isLoadingWave, setIsLoadingWave] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Merge state
  const [mergeQueueIds, setMergeQueueIds] = useState<string[]>(() =>
    tracks.slice(0, 2).map((t) => t.id),
  );
  const [crossfadeSec, setCrossfadeSec] = useState<number>(1.5);
  const [mergeTitle, setMergeTitle] = useState<string>('Mashup TikTok');

  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Đồng bộ bài mặc định khi người dùng đổi bài hoặc mới mở tab
  useEffect(() => {
    if (!selectedTrackId && (currentTrack?.id || tracks[0]?.id)) {
      setSelectedTrackId(currentTrack?.id || tracks[0].id);
    }
  }, [currentTrack?.id, selectedTrackId, tracks]);

  const activeEditTrack = useMemo(
    () => tracks.find((t) => t.id === selectedTrackId) || currentTrack || tracks[0] || null,
    [tracks, selectedTrackId, currentTrack],
  );

  // Giải mã sóng âm của bài đang chọn
  useEffect(() => {
    let cancelled = false;
    if (!activeEditTrack) {
      setWaveformPeaks([]);
      setTrackDuration(0);
      setTrimStart(0);
      setTrimEnd(0);
      return;
    }

    setTrimOutputTitle(`${activeEditTrack.title} (Cắt)`);
    setIsLoadingWave(true);

    (async () => {
      try {
        const blob = await getAudioBlob(activeEditTrack.id);
        if (!blob || cancelled) return;
        const arrayBuf = await blob.arrayBuffer();
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new Ctx();
        try {
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          if (cancelled) return;
          const dur = decoded.duration || activeEditTrack.durationSec || 0;
          setTrackDuration(dur);

          // Nếu là bài đang phát và đã có A-B thì lấy theo A-B, ngược lại lấy cả bài
          if (currentTrack?.id === activeEditTrack.id && (pointA !== null || pointB !== null)) {
            setTrimStart(pointA ?? 0);
            setTrimEnd(pointB ?? dur);
          } else {
            setTrimStart(0);
            setTrimEnd(dur);
          }

          // Rút gọn thành 72 cột sóng âm
          const chData = decoded.getChannelData(0);
          const samples = 72;
          const blockSize = Math.max(1, Math.floor(chData.length / samples));
          const peaks: number[] = [];
          let maxPeak = 0.01;
          for (let i = 0; i < samples; i++) {
            const start = i * blockSize;
            let sum = 0;
            const step = Math.max(1, Math.floor(blockSize / 64));
            let count = 0;
            for (let j = 0; j < blockSize && start + j < chData.length; j += step) {
              sum += Math.abs(chData[start + j]);
              count++;
            }
            const avg = count > 0 ? sum / count : 0;
            peaks.push(avg);
            if (avg > maxPeak) maxPeak = avg;
          }
          setWaveformPeaks(peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak))));
        } finally {
          ctx.close().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setWaveformPeaks([]);
          setTrackDuration(activeEditTrack.durationSec || 0);
          setTrimStart(0);
          setTrimEnd(activeEditTrack.durationSec || 0);
        }
      } finally {
        if (!cancelled) setIsLoadingWave(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEditTrack?.id]);

  // Vẽ Waveform lên canvas
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas || waveformPeaks.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const style = getComputedStyle(document.documentElement);
    const accentRgb = style.getPropertyValue('--accent-rgb').trim() || '226, 232, 240';
    const isLight = document.documentElement.classList.contains('theme-light');

    const count = waveformPeaks.length;
    const gap = 2 * dpr;
    const barW = Math.max(1.5 * dpr, (canvas.width - gap * (count - 1)) / count);
    const startRatio = trackDuration > 0 ? trimStart / trackDuration : 0;
    const endRatio = trackDuration > 0 ? trimEnd / trackDuration : 1;

    // Tô nền vùng chọn A-B
    const regionX = startRatio * canvas.width;
    const regionW = Math.max(2 * dpr, (endRatio - startRatio) * canvas.width);
    ctx.fillStyle = `rgba(${accentRgb}, 0.14)`;
    ctx.fillRect(regionX, 0, regionW, canvas.height);

    for (let i = 0; i < count; i++) {
      const ratio = i / count;
      const inRegion = ratio >= startRatio && ratio <= endRatio;
      const h = Math.max(4 * dpr, waveformPeaks[i] * canvas.height * 0.84);
      const x = i * (barW + gap);
      const y = (canvas.height - h) / 2;

      ctx.fillStyle = inRegion
        ? `rgba(${accentRgb}, 0.92)`
        : isLight
          ? 'rgba(100, 116, 139, 0.28)'
          : 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath();
      ctx.roundRect(x, y, barW, h, 2 * dpr);
      ctx.fill();
    }

    // Vạch thời gian đang phát nếu trùng bài
    if (currentTrack?.id === activeEditTrack?.id && trackDuration > 0) {
      const playX = Math.min(1, Math.max(0, currentTime / trackDuration)) * canvas.width;
      ctx.fillStyle = `rgba(${accentRgb}, 1)`;
      ctx.fillRect(playX - 1 * dpr, 0, 2 * dpr, canvas.height);
    }
  }, [waveformPeaks, trimStart, trimEnd, trackDuration, currentTime, currentTrack?.id, activeEditTrack?.id]);

  // Xử lý cắt + tốc độ + fade-in/fade-out bằng OfflineAudioContext
  const renderTrimmedWav = async (): Promise<{ blob: Blob; durationSec: number } | null> => {
    if (!activeEditTrack) return null;
    const rawBlob = await getAudioBlob(activeEditTrack.id);
    if (!rawBlob) {
      onNotify('Bài hát này chưa có file âm thanh cục bộ trên máy!', true);
      return null;
    }

    const arrayBuf = await rawBlob.arrayBuffer();
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const decodeCtx = new Ctx();
    let decoded: AudioBuffer;
    try {
      decoded = await decodeCtx.decodeAudioData(arrayBuf.slice(0));
    } finally {
      decodeCtx.close().catch(() => {});
    }

    const safeStart = Math.max(0, Math.min(trimStart, decoded.duration - 0.2));
    const safeEnd = Math.max(safeStart + 0.2, Math.min(trimEnd || decoded.duration, decoded.duration));
    const sourceSliceDur = safeEnd - safeStart;
    const rate = Math.max(0.5, Math.min(2.0, playbackRate));
    const outDuration = sourceSliceDur / rate;

    const sampleRate = decoded.sampleRate;
    const outFrames = Math.max(1, Math.ceil(outDuration * sampleRate));
    const offline = new OfflineAudioContext(decoded.numberOfChannels, outFrames, sampleRate);

    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.playbackRate.value = rate;

    const gain = offline.createGain();
    gain.gain.setValueAtTime(1, 0);

    if (fadeIn && outDuration > 0.6) {
      const fi = Math.min(1.5, outDuration * 0.35);
      gain.gain.setValueAtTime(0.001, 0);
      gain.gain.linearRampToValueAtTime(1, fi);
    }
    if (fadeOut && outDuration > 0.6) {
      const fo = Math.min(2.0, outDuration * 0.35);
      gain.gain.setValueAtTime(1, Math.max(0, outDuration - fo));
      gain.gain.linearRampToValueAtTime(0.001, outDuration);
    }

    src.connect(gain);
    gain.connect(offline.destination);
    src.start(0, safeStart, sourceSliceDur);

    const rendered = await offline.startRendering();
    const wavBlob = audioBufferToWav(rendered);
    return { blob: wavBlob, durationSec: Math.round(outDuration) };
  };

  const handleTrimAction = async (mode: 'library' | 'download') => {
    if (!activeEditTrack) return;
    setIsProcessing(true);
    try {
      const result = await renderTrimmedWav();
      if (!result) return;
      const finalTitle = trimOutputTitle.trim() || `${activeEditTrack.title} (Cắt)`;
      if (mode === 'library') {
        await onSaveCreatedTrack(
          result.blob,
          finalTitle,
          activeEditTrack.author || 'Audio Studio',
          result.durationSec,
          activeEditTrack.coverUrl,
        );
      } else {
        const safeName = `${finalTitle.replace(/[^a-zA-Z0-9\u00C0-\u1EF9\s-_]/g, '').trim() || 'cut'}.wav`;
        const target = await saveBlobFile(result.blob, safeName, 'audio/wav');
        onNotify(target === 'android' ? 'Đã lưu đoạn cắt vào thư mục Downloads!' : 'Đã tải file đoạn cắt (.wav)!');
      }
    } catch {
      onNotify('Lỗi khi xử lý cắt nhạc!', true);
    } finally {
      setIsProcessing(false);
    }
  };

  // Ghép nhiều bài hát nối tiếp (có Crossfade mượt)
  const renderMergedWav = async (): Promise<{ blob: Blob; durationSec: number } | null> => {
    const queueTracks = mergeQueueIds
      .map((id) => tracks.find((t) => t.id === id))
      .filter((t): t is TrackRecord => Boolean(t));
    if (queueTracks.length < 2) {
      onNotify('Hãy chọn ít nhất 2 bài hát để ghép!', true);
      return null;
    }

    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const decodeCtx = new Ctx();
    const buffers: AudioBuffer[] = [];

    try {
      for (const t of queueTracks) {
        const b = await getAudioBlob(t.id);
        if (!b) {
          onNotify(`Bài "${t.title}" chưa có tệp ngoại tuyến trên máy!`, true);
          return null;
        }
        const ab = await b.arrayBuffer();
        const decoded = await decodeCtx.decodeAudioData(ab.slice(0));
        buffers.push(decoded);
      }
    } finally {
      decodeCtx.close().catch(() => {});
    }

    const sampleRate = buffers[0].sampleRate;
    const channels = Math.max(1, Math.min(2, Math.max(...buffers.map((b) => b.numberOfChannels))));

    // Tính tổng thời lượng sau crossfade
    let totalDur = 0;
    const startOffsets: number[] = [];
    for (let i = 0; i < buffers.length; i++) {
      if (i === 0) {
        startOffsets.push(0);
        totalDur = buffers[0].duration;
      } else {
        const overlap = Math.min(crossfadeSec, buffers[i - 1].duration * 0.4, buffers[i].duration * 0.4);
        const startAt = Math.max(0, totalDur - overlap);
        startOffsets.push(startAt);
        totalDur = startAt + buffers[i].duration;
      }
    }

    const totalFrames = Math.max(1, Math.ceil(totalDur * sampleRate));
    const offline = new OfflineAudioContext(channels, totalFrames, sampleRate);

    for (let i = 0; i < buffers.length; i++) {
      const buf = buffers[i];
      const startAt = startOffsets[i];
      const src = offline.createBufferSource();
      src.buffer = buf;

      const gain = offline.createGain();
      gain.gain.setValueAtTime(1, startAt);

      if (i > 0 && crossfadeSec > 0) {
        const fadeInDur = Math.min(crossfadeSec, buffers[i - 1].duration * 0.4, buf.duration * 0.4);
        if (fadeInDur > 0.05) {
          gain.gain.setValueAtTime(0.001, startAt);
          gain.gain.linearRampToValueAtTime(1, startAt + fadeInDur);
        }
      }

      if (i < buffers.length - 1 && crossfadeSec > 0) {
        const fadeOutDur = Math.min(crossfadeSec, buf.duration * 0.4, buffers[i + 1].duration * 0.4);
        if (fadeOutDur > 0.05) {
          const fadeOutStart = Math.max(startAt, startAt + buf.duration - fadeOutDur);
          gain.gain.setValueAtTime(1, fadeOutStart);
          gain.gain.linearRampToValueAtTime(0.001, startAt + buf.duration);
        }
      }

      src.connect(gain);
      gain.connect(offline.destination);
      src.start(startAt);
    }

    const rendered = await offline.startRendering();
    const wavBlob = audioBufferToWav(rendered);
    return { blob: wavBlob, durationSec: Math.round(totalDur) };
  };

  const handleMergeAction = async (mode: 'library' | 'download') => {
    setIsProcessing(true);
    try {
      const result = await renderMergedWav();
      if (!result) return;
      const finalTitle = mergeTitle.trim() || `Mashup (${mergeQueueIds.length} bài)`;
      const firstTrack = tracks.find((t) => t.id === mergeQueueIds[0]);
      if (mode === 'library') {
        await onSaveCreatedTrack(
          result.blob,
          finalTitle,
          'Audio Studio • Ghép nhạc',
          result.durationSec,
          firstTrack?.coverUrl,
        );
      } else {
        const safeName = `${finalTitle.replace(/[^a-zA-Z0-9\u00C0-\u1EF9\s-_]/g, '').trim() || 'mashup'}.wav`;
        const target = await saveBlobFile(result.blob, safeName, 'audio/wav');
        onNotify(target === 'android' ? 'Đã lưu file ghép vào Downloads!' : 'Đã tải file ghép (.wav)!');
      }
    } catch {
      onNotify('Lỗi khi ghép nhạc!', true);
    } finally {
      setIsProcessing(false);
    }
  };

  const moveMergeItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= mergeQueueIds.length) return;
    const next = [...mergeQueueIds];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setMergeQueueIds(next);
  };

  return (
    <div className="animate-track-enter flex flex-col gap-3">
      {/* Header Studio */}
      <div className="flex items-center justify-between">
        <h2 className="inline-flex items-center gap-2 text-base font-bold" style={{ color: 'var(--text-main)' }}>
          <Scissors className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          Phòng Chỉnh Nhạc
        </h2>
        <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
          Cắt • Hiệu ứng • Ghép bài
        </span>
      </div>

      {/* Segmented Switch: Cắt & Hiệu ứng | Ghép nhạc */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-xl border p-1 backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-card) 82%, transparent)',
          borderColor: 'var(--border-color)',
        }}
      >
        <button
          type="button"
          onClick={() => setSubTab('trim')}
          className="tt-smooth inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold active:scale-95"
          style={{
            backgroundColor: subTab === 'trim' ? 'var(--accent)' : 'transparent',
            color: subTab === 'trim' ? 'var(--accent-text)' : 'var(--text-muted)',
          }}
        >
          <Scissors className="h-3.5 w-3.5" />
          Cắt & Hiệu ứng
        </button>
        <button
          type="button"
          onClick={() => setSubTab('merge')}
          className="tt-smooth inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold active:scale-95"
          style={{
            backgroundColor: subTab === 'merge' ? 'var(--accent)' : 'transparent',
            color: subTab === 'merge' ? 'var(--accent-text)' : 'var(--text-muted)',
          }}
        >
          <Layers className="h-3.5 w-3.5" />
          Ghép nhiều bài
        </button>
      </div>

      {tracks.length === 0 ? (
        <div
          className="rounded-2xl border px-4 py-10 text-center text-xs backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-card) 78%, transparent)',
            borderColor: 'var(--border-color)',
            color: 'var(--text-muted)',
          }}
        >
          <Music className="mx-auto mb-2 h-8 w-8 opacity-60" style={{ color: 'var(--accent)' }} />
          Chưa có bài hát nào trong thư viện để chỉnh sửa.
        </div>
      ) : subTab === 'trim' ? (
        <>
          {/* Chọn bài hát */}
          <div
            className="rounded-2xl border p-3 backdrop-blur-md"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-card) 80%, transparent)',
              borderColor: 'var(--border-color)',
            }}
          >
            <label className="mb-1.5 block text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              Chọn bài hát cần cắt / chỉnh hiệu ứng
            </label>
            <select
              value={activeEditTrack?.id || ''}
              onChange={(e) => setSelectedTrackId(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-xs font-semibold outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            >
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({formatTime(t.durationSec)})
                </option>
              ))}
            </select>

            {/* Biểu đồ sóng âm thực tế */}
            <div
              className="relative mt-3 h-20 w-full overflow-hidden rounded-xl border"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-main) 75%, transparent)',
                borderColor: 'var(--border-color)',
              }}
            >
              {isLoadingWave ? (
                <div className="flex h-full items-center justify-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <Loader2 className="h-4 w-4 animate-spin" /> Đang đọc sóng âm...
                </div>
              ) : (
                <canvas ref={waveCanvasRef} className="h-full w-full" />
              )}
            </div>

            {/* Thanh chỉnh điểm A & điểm B */}
            <div className="mt-3 space-y-2.5 text-xs">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-semibold" style={{ color: 'var(--text-main)' }}>
                    Điểm đầu (A): <strong style={{ color: 'var(--accent)' }}>{formatTime(trimStart)}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(0, trimStart - 1);
                        setTrimStart(next);
                        if (currentTrack?.id === activeEditTrack?.id) onSetPointA(next);
                      }}
                      className="rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
                    >
                      -1s
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(Math.max(0, trimEnd - 0.5), trimStart + 1);
                        setTrimStart(next);
                        if (currentTrack?.id === activeEditTrack?.id) onSetPointA(next);
                      }}
                      className="rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
                    >
                      +1s
                    </button>
                    {currentTrack?.id === activeEditTrack?.id && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.min(currentTime, Math.max(0, trimEnd - 0.5));
                          setTrimStart(next);
                          onSetPointA(next);
                        }}
                        className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                      >
                        Lấy giây phát
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.5, trackDuration)}
                  step={0.1}
                  value={trimStart}
                  onChange={(e) => {
                    const val = Math.min(parseFloat(e.target.value), Math.max(0, trimEnd - 0.5));
                    setTrimStart(val);
                    if (currentTrack?.id === activeEditTrack?.id) onSetPointA(val);
                  }}
                  className="h-1.5 w-full cursor-pointer"
                  style={{ accentColor: 'var(--accent)' }}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-semibold" style={{ color: 'var(--text-main)' }}>
                    Điểm cuối (B): <strong style={{ color: 'var(--accent)' }}>{formatTime(trimEnd)}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(trimStart + 0.5, trimEnd - 1);
                        setTrimEnd(next);
                        if (currentTrack?.id === activeEditTrack?.id) onSetPointB(next);
                      }}
                      className="rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
                    >
                      -1s
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(trackDuration, trimEnd + 1);
                        setTrimEnd(next);
                        if (currentTrack?.id === activeEditTrack?.id) onSetPointB(next);
                      }}
                      className="rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
                    >
                      +1s
                    </button>
                    {currentTrack?.id === activeEditTrack?.id && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.max(trimStart + 0.5, currentTime);
                          setTrimEnd(next);
                          onSetPointB(next);
                        }}
                        className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                      >
                        Lấy giây phát
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.5, trackDuration)}
                  step={0.1}
                  value={trimEnd}
                  onChange={(e) => {
                    const val = Math.max(parseFloat(e.target.value), trimStart + 0.5);
                    setTrimEnd(val);
                    if (currentTrack?.id === activeEditTrack?.id) onSetPointB(val);
                  }}
                  className="h-1.5 w-full cursor-pointer"
                  style={{ accentColor: 'var(--accent)' }}
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Độ dài đoạn cắt: <strong style={{ color: 'var(--text-main)' }}>{formatTime(Math.max(0, (trimEnd - trimStart) / playbackRate))}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!activeEditTrack) return;
                      onSetPointA(trimStart);
                      onSetPointB(trimEnd);
                      onPlayTrackAt(activeEditTrack.id, trimStart);
                    }}
                    className="tt-smooth inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold active:scale-95"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)', color: 'var(--text-main)' }}
                  >
                    <Play className="h-3 w-3" style={{ color: 'var(--accent)' }} /> Nghe thử
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTrimStart(0);
                      setTrimEnd(trackDuration);
                      onSetPointA(null);
                      onSetPointB(null);
                    }}
                    className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}
                  >
                    Đặt lại
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Hiệu ứng tốc độ & Fade */}
          <div
            className="space-y-2.5 rounded-2xl border p-3 text-xs backdrop-blur-md"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-card) 80%, transparent)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: 'var(--text-main)' }}>
                <SlidersHorizontal className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Tốc độ & Phong cách ({playbackRate.toFixed(2)}x)
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.05"
              value={playbackRate}
              onChange={(e) => onChangeSpeed(parseFloat(e.target.value))}
              className="h-1.5 w-full cursor-pointer"
              style={{ accentColor: 'var(--accent)' }}
            />
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: '0.85x Slowed', rate: 0.85 },
                { label: '1.0x Gốc', rate: 1.0 },
                { label: '1.25x Nightcore', rate: 1.25 },
              ].map((p) => (
                <button
                  key={p.rate}
                  type="button"
                  onClick={() => onChangeSpeed(p.rate)}
                  className="tt-smooth rounded-lg border py-1.5 text-[11px] font-semibold active:scale-95"
                  style={{
                    backgroundColor: Math.abs(playbackRate - p.rate) < 0.01 ? 'var(--accent)' : 'var(--bg-input)',
                    borderColor: Math.abs(playbackRate - p.rate) < 0.01 ? 'var(--accent)' : 'var(--border-color)',
                    color: Math.abs(playbackRate - p.rate) < 0.01 ? 'var(--accent-text)' : 'var(--text-main)',
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setFadeIn((v) => !v)}
                className="tt-smooth inline-flex items-center justify-between rounded-xl border px-2.5 py-2 text-[11px] font-semibold active:scale-95"
                style={{
                  backgroundColor: fadeIn ? 'var(--accent)' : 'var(--bg-input)',
                  borderColor: fadeIn ? 'var(--accent)' : 'var(--border-color)',
                  color: fadeIn ? 'var(--accent-text)' : 'var(--text-main)',
                }}
              >
                <span>Fade-in mở dần</span>
                <span>{fadeIn ? 'Bật' : 'Tắt'}</span>
              </button>
              <button
                type="button"
                onClick={() => setFadeOut((v) => !v)}
                className="tt-smooth inline-flex items-center justify-between rounded-xl border px-2.5 py-2 text-[11px] font-semibold active:scale-95"
                style={{
                  backgroundColor: fadeOut ? 'var(--accent)' : 'var(--bg-input)',
                  borderColor: fadeOut ? 'var(--accent)' : 'var(--border-color)',
                  color: fadeOut ? 'var(--accent-text)' : 'var(--text-main)',
                }}
              >
                <span>Fade-out nhỏ dần</span>
                <span>{fadeOut ? 'Bật' : 'Tắt'}</span>
              </button>
            </div>
          </div>

          {/* Tên file xuất & 2 nút lưu/tải */}
          <div
            className="space-y-2 rounded-2xl border p-3 backdrop-blur-md"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-card) 80%, transparent)',
              borderColor: 'var(--border-color)',
            }}
          >
            <input
              type="text"
              value={trimOutputTitle}
              onChange={(e) => setTrimOutputTitle(e.target.value)}
              placeholder="Tên bài hát sau khi cắt..."
              className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleTrimAction('library')}
                className="tt-smooth inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold active:scale-95 disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                {isProcessing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Lưu vào Thư viện
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleTrimAction('download')}
                className="tt-smooth inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold active:scale-95 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-main)',
                }}
              >
                <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Tải file .WAV
              </button>
            </div>
          </div>
        </>
      ) : (
        /* === CHẾ ĐỘ GHÉP NHIỀU BÀI === */
        <>
          <div
            className="space-y-2.5 rounded-2xl border p-3 backdrop-blur-md"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-card) 80%, transparent)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text-main)' }}>
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Danh sách ghép ({mergeQueueIds.length} bài)
              </span>
              {mergeQueueIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMergeQueueIds([])}
                  className="text-[11px] font-semibold text-red-400"
                >
                  Xóa hết
                </button>
              )}
            </div>

            {mergeQueueIds.length === 0 ? (
              <div
                className="rounded-xl border border-dashed py-4 text-center text-[11px]"
                style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}
              >
                Chọn bài bên dưới để thêm vào hàng đợi ghép nhạc
              </div>
            ) : (
              <div className="space-y-1.5">
                {mergeQueueIds.map((id, idx) => {
                  const t = tracks.find((item) => item.id === id);
                  if (!t) return null;
                  return (
                    <div
                      key={`${id}-${idx}`}
                      className="flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' }}
                    >
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{t.title}</div>
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {formatTime(t.durationSec)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => moveMergeItem(idx, -1)}
                        disabled={idx === 0}
                        className="rounded p-1 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMergeItem(idx, 1)}
                        disabled={idx === mergeQueueIds.length - 1}
                        className="rounded p-1 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMergeQueueIds((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded p-1 text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Chọn thêm bài từ thư viện */}
            <div className="pt-1">
              <div className="mb-1.5 text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                Thêm bài vào bản ghép:
              </div>
              <div className="scrollbar-none flex max-h-36 flex-col gap-1 overflow-y-auto">
                {tracks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMergeQueueIds((prev) => [...prev, t.id])}
                    className="tt-smooth flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs active:scale-[0.98]"
                    style={{ backgroundColor: 'var(--bg-main)', borderColor: 'var(--border-color)' }}
                  >
                    <span className="truncate font-medium">{t.title}</span>
                    <Plus className="ml-2 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Tùy chọn chuyển tiếp & xuất file ghép */}
          <div
            className="space-y-2.5 rounded-2xl border p-3 text-xs backdrop-blur-md"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-card) 80%, transparent)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold" style={{ color: 'var(--text-main)' }}>
                Chuyển tiếp mượt (Crossfade):
              </span>
              <div className="flex gap-1">
                {[0, 1.5, 3].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setCrossfadeSec(sec)}
                    className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      backgroundColor: crossfadeSec === sec ? 'var(--accent)' : 'var(--bg-input)',
                      borderColor: crossfadeSec === sec ? 'var(--accent)' : 'var(--border-color)',
                      color: crossfadeSec === sec ? 'var(--accent-text)' : 'var(--text-main)',
                    }}
                  >
                    {sec === 0 ? 'Tắt' : `${sec}s`}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={mergeTitle}
              onChange={(e) => setMergeTitle(e.target.value)}
              placeholder="Tên bản ghép nhạc..."
              className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isProcessing || mergeQueueIds.length < 2}
                onClick={() => handleMergeAction('library')}
                className="tt-smooth inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold active:scale-95 disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                {isProcessing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Ghép & Lưu thư viện
              </button>
              <button
                type="button"
                disabled={isProcessing || mergeQueueIds.length < 2}
                onClick={() => handleMergeAction('download')}
                className="tt-smooth inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold active:scale-95 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-main)',
                }}
              >
                <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Tải file .WAV
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
