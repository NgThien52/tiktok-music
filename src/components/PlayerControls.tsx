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

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 overflow-hidden border-t backdrop-blur-xl transition-all duration-200"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-card) 88%, transparent)',
        borderColor: 'var(--border-color)',
        boxShadow: isPlaying ? '0 -8px 32px rgba(34, 211, 238, 0.14), 0 -4px 20px rgba(244, 63, 94, 0.1)' : '0 -8px 24px rgba(15, 23, 42, 0.35)',
        padding: '12px 16px calc(16px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <canvas
        ref={canvasRef}
        className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300 ${
          isPlaying ? 'opacity-85' : 'opacity-30'
        }`}
      />

      <div className="relative z-10 mx-auto max-w-[600px]">
        {isFxOpen && (
          <div
            className="animate-fade-in-up mb-3 flex flex-col gap-2.5 rounded-2xl border p-3 text-xs shadow-lg"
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
                  className="rounded-lg border px-2.5 py-1.5 font-semibold transition duration-150 active:scale-95"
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
                  className="rounded-lg border px-2.5 py-1.5 font-semibold transition duration-150 active:scale-95"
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
                  className="rounded-lg border px-2.5 py-1.5 font-semibold transition duration-150 active:scale-95"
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
                  className="rounded-lg px-2.5 py-1.5 font-semibold text-slate-950 transition duration-150 active:scale-95"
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
              <div className="flex flex-1 items-center gap-2 max-w-[220px]">
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.05"
                  value={playbackRate}
                  onChange={(e) => onChangeSpeed(parseFloat(e.target.value))}
                  className="tiktok-range flex-1"
                  style={{
                    background: `linear-gradient(to right, var(--accent) ${((playbackRate - 0.5) / 1.5) * 100}%, var(--bg-input) 0%)`,
                  }}
                />
                <button
                  onClick={() => onChangeSpeed(1)}
                  className="rounded-lg border px-2.5 py-1 font-semibold transition duration-150 active:scale-95"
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
                className="w-16 rounded-lg border py-1 text-center font-semibold transition duration-150 active:scale-95"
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
            className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 shadow-md transition-all duration-300 ${
              isPlaying ? 'vinyl-spinning' : ''
            }`}
            style={{
              background: currentTrack?.coverUrl ? 'var(--bg-input)' : 'var(--tiktok-gradient)',
              borderColor: isPlaying ? 'var(--accent)' : 'var(--border-color)',
              boxShadow: isPlaying ? '0 0 14px rgba(34, 211, 238, 0.35)' : undefined,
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
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition duration-200 hover:border-cyan-400/60 active:scale-95"
            style={{
              backgroundColor: isFxOpen ? 'var(--accent)' : 'var(--bg-input)',
              borderColor: isFxOpen ? 'var(--accent)' : 'var(--border-color)',
              color: isFxOpen ? 'var(--accent-text)' : 'var(--text-main)',
            }}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-2.5 flex items-center gap-2.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <span className="w-9 text-right tabular-nums">{formatTime(currentTime)}</span>
          <input
            type="range"
            min="0"
            max="100"
            step="0.1"
            value={progress}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            className="tiktok-range flex-1"
            style={{
              background: `linear-gradient(90deg, #22D3EE 0%, #A855F7 ${progress * 0.6}%, #F43F5E ${progress}%, var(--bg-input) ${progress}%)`,
            }}
          />
          <span className="w-9 tabular-nums">{formatTime(duration)}</span>
        </div>

        <div className="flex items-center justify-center gap-4">
          <button
            onClick={onToggleShuffle}
            title={isShuffle ? 'Phát ngẫu nhiên: Bật' : 'Phát ngẫu nhiên: Tắt'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full transition duration-200 hover:bg-slate-500/15 active:scale-90"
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-full transition duration-200 hover:bg-slate-500/15 active:scale-90"
            style={{ color: 'var(--text-main)' }}
          >
            <SkipBack className="h-5 w-5" />
          </button>

          <button
            onClick={onTogglePlay}
            title="Phát / Tạm dừng"
            className="inline-flex h-12 w-12 items-center justify-center rounded-full text-slate-950 transition duration-200 hover:scale-105 active:scale-90"
            style={{
              background: 'var(--tiktok-gradient)',
              boxShadow: '0 0 22px rgba(34, 211, 238, 0.35), 0 0 14px rgba(244, 63, 94, 0.3)',
            }}
          >
            {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
          </button>

          <button
            onClick={onNext}
            title="Bài tiếp theo"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full transition duration-200 hover:bg-slate-500/15 active:scale-90"
            style={{ color: 'var(--text-main)' }}
          >
            <SkipForward className="h-5 w-5" />
          </button>

          <button
            onClick={onToggleLoop}
            title={loopMode === 'one' ? 'Lặp 1 bài' : loopMode === 'all' ? 'Lặp tất cả' : 'Tắt lặp lại'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full transition duration-200 hover:bg-slate-500/15 active:scale-90"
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
