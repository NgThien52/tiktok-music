import React from 'react';
import {
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Scissors,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import { TrackRecord } from '../models/types';
import { formatTime } from '../services/audioUtils';

export type LoopMode = 'one' | 'all' | 'off';

interface PlayerControlsProps {
  currentTrack: TrackRecord | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  loopMode: LoopMode;
  isShuffle: boolean;
  isFxOpen: boolean;
  pointA: number | null;
  pointB: number | null;
  playbackRate: number;
  isLoudnessOn: boolean;
  isVisualizerOn: boolean;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onToggleLoop: () => void;
  onSeek: (percent: number) => void;
  onToggleFx: () => void;
  onSetPointA: () => void;
  onSetPointB: () => void;
  onClearAB: () => void;
  onExportTrimmed: () => void;
  onChangeSpeed: (rate: number) => void;
  onToggleLoudness: () => void;
}

export const PlayerControls: React.FC<PlayerControlsProps> = ({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  loopMode,
  isShuffle,
  isFxOpen,
  pointA,
  pointB,
  playbackRate,
  isLoudnessOn,
  isVisualizerOn,
  canvasRef,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleShuffle,
  onToggleLoop,
  onSeek,
  onToggleFx,
  onSetPointA,
  onSetPointB,
  onClearAB,
  onExportTrimmed,
  onChangeSpeed,
  onToggleLoudness,
}) => {
  const progress = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const speedRatio = Math.min(1, Math.max(0, (playbackRate - 0.5) / 1.5));

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 overflow-hidden border-t backdrop-blur-xl"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-card) 88%, transparent)',
        borderColor: 'var(--border-color)',
        boxShadow: isPlaying
          ? '0 -8px 28px rgba(34, 211, 238, 0.14), 0 -4px 18px rgba(244, 63, 94, 0.1)'
          : '0 -8px 24px rgba(15, 23, 42, 0.35)',
        padding: '12px 16px calc(16px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {isVisualizerOn && (
        <div className="pointer-events-none absolute inset-0 flex justify-center px-4">
          <canvas
            ref={canvasRef}
            className={`h-full w-full max-w-[600px] transition-opacity duration-300 ${
              isPlaying ? 'opacity-50' : 'opacity-30'
            }`}
          />
        </div>
      )}

      <div className="relative z-10 mx-auto max-w-[600px]">
        {isFxOpen && (
          <div
            className="animate-track-enter mb-3 flex flex-col gap-2.5 rounded-2xl border p-3 text-xs shadow-lg"
            style={{
              backgroundColor: 'var(--bg-main)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--text-muted)' }}>
                <Scissors className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Lặp & Cắt đoạn A–B:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={onSetPointA}
                  className="tt-smooth rounded-lg border px-2.5 py-1.5 font-semibold active:scale-95"
                  style={{
                    backgroundColor: pointA !== null ? 'var(--accent)' : 'var(--bg-input)',
                    borderColor: pointA !== null ? 'var(--accent)' : 'var(--border-color)',
                    color: pointA !== null ? 'var(--accent-text)' : 'var(--text-main)',
                  }}
                >
                  {pointA !== null ? `A: ${formatTime(pointA)}` : 'A: --:--'}
                </button>
                <button
                  onClick={onSetPointB}
                  className="tt-smooth rounded-lg border px-2.5 py-1.5 font-semibold active:scale-95"
                  style={{
                    backgroundColor: pointB !== null ? 'var(--accent)' : 'var(--bg-input)',
                    borderColor: pointB !== null ? 'var(--accent)' : 'var(--border-color)',
                    color: pointB !== null ? 'var(--accent-text)' : 'var(--text-main)',
                  }}
                >
                  {pointB !== null ? `B: ${formatTime(pointB)}` : 'B: --:--'}
                </button>
                <button
                  onClick={onClearAB}
                  className="tt-smooth rounded-lg border px-2.5 py-1.5 font-semibold active:scale-95"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-main)',
                  }}
                >
                  Xóa
                </button>
                <button
                  onClick={onExportTrimmed}
                  className="tt-smooth rounded-lg px-2.5 py-1.5 font-semibold text-slate-950 active:scale-95"
                  style={{ background: 'var(--tiktok-gradient)' }}
                >
                  Tải đoạn cắt
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--text-muted)' }}>
                <SlidersHorizontal className="h-3.5 w-3.5" style={{ color: 'var(--accent-purple)' }} />
                Tốc độ ({playbackRate.toFixed(2)}x):
              </span>
              <div className="flex max-w-[220px] flex-1 items-center gap-2">
                <div className="relative flex flex-1 items-center">
                  <div
                    className="pointer-events-none absolute inset-x-0 h-1.5 overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--bg-input)' }}
                  >
                    <div
                      className="h-full w-full origin-left rounded-full"
                      style={{
                        background: 'var(--tiktok-gradient)',
                        transform: `scaleX(${speedRatio})`,
                        willChange: 'transform',
                      }}
                    />
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.05"
                    value={playbackRate}
                    onChange={(e) => onChangeSpeed(parseFloat(e.target.value))}
                    className="tiktok-range relative z-10 w-full bg-transparent"
                  />
                </div>
                <button
                  onClick={() => onChangeSpeed(1)}
                  className="tt-smooth rounded-lg border px-2.5 py-1 font-semibold active:scale-95"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-main)',
                  }}
                >
                  1x
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--text-muted)' }}>
                <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--accent-pink)' }} />
                TikTok Sound (Loudness):
              </span>
              <button
                onClick={onToggleLoudness}
                className="tt-smooth w-16 rounded-lg border py-1 text-center font-semibold active:scale-95"
                style={{
                  backgroundColor: isLoudnessOn ? 'var(--accent)' : 'var(--bg-input)',
                  borderColor: isLoudnessOn ? 'var(--accent)' : 'var(--border-color)',
                  color: isLoudnessOn ? 'var(--accent-text)' : 'var(--text-main)',
                }}
              >
                {isLoudnessOn ? 'Bật' : 'Tắt'}
              </button>
            </div>
          </div>
        )}

        <div className="mb-2.5 flex items-center gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 shadow-md ${
              isPlaying ? 'vinyl-spinning' : ''
            }`}
            style={{
              background: currentTrack?.coverUrl ? 'var(--bg-input)' : 'var(--tiktok-gradient)',
              borderColor: isPlaying ? 'var(--accent)' : 'var(--border-color)',
              transition: 'border-color 240ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {currentTrack?.coverUrl ? (
              <img
                src={currentTrack.coverUrl}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = './logo.png?v=2';
                }}
                alt="Cover"
                className="h-full w-full object-cover"
              />
            ) : currentTrack ? (
              <Music className="h-5 w-5 text-slate-950" />
            ) : (
              <img src="./logo.png?v=2" alt="TikTok Music" className="h-full w-full object-cover" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
              {currentTrack ? currentTrack.title : 'Chưa chọn bài hát'}
            </div>
            <div className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
              {currentTrack ? currentTrack.author : 'Dán link TikTok hoặc thêm tệp MP3'}
            </div>
          </div>

          <button
            onClick={onToggleFx}
            title="Công cụ cắt đoạn & tốc độ"
            className="tt-smooth inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border hover:border-cyan-400/60 active:scale-95"
            style={{
              backgroundColor: isFxOpen ? 'var(--accent)' : 'var(--bg-input)',
              borderColor: isFxOpen ? 'var(--accent)' : 'var(--border-color)',
              color: isFxOpen ? 'var(--accent-text)' : 'var(--text-main)',
            }}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>

        {/* Thanh tiến trình dùng transform: scaleX GPU-friendly */}
        <div className="mb-2.5 flex items-center gap-2.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <span className="w-9 text-right tabular-nums">{formatTime(currentTime)}</span>
          <div className="relative flex flex-1 items-center">
            <div
              className="pointer-events-none absolute inset-x-0 h-1.5 overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--bg-input)' }}
            >
              <div
                className="h-full w-full origin-left rounded-full"
                style={{
                  background: 'var(--tiktok-gradient)',
                  transform: `scaleX(${progress / 100})`,
                  willChange: 'transform',
                }}
              />
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="0.1"
              value={progress}
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              className="tiktok-range relative z-10 w-full bg-transparent"
            />
          </div>
          <span className="w-9 tabular-nums">{formatTime(duration)}</span>
        </div>

        <div className="flex items-center justify-center gap-4">
          <button
            onClick={onToggleShuffle}
            title={isShuffle ? 'Phát ngẫu nhiên: Bật' : 'Phát ngẫu nhiên: Tắt'}
            className="tt-smooth inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-500/15 active:scale-90"
            style={{
              backgroundColor: isShuffle ? 'rgba(34, 211, 238, 0.16)' : 'transparent',
              color: isShuffle ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            <Shuffle className="h-4 w-4" />
          </button>

          <button
            onClick={onPrev}
            title="Bài trước"
            className="tt-smooth inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-500/15 active:scale-90"
            style={{ color: 'var(--text-main)' }}
          >
            <SkipBack className="h-5 w-5" />
          </button>

          {/* Nút Play/Pause với crossfade opacity + scale */}
          <button
            onClick={onTogglePlay}
            title="Phát / Tạm dừng"
            className="tt-smooth relative inline-flex h-12 w-12 items-center justify-center rounded-full text-slate-950 hover:scale-105 active:scale-90"
            style={{
              background: 'var(--tiktok-gradient)',
              boxShadow: '0 0 22px rgba(34, 211, 238, 0.35), 0 0 14px rgba(244, 63, 94, 0.3)',
              willChange: 'transform',
            }}
          >
            <Pause
              className={`tt-smooth absolute h-5 w-5 ${
                isPlaying ? 'scale-100 opacity-100' : 'pointer-events-none scale-75 opacity-0'
              }`}
            />
            <Play
              className={`tt-smooth absolute ml-0.5 h-5 w-5 ${
                isPlaying ? 'pointer-events-none scale-75 opacity-0' : 'scale-100 opacity-100'
              }`}
            />
          </button>

          <button
            onClick={onNext}
            title="Bài tiếp theo"
            className="tt-smooth inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-500/15 active:scale-90"
            style={{ color: 'var(--text-main)' }}
          >
            <SkipForward className="h-5 w-5" />
          </button>

          <button
            onClick={onToggleLoop}
            title={loopMode === 'one' ? 'Lặp 1 bài' : loopMode === 'all' ? 'Lặp tất cả' : 'Tắt lặp lại'}
            className="tt-smooth inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-500/15 active:scale-90"
            style={{
              backgroundColor: loopMode !== 'off' ? 'rgba(244, 63, 94, 0.16)' : 'transparent',
              color: loopMode !== 'off' ? 'var(--accent-pink)' : 'var(--text-muted)',
            }}
          >
            {loopMode === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
