import React, { useState } from 'react';
import {
  Activity,
  BarChart2,
  Cloud,
  Download,
  Eye,
  EyeOff,
  RefreshCw,
  Settings,
  Smartphone,
  Upload,
  Volume2,
} from 'lucide-react';
import { FirebaseConfigInput } from '../models/types';

interface SettingsViewProps {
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
  syncStatus: 'disconnected' | 'connected' | 'error';
  savedFirebaseConfig: FirebaseConfigInput | null;
  onSaveFirebaseConfig: (config: FirebaseConfigInput | null) => Promise<void>;
  onForceSync: () => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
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
  syncStatus,
  savedFirebaseConfig,
  onSaveFirebaseConfig,
  onForceSync,
  onExportBackup,
  onImportBackup,
}) => {
  const [apiKey, setApiKey] = useState(savedFirebaseConfig?.apiKey || '');
  const [databaseURL, setDatabaseURL] = useState(savedFirebaseConfig?.databaseURL || '');
  const [projectId, setProjectId] = useState(savedFirebaseConfig?.projectId || '');
  const [syncRoomKey, setSyncRoomKey] = useState(savedFirebaseConfig?.syncRoomKey || '');
  const [showRoomKey, setShowRoomKey] = useState(false);
  const [saving, setSaving] = useState(false);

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
    <div className="animate-track-enter flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="inline-flex items-center gap-2 text-base font-bold" style={{ color: 'var(--text-main)' }}>
          <Settings className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          Cài đặt & Đồng bộ
        </h2>
        <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
          v1.2.4
        </span>
      </div>

      {/* Âm thanh & Cử chỉ */}
      <section
        className="divide-y rounded-2xl border px-3.5 text-xs"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="flex items-center justify-between py-2.5">
          <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text-main)' }}>
            <Volume2 className="h-4 w-4" style={{ color: 'var(--accent)' }} /> Tăng âm lượng (Loudness)
          </span>
          <button
            type="button"
            onClick={onToggleLoudness}
            className="tt-smooth w-14 rounded-lg border py-1 font-semibold active:scale-95"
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
          <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text-main)' }}>
            <BarChart2 className="h-4 w-4" style={{ color: 'var(--accent)' }} /> Cân bằng âm lượng
          </span>
          <button
            type="button"
            onClick={onToggleNorm}
            className="tt-smooth w-14 rounded-lg border py-1 font-semibold active:scale-95"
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
          <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text-main)' }}>
            <Volume2 className="h-4 w-4" style={{ color: 'var(--accent)' }} /> Tăng Bass (120Hz)
          </span>
          <button
            type="button"
            onClick={onToggleBass}
            className="tt-smooth w-14 rounded-lg border py-1 font-semibold active:scale-95"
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
          <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text-main)' }}>
            <Smartphone className="h-4 w-4" style={{ color: 'var(--accent)' }} /> Lắc máy đổi bài
          </span>
          <button
            type="button"
            onClick={onToggleShake}
            className="tt-smooth w-14 rounded-lg border py-1 font-semibold active:scale-95"
            style={{
              backgroundColor: isShakeEnabled ? 'var(--accent)' : 'var(--bg-input)',
              borderColor: isShakeEnabled ? 'var(--accent)' : 'var(--border-color)',
              color: isShakeEnabled ? 'var(--accent-text)' : 'var(--text-main)',
            }}
          >
            {isShakeEnabled ? 'Bật' : 'Tắt'}
          </button>
        </div>

        <div className="flex items-center justify-between py-2.5" style={{ borderColor: 'var(--border-color)' }}>
          <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--text-main)' }}>
            <Activity className="h-4 w-4" style={{ color: 'var(--accent)' }} /> Cột sóng nhạc
          </span>
          <button
            type="button"
            onClick={onToggleVisualizer}
            className="tt-smooth w-14 rounded-lg border py-1 font-semibold active:scale-95"
            style={{
              backgroundColor: isVisualizerOn ? 'var(--accent)' : 'var(--bg-input)',
              borderColor: isVisualizerOn ? 'var(--accent)' : 'var(--border-color)',
              color: isVisualizerOn ? 'var(--accent-text)' : 'var(--text-main)',
            }}
          >
            {isVisualizerOn ? 'Bật' : 'Tắt'}
          </button>
        </div>
      </section>

      {/* Sao lưu & Khôi phục */}
      <section
        className="rounded-2xl border p-3.5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="mb-2 text-xs font-bold" style={{ color: 'var(--text-main)' }}>
          Sao lưu & Khôi phục ngoại tuyến
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="tt-smooth inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold active:scale-95"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)', color: 'var(--text-main)' }}
          >
            <Upload className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} /> Xuất .json
          </button>
          <button
            type="button"
            onClick={onImportBackup}
            className="tt-smooth inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold active:scale-95"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)', color: 'var(--text-main)' }}
          >
            <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} /> Khôi phục
          </button>
        </div>
      </section>

      {/* Đồng bộ Firebase Realtime Database */}
      <form
        onSubmit={handleConnect}
        autoComplete="off"
        className="flex flex-col gap-2 rounded-2xl border p-3.5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text-main)' }}>
            <Cloud className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            Đồng bộ Firebase 2 chiều
          </span>
          <span
            className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor:
                syncStatus === 'connected'
                  ? 'rgba(16, 185, 129, 0.16)'
                  : syncStatus === 'error'
                    ? 'rgba(239, 68, 68, 0.18)'
                    : 'var(--bg-input)',
              color:
                syncStatus === 'connected'
                  ? '#10B981'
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
            className="tt-smooth flex-1 rounded-xl py-2 text-xs font-bold active:scale-[0.98]"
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
                className="tt-smooth inline-flex items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold active:scale-95"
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
                className="tt-smooth rounded-xl border px-3 py-2 text-xs font-semibold text-red-400 active:scale-95"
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
  );
};
