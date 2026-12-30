import React, { useState } from 'react';
import {
  Activity,
  BarChart2,
  Cloud,
  Eye,
  EyeOff,
  RefreshCw,
  Settings,
  Smartphone,
  SunMoon,
  Volume2,
  X,
} from 'lucide-react';
import { AppSettings, FirebaseConfigInput } from '../models/types';

export type VisualizerPalette = 'neon' | 'sunset' | 'ocean';

interface SyncSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: AppSettings['theme'];
  onChangeTheme: (theme: AppSettings['theme']) => void;
  isLoudnessOn: boolean;
  onToggleLoudness: () => void;
  isNormOn: boolean;
  onToggleNorm: () => void;
  isBassOn: boolean;
  onToggleBass: () => void;
  isShakeEnabled: boolean;
  onToggleShake: () => void;
  isVisualizerOn: boolean;
  onToggleVisualizer: () => void;
  visualizerPalette: VisualizerPalette;
  onChangeVisualizerPalette: (palette: VisualizerPalette) => void;
  syncStatus: 'disconnected' | 'connected' | 'error';
  savedFirebaseConfig: FirebaseConfigInput | null;
  onSaveFirebaseConfig: (config: FirebaseConfigInput | null) => Promise<void>;
  onForceSync: () => Promise<void>;
}

export const SyncSettingsModal: React.FC<SyncSettingsModalProps> = ({
  isOpen,
  onClose,
  theme,
  onChangeTheme,
  isLoudnessOn,
  onToggleLoudness,
  isNormOn,
  onToggleNorm,
  isBassOn,
  onToggleBass,
  isShakeEnabled,
  onToggleShake,
  isVisualizerOn,
  onToggleVisualizer,
  visualizerPalette,
  onChangeVisualizerPalette,
  syncStatus,
  savedFirebaseConfig,
  onSaveFirebaseConfig,
  onForceSync,
}) => {
  const [apiKey, setApiKey] = useState(savedFirebaseConfig?.apiKey || '');
  const [databaseURL, setDatabaseURL] = useState(savedFirebaseConfig?.databaseURL || '');
  const [projectId, setProjectId] = useState(savedFirebaseConfig?.projectId || '');
  const [syncRoomKey, setSyncRoomKey] = useState(savedFirebaseConfig?.syncRoomKey || '');
  const [showRoomKey, setShowRoomKey] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() || !databaseURL.trim() || !projectId.trim() || syncRoomKey.trim().length < 16) {
      alert('Vui lòng nhập đầy đủ ApiKey, DatabaseURL, ProjectId và Mã phòng đồng bộ (>= 16 ký tự).');
      return;
    }
    setSaving(true);
    try {
      await onSaveFirebaseConfig({
        apiKey: apiKey.trim(),
        databaseURL: databaseURL.trim(),
        projectId: projectId.trim(),
        syncRoomKey: syncRoomKey.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    setSaving(true);
    try {
      await onSaveFirebaseConfig(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-[390px] overflow-y-auto rounded-2xl border p-4 shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-color)',
          color: 'var(--text-main)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="inline-flex items-center gap-2 text-base font-bold">
            <Settings className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            Cài đặt & Đồng bộ
          </h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 transition hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Giao diện Sáng / Tối */}
        <div className="border-b py-3" style={{ borderColor: 'var(--border-color)' }}>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            <SunMoon className="h-4 w-4" />
            Giao diện hiển thị
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {(['dark', 'light', 'system'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => onChangeTheme(mode)}
                className="rounded-xl border py-2 font-semibold transition"
                style={{
                  backgroundColor: theme === mode ? 'var(--accent)' : 'var(--bg-input)',
                  borderColor: theme === mode ? 'var(--accent)' : 'var(--border-color)',
                  color: theme === mode ? 'var(--accent-text)' : 'var(--text-main)',
                }}
              >
                {mode === 'dark' ? 'Tối' : mode === 'light' ? 'Sáng' : 'Hệ thống'}
              </button>
            ))}
          </div>
        </div>

        {/* Âm thanh & Cử chỉ */}
        <div className="divide-y border-b text-xs" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex items-center justify-between py-2.5">
            <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text-muted)' }}>
              <Volume2 className="h-4 w-4" /> Tăng âm lượng (Loudness)
            </span>
            <button
              onClick={onToggleLoudness}
              className="w-16 rounded-lg border py-1 font-semibold"
              style={{
                backgroundColor: isLoudnessOn ? 'var(--accent)' : 'var(--bg-input)',
                borderColor: isLoudnessOn ? 'var(--accent)' : 'var(--border-color)',
                color: isLoudnessOn ? 'var(--accent-text)' : 'var(--text-main)',
              }}
            >
              {isLoudnessOn ? 'Bật' : 'Tắt'}
            </button>
          </div>

          <div className="flex items-center justify-between py-2.5" style={{ borderColor: 'var(--border-color)' }}>
            <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text-muted)' }}>
              <BarChart2 className="h-4 w-4" /> Cân bằng âm lượng
            </span>
            <button
              onClick={onToggleNorm}
              className="w-16 rounded-lg border py-1 font-semibold"
              style={{
                backgroundColor: isNormOn ? 'var(--accent)' : 'var(--bg-input)',
                borderColor: isNormOn ? 'var(--accent)' : 'var(--border-color)',
                color: isNormOn ? 'var(--accent-text)' : 'var(--text-main)',
              }}
            >
              {isNormOn ? 'Bật' : 'Tắt'}
            </button>
          </div>

          <div className="flex items-center justify-between py-2.5" style={{ borderColor: 'var(--border-color)' }}>
            <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text-muted)' }}>
              <Volume2 className="h-4 w-4" /> Tăng Bass (120Hz)
            </span>
            <button
              onClick={onToggleBass}
              className="w-16 rounded-lg border py-1 font-semibold"
              style={{
                backgroundColor: isBassOn ? 'var(--accent)' : 'var(--bg-input)',
                borderColor: isBassOn ? 'var(--accent)' : 'var(--border-color)',
                color: isBassOn ? 'var(--accent-text)' : 'var(--text-main)',
              }}
            >
              {isBassOn ? 'Bật' : 'Tắt'}
            </button>
          </div>

          <div className="flex items-center justify-between py-2.5" style={{ borderColor: 'var(--border-color)' }}>
            <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text-muted)' }}>
              <Smartphone className="h-4 w-4" /> Lắc máy đổi bài
            </span>
            <button
              onClick={onToggleShake}
              className="tt-smooth w-16 rounded-lg border py-1 font-semibold active:scale-95"
              style={{
                backgroundColor: isShakeEnabled ? 'var(--accent)' : 'var(--bg-input)',
                borderColor: isShakeEnabled ? 'var(--accent)' : 'var(--border-color)',
                color: isShakeEnabled ? 'var(--accent-text)' : 'var(--text-main)',
              }}
            >
              {isShakeEnabled ? 'Bật' : 'Tắt'}
            </button>
          </div>

          <div className="py-2.5" style={{ borderColor: 'var(--border-color)' }}>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text-muted)' }}>
                <Activity className="h-4 w-4" /> Cột sóng nhạc
              </span>
              <button
                onClick={onToggleVisualizer}
                className="tt-smooth w-16 rounded-lg border py-1 font-semibold active:scale-95"
                style={{
                  backgroundColor: isVisualizerOn ? 'var(--accent)' : 'var(--bg-input)',
                  borderColor: isVisualizerOn ? 'var(--accent)' : 'var(--border-color)',
                  color: isVisualizerOn ? 'var(--accent-text)' : 'var(--text-main)',
                }}
              >
                {isVisualizerOn ? 'Bật' : 'Tắt'}
              </button>
            </div>
            {isVisualizerOn && (
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'neon', label: 'Neon' },
                    { id: 'sunset', label: 'Sunset' },
                    { id: 'ocean', label: 'Ocean' },
                  ] as const
                ).map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => onChangeVisualizerPalette(pal.id)}
                    className="tt-smooth rounded-lg border py-1.5 text-[11px] font-semibold active:scale-95"
                    style={{
                      backgroundColor: visualizerPalette === pal.id ? 'var(--accent)' : 'var(--bg-input)',
                      borderColor: visualizerPalette === pal.id ? 'var(--accent)' : 'var(--border-color)',
                      color: visualizerPalette === pal.id ? 'var(--accent-text)' : 'var(--text-main)',
                    }}
                  >
                    {pal.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Đồng bộ Firebase Realtime Database (tự nhập cục bộ) */}
        <form onSubmit={handleConnect} autoComplete="off" className="mt-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              <Cloud className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              Đồng bộ Firebase 2 chiều
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor:
                  syncStatus === 'connected'
                    ? 'rgba(148, 163, 184, 0.22)'
                    : syncStatus === 'error'
                      ? 'rgba(239, 68, 68, 0.18)'
                      : 'var(--bg-input)',
                color:
                  syncStatus === 'connected'
                    ? 'var(--accent)'
                    : syncStatus === 'error'
                      ? '#EF4444'
                      : 'var(--text-muted)',
              }}
            >
              {syncStatus === 'connected' ? 'Đã kết nối' : syncStatus === 'error' ? 'Lỗi kết nối' : 'Chưa cấu hình'}
            </span>
          </div>

          <input
            type="text"
            name="fb_api_key"
            autoComplete="off"
            placeholder="Firebase API Key"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          />
          <input
            type="text"
            name="fb_db_url"
            autoComplete="off"
            placeholder="Database URL (https://...-default-rtdb.firebaseio.com)"
            value={databaseURL}
            onChange={(e) => setDatabaseURL(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          />
          <input
            type="text"
            name="fb_project_id"
            autoComplete="off"
            placeholder="Project ID"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          />
          <div className="relative">
            <input
              type={showRoomKey ? 'text' : 'password'}
              name="fb_room_secret"
              autoComplete="new-password"
              placeholder="Mã phòng đồng bộ (>= 16 ký tự)"
              value={syncRoomKey}
              onChange={(e) => setSyncRoomKey(e.target.value)}
              className="w-full rounded-xl border py-2 pl-3 pr-9 text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            />
            <button
              type="button"
              onClick={() => setShowRoomKey((v) => !v)}
              title={showRoomKey ? 'Ẩn mã phòng' : 'Hiện mã phòng'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5"
              style={{ color: 'var(--text-muted)' }}
            >
              {showRoomKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>

          <div className="mt-1 flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-xl py-2 text-xs font-semibold transition"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
            >
              {saving ? 'Đang lưu...' : 'Lưu & Kết nối'}
            </button>

            {syncStatus === 'connected' && (
              <>
                <button
                  type="button"
                  onClick={onForceSync}
                  title="Đồng bộ ngay"
                  className="inline-flex items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-main)',
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="rounded-xl border px-3 py-2 text-xs font-semibold text-red-400"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-color)',
                  }}
                >
                  Ngắt
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
