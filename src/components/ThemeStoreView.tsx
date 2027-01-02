import React, { useMemo, useState } from 'react';
import {
  Check,
  Flame,
  Folder,
  Layers,
  Moon,
  Music,
  Palette,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Sun,
} from 'lucide-react';
import { APP_THEMES, AppThemePreset, ThemeCategory } from '../models/themes';
import { ThemeBackdrop } from './ThemeBackdrop';

interface ThemeStoreViewProps {
  activeThemeId: string;
  onApplyTheme: (themeId: string) => void;
}

const CATEGORY_TABS: { id: ThemeCategory; label: string; icon?: React.ReactNode }[] = [
  { id: 'hot', label: 'Hot', icon: <Flame className="h-3.5 w-3.5 text-orange-400" /> },
  { id: 'art', label: 'Nghệ thuật', icon: <Sparkles className="h-3.5 w-3.5" /> },
  { id: 'dark', label: 'Nền tối', icon: <Moon className="h-3.5 w-3.5" /> },
  { id: 'light', label: 'Nền sáng', icon: <Sun className="h-3.5 w-3.5" /> },
  { id: 'minimal', label: 'Tối giản', icon: <Layers className="h-3.5 w-3.5" /> },
];

/** 3 màn hình thu nhỏ xem trước giống Zing MP3 */
const ThemeLivePreview: React.FC<{ preset: AppThemePreset }> = ({ preset }) => {
  const v = preset.vars;
  return (
    <div
      className="relative mb-3 overflow-hidden rounded-2xl border px-3 pb-3.5 pt-2.5 backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-card) 80%, transparent)',
        borderColor: 'var(--border-color)',
      }}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
          Xem trước: <strong style={{ color: 'var(--text-main)' }}>{preset.name}</strong>
        </span>
        <span
          className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
          style={{
            backgroundColor: v.bgCard,
            color: v.accent,
            border: `1px solid ${v.borderColor}`,
          }}
        >
          {preset.isLight ? 'Nền sáng' : 'Nền tối'}
        </span>
      </div>

      {/* 3 mini phone screens */}
      <div className="flex items-center justify-center gap-2">
        {/* Left screen: Mini Player */}
        <div
          className="relative hidden h-[150px] w-[84px] shrink-0 flex-col items-center justify-between overflow-hidden rounded-xl border p-2 shadow-md xs:flex sm:flex"
          style={{
            borderColor: v.borderColor,
            color: v.textMain,
          }}
        >
          <ThemeBackdrop preset={preset} variant="card" />
          <div className="relative z-10 h-1 w-8 rounded-full opacity-40" style={{ backgroundColor: v.textMuted }} />
          <div
            className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border-2"
            style={{
              backgroundColor: v.bgCard,
              borderColor: v.accent,
            }}
          >
            <Music className="h-5 w-5" style={{ color: v.accent }} />
          </div>
          <div className="relative z-10 w-full text-center">
            <div className="mx-auto mb-1 h-1.5 w-12 rounded-full" style={{ backgroundColor: v.textMain }} />
            <div className="mx-auto h-1 w-8 rounded-full opacity-60" style={{ backgroundColor: v.textMuted }} />
          </div>
          <div className="relative z-10 flex items-center gap-1.5">
            <SkipBack className="h-2.5 w-2.5" style={{ color: v.textMuted }} />
            <div
              className="flex h-6 w-6 items-center justify-center rounded-full"
              style={{ backgroundColor: v.accent, color: v.accentText }}
            >
              <Pause className="h-3 w-3" />
            </div>
            <SkipForward className="h-2.5 w-2.5" style={{ color: v.textMuted }} />
          </div>
        </div>

        {/* Center screen: Main Library (lớn nhất) */}
        <div
          className="relative flex h-[176px] w-[142px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border p-2 shadow-lg"
          style={{
            borderColor: v.accent,
            color: v.textMain,
          }}
        >
          <ThemeBackdrop preset={preset} variant="card" />
          <div className="relative z-10">
            <div className="mb-1.5 flex items-center justify-between">
              <div className="flex items-center gap-1">
                <span className="h-3 w-3 rounded" style={{ backgroundColor: v.accent }} />
                <span className="text-[8px] font-bold">TikTok Music</span>
              </div>
              <span
                className="rounded-full px-1.5 py-0.5 text-[6px] font-bold"
                style={{ backgroundColor: v.bgCard, color: v.textMuted }}
              >
                Đồng bộ
              </span>
            </div>

            {/* Mini folder chips */}
            <div className="mb-1.5 flex gap-1">
              <span
                className="rounded-md px-1.5 py-0.5 text-[6px] font-bold"
                style={{ backgroundColor: v.accent, color: v.accentText }}
              >
                Tất cả
              </span>
              <span
                className="rounded-md border px-1.5 py-0.5 text-[6px]"
                style={{ backgroundColor: v.bgCard, borderColor: v.borderColor, color: v.textMuted }}
              >
                Chill
              </span>
              <span
                className="rounded-md border px-1.5 py-0.5 text-[6px]"
                style={{ backgroundColor: v.bgCard, borderColor: v.borderColor, color: v.textMuted }}
              >
                Funk
              </span>
            </div>

            {/* Mini track rows */}
            <div className="flex flex-col gap-1">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 rounded-lg border p-1"
                  style={{
                    backgroundColor: v.bgCard,
                    borderColor: idx === 0 ? v.accent : v.borderColor,
                  }}
                >
                  <div
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded"
                    style={{ backgroundColor: v.bgInput }}
                  >
                    <Music className="h-2.5 w-2.5" style={{ color: v.accent }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className="mb-0.5 h-1.5 rounded-full"
                      style={{
                        width: idx === 0 ? '85%' : idx === 1 ? '68%' : '76%',
                        backgroundColor: v.textMain,
                        opacity: idx === 0 ? 0.95 : 0.75,
                      }}
                    />
                    <div
                      className="h-1 rounded-full"
                      style={{ width: '48%', backgroundColor: v.textMuted, opacity: 0.65 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Mini bottom player + tab bar */}
          <div className="relative z-10 space-y-1">
            <div
              className="flex items-center justify-between rounded-lg border px-1.5 py-1"
              style={{ backgroundColor: v.bgCard, borderColor: v.borderColor }}
            >
              <div className="flex items-center gap-1">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: v.accent }} />
                <span className="h-1 w-10 rounded-full" style={{ backgroundColor: v.textMain }} />
              </div>
              <Play className="h-2.5 w-2.5" style={{ color: v.accent }} />
            </div>
            <div className="flex items-center justify-around pt-0.5">
              <span className="h-1 w-4 rounded-full" style={{ backgroundColor: v.accent }} />
              <span className="h-1 w-4 rounded-full opacity-40" style={{ backgroundColor: v.textMuted }} />
              <span className="h-1 w-4 rounded-full opacity-40" style={{ backgroundColor: v.textMuted }} />
            </div>
          </div>
        </div>

        {/* Right screen: Folders & Visualizer */}
        <div
          className="relative hidden h-[150px] w-[84px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border p-2 shadow-md xs:flex sm:flex"
          style={{
            borderColor: v.borderColor,
            color: v.textMain,
          }}
        >
          <ThemeBackdrop preset={preset} variant="card" />
          <div className="relative z-10">
            <div className="mb-1.5 text-[7px] font-bold">Thư mục</div>
            <div className="grid grid-cols-2 gap-1">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex flex-col items-center justify-center rounded-md border p-1.5"
                  style={{
                    backgroundColor: i === 0 ? v.accent : v.bgCard,
                    borderColor: i === 0 ? v.accent : v.borderColor,
                    color: i === 0 ? v.accentText : v.textMain,
                  }}
                >
                  <Folder className="h-3 w-3" />
                </div>
              ))}
            </div>
          </div>
          {/* Mini equalizer bars */}
          <div className="relative z-10 flex h-7 items-end justify-center gap-0.5">
            {[35, 65, 95, 70, 45, 80, 55, 30].map((h, idx) => (
              <span
                key={idx}
                className="w-1.5 rounded-t-xs"
                style={{
                  height: `${h}%`,
                  backgroundColor: v.accent,
                  opacity: 0.45 + (h / 100) * 0.5,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ThemeStoreView: React.FC<ThemeStoreViewProps> = ({ activeThemeId, onApplyTheme }) => {
  const [selectedCategory, setSelectedCategory] = useState<ThemeCategory>('hot');
  const [previewId, setPreviewId] = useState<string>(activeThemeId);

  const previewPreset = useMemo(
    () => APP_THEMES.find((t) => t.id === previewId) || APP_THEMES[0],
    [previewId],
  );

  const filteredThemes = useMemo(
    () => APP_THEMES.filter((t) => t.categories.includes(selectedCategory)),
    [selectedCategory],
  );

  const isAlreadyActive = previewId === activeThemeId;

  return (
    <div className="animate-track-enter flex flex-col">
      {/* Tiêu đề */}
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="inline-flex items-center gap-2 text-base font-bold" style={{ color: 'var(--text-main)' }}>
          <Palette className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          Chọn chủ đề
        </h2>
        <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
          {APP_THEMES.length} giao diện
        </span>
      </div>

      {/* Xem trước trực quan */}
      <ThemeLivePreview preset={previewPreset} />

      {/* Nút Áp dụng chủ đề nổi bật ngay dưới khung Preview để luôn dễ bấm */}
      <button
        type="button"
        onClick={() => onApplyTheme(previewId)}
        disabled={isAlreadyActive}
        className="tt-smooth mb-3 flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-bold shadow-md active:scale-[0.98] disabled:opacity-65"
        style={{
          backgroundColor: isAlreadyActive ? 'var(--bg-card)' : previewPreset.vars.accent,
          color: isAlreadyActive ? 'var(--text-muted)' : previewPreset.vars.accentText,
          border: isAlreadyActive ? '1px solid var(--border-color)' : '1px solid transparent',
        }}
      >
        <Check className="h-4 w-4" />
        <span>
          {isAlreadyActive ? `Đang dùng: ${previewPreset.name}` : `Áp dụng chủ đề "${previewPreset.name}"`}
        </span>
      </button>

      {/* Thanh phân loại giống Zing MP3 */}
      <div
        className="scrollbar-none mb-3 flex items-center gap-4 overflow-x-auto border-b pb-1.5"
        style={{ borderColor: 'var(--border-color)' }}
      >
        {CATEGORY_TABS.map((tab) => {
          const active = selectedCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedCategory(tab.id)}
              className="relative inline-flex shrink-0 items-center gap-1 pb-1 text-xs font-bold transition"
              style={{
                color: active ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {active && (
                <span
                  className="absolute -bottom-[7px] left-0 right-0 h-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Lưới 3 cột thẻ chủ đề */}
      <div className="grid grid-cols-3 gap-2.5">
        {filteredThemes.map((preset) => {
          const isSelected = previewId === preset.id;
          const isCurrent = activeThemeId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => setPreviewId(preset.id)}
              className="tt-smooth group flex flex-col text-left active:scale-95"
            >
              <div
                className="relative mb-1.5 aspect-[3/3.9] w-full overflow-hidden rounded-xl border transition"
                style={{
                  borderColor: isSelected ? preset.vars.accent : 'var(--border-color)',
                  boxShadow: isSelected ? `0 0 0 2px ${preset.vars.accent}` : 'none',
                }}
              >
                <ThemeBackdrop preset={preset} variant="card" />

                {/* Mini color accent dot */}
                <span
                  className="absolute bottom-2 right-2 h-3.5 w-3.5 rounded-full border shadow-sm"
                  style={{
                    backgroundColor: preset.vars.accent,
                    borderColor: preset.vars.bgMain,
                  }}
                />

                {/* Tick badge khi đang áp dụng */}
                {isCurrent && (
                  <span
                    className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full shadow"
                    style={{
                      backgroundColor: preset.vars.accent,
                      color: preset.vars.accentText,
                    }}
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1 leading-tight">
                {preset.badge && (
                  <span
                    className="rounded px-1 py-[1px] text-[9px] font-extrabold tracking-tight"
                    style={{
                      backgroundColor: preset.badge === 'HOT' ? '#EF4444' : '#0EA5E9',
                      color: '#FFFFFF',
                    }}
                  >
                    {preset.badge}
                  </span>
                )}
                <span
                  className="truncate text-[11px] font-semibold"
                  style={{ color: isSelected ? 'var(--text-main)' : 'var(--text-muted)' }}
                >
                  {preset.name}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
