import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { Clipboard } from '@capacitor/clipboard';

export async function readClipboardText(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const res = await Clipboard.read();
    return res?.value || '';
  }
  if (navigator.clipboard && navigator.clipboard.readText) {
    return (await navigator.clipboard.readText()) || '';
  }
  return '';
}

const VERSION_URL =
  'https://github.com/NgThien52/tiktok-music/releases/latest/download/version.json';

let isCheckingOta = false;
let lastOtaCheckAt = 0;
let otaToastTimer: ReturnType<typeof setTimeout> | null = null;

function showOtaToast(message: string, autoHideMs = 0) {
  let toast = document.getElementById('ota-update-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'ota-update-toast';
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
      left: '50%',
      transform: 'translateX(-50%)',
      background: '#222832',
      color: '#F1F5F9',
      border: '1px solid #384354',
      padding: '10px 18px',
      borderRadius: '999px',
      fontSize: '13px',
      fontWeight: '600',
      zIndex: '99999',
      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.55)',
      backdropFilter: 'blur(8px)',
      pointerEvents: 'none',
      transition: 'opacity 0.25s ease',
      whiteSpace: 'nowrap',
    });
    document.body.appendChild(toast);
  }
  if (otaToastTimer) {
    clearTimeout(otaToastTimer);
    otaToastTimer = null;
  }
  toast.textContent = message;
  toast.style.opacity = '1';
  if (autoHideMs > 0) {
    otaToastTimer = setTimeout(() => {
      if (toast) toast.style.opacity = '0';
    }, autoHideMs);
  }
}

function hideOtaToast() {
  const toast = document.getElementById('ota-update-toast');
  if (toast) toast.style.opacity = '0';
}

export async function checkOtaUpdate(force = false): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (import.meta.env.VITE_LOCAL_DEV === 'true') {
    try {
      const current = await CapacitorUpdater.current();
      if (current?.bundle?.id && current.bundle.id !== 'builtin') {
        await CapacitorUpdater.reset();
      }
    } catch {}
    return;
  }
  if (isCheckingOta) return;

  const now = Date.now();
  if (!force && now - lastOtaCheckAt < 30000) return;

  isCheckingOta = true;
  lastOtaCheckAt = now;
  let startedDownload = false;

  try {
    await CapacitorUpdater.notifyAppReady();

    const response = await CapacitorHttp.get({
      url: `${VERSION_URL}?t=${now}`,
    });

    const data =
      typeof response.data === 'string'
        ? JSON.parse(response.data)
        : response.data;

    if (!data || !data.version || !data.url) return;

    const current = await CapacitorUpdater.current();
    const currentVersion = Number(current?.bundle?.version) || 0;
    const remoteVersion = Number(data.version);

    if (Number.isFinite(remoteVersion) && remoteVersion > currentVersion) {
      startedDownload = true;
      showOtaToast(`Đang cập nhật phiên bản mới (v${remoteVersion})...`);
      const bundle = await CapacitorUpdater.download({
        url: data.url,
        version: String(data.version),
        checksum: data.checksum,
      });
      await CapacitorUpdater.set(bundle);
      await CapacitorUpdater.reload();
    }
  } catch (err) {
    console.warn('[OTA] Update check failed:', err);
    if (startedDownload) {
      showOtaToast('Cập nhật thất bại, sẽ thử lại sau.', 3000);
    } else {
      hideOtaToast();
    }
  } finally {
    isCheckingOta = false;
  }
}

export function initOtaUpdater(): void {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => checkOtaUpdate(true));
  } else {
    checkOtaUpdate(true);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkOtaUpdate(false);
    }
  });

  window.addEventListener('focus', () => {
    checkOtaUpdate(false);
  });
}
