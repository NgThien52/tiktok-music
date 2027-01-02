import React from 'react';
import {
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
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
  isStudioActive: boolean;
  isVisualizerOn: boolean;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onToggleLoop: () => void;
  onSeek: (percent: number) => void;
  onOpenStudio: () => void;
}

export const PlayerControls: React.FC<PlayerControlsProps> = ({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  loopMode,
  isShuffle,
  isStudioActive,
  isVisualizerOn,
  canvasRef,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleShuffle,
  onToggleLoop,
  onSeek,
  onOpenStudio,
}) => {
  const progress = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div
      className="fixed left-0 right-0 z-40 overflow-hidden border-t backdrop-blur-xl"
      style={{
        bottom: 'calc(54px + env(safe-area-inset-bottom, 0px))',
        backgroundColor: 'color-mix(in srgb, var(--bg-card) 82%, transparent)',
        borderColor: 'var(--border-color)',
        boxShadow: '0 -8px 24px rgba(15, 23, 42, 0.25)',
        padding: '7px 14px 8px',
      }}
    >
      {isVisualizerOn && (
        <canvas
          ref={canvasRef}
          className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300 ${
            isPlaying ? 'opacity-85' : 'opacity-35'
          }`}
        />
      )}

      <div className="relative z-10 mx-auto max-w-[600px]">
        <div className="mb-1.5 flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 shadow-sm ${
              isPlaying ? 'vinyl-spinning' : ''
            }`}
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: isPlaying ? 'var(--accent)' : 'var(--border-color)',
              transition: 'border-color 220ms cubic-bezier(0.22, 1, 0.36, 1)',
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
              <Music className="h-5 w-5" style={{ color: 'var(--accent)' }} />
            ) : (
              <img src="./logo.png?v=2" alt="TikTok Music" className="h-full w-full object-cover" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold leading-tight" style={{ color: 'var(--text-main)' }}>
              {currentTrack ? currentTrack.title : 'Chưa chọn bài hát'}
            </div>
            <div className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {currentTrack ? currentTrack.author : 'Dán link TikTok hoặc thêm tệp MP3'}
            </div>
          </div>

          <button
            onClick={onOpenStudio}
            title="Mở Phòng Chỉnh Nhạc"
            className="tt-smooth inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border active:scale-95"
            style={{
              backgroundColor: isStudioActive ? 'var(--accent)' : 'var(--bg-input)',
              borderColor: isStudioActive ? 'var(--accent)' : 'var(--border-color)',
              color: isStudioActive ? 'var(--accent-text)' : 'var(--text-main)',
            }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mb-1.5 flex items-center gap-2 text-[10px]" style={{ color: 'var(--text-muted)' }}>
          <span className="w-8 text-right tabular-nums">{formatTime(currentTime)}</span>
          <input
            type="range"
            min="0"
            max="100"
            step="0.1"
            value={progress}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            className="h-1 flex-1 cursor-pointer"
            style={{ accentColor: 'var(--accent)' }}
          />
          <span className="w-8 tabular-nums">{formatTime(duration)}</span>
        </div>

        <div className="flex items-center justify-center gap-3.5">
          <button
            onClick={onToggleShuffle}
            title={isShuffle ? 'Phát ngẫu nhiên: Bật' : 'Phát ngẫu nhiên: Tắt'}
            className="tt-smooth inline-flex h-8 w-8 items-center justify-center rounded-full active:scale-90"
            style={{
              backgroundColor: isShuffle ? 'var(--accent)' : 'transparent',
              color: isShuffle ? 'var(--accent-text)' : 'var(--text-muted)',
            }}
          >
            <Shuffle className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={onPrev}
            title="Bài trước"
            className="tt-smooth inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-500/15 active:scale-90"
            style={{ color: 'var(--text-main)' }}
          >
            <SkipBack className="h-4 w-4" />
          </button>

          <button
            onClick={onTogglePlay}
            title="Phát / Tạm dừng"
            className="tt-smooth relative inline-flex h-10 w-10 items-center justify-center rounded-full shadow-md hover:scale-105 active:scale-90"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
              willChange: 'transform',
            }}
          >
            <Pause
              className={`tt-smooth absolute h-4 w-4 ${
                isPlaying ? 'scale-100 opacity-100' : 'pointer-events-none scale-75 opacity-0'
              }`}
            />
            <Play
              className={`tt-smooth absolute ml-0.5 h-4 w-4 ${
                isPlaying ? 'pointer-events-none scale-75 opacity-0' : 'scale-100 opacity-100'
              }`}
            />
          </button>

          <button
            onClick={onNext}
            title="Bài tiếp theo"
            className="tt-smooth inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-500/15 active:scale-90"
            style={{ color: 'var(--text-main)' }}
          >
            <SkipForward className="h-4 w-4" />
          </button>

          <button
            onClick={onToggleLoop}
            title={loopMode === 'one' ? 'Lặp 1 bài' : loopMode === 'all' ? 'Lặp tất cả' : 'Tắt lặp lại'}
            className="tt-smooth inline-flex h-8 w-8 items-center justify-center rounded-full active:scale-90"
            style={{
              backgroundColor: loopMode !== 'off' ? 'var(--accent)' : 'transparent',
              color: loopMode !== 'off' ? 'var(--accent-text)' : 'var(--text-muted)',
            }}
          >
            {loopMode === 'one' ? <Repeat1 className="h-3.5 w-3.5" /> : <Repeat className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
