import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { Clipboard } from '@capacitor/clipboard';

window.__readClipboardText = async () => {
  if (Capacitor.isNativePlatform()) {
    const res = await Clipboard.read();
    return res?.value || '';
  }
  if (navigator.clipboard && navigator.clipboard.readText) {
    return (await navigator.clipboard.readText()) || '';
  }
  return '';
};

const VERSION_URL =
  'https://github.com/NgThien52/tiktok-music/releases/latest/download/version.json';

let isCheckingOta = false;
let lastOtaCheckAt = 0;

function showOtaToast(message) {
  let toast = document.getElementById('ota-update-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'ota-update-toast';
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
      left: '50%',
      transform: 'translateX(-50%)',
      background: '#141417',
      color: '#FFFFFF',
      border: '1px solid #27272A',
      padding: '10px 18px',
      borderRadius: '999px',
      fontSize: '13px',
      fontWeight: '600',
      zIndex: '99999',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)',
      backdropFilter: 'blur(8px)',
      pointerEvents: 'none',
      transition: 'opacity 0.25s ease',
      whiteSpace: 'nowrap',
    });
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = '1';
}

async function checkOtaUpdate(force = false) {
  if (!Capacitor.isNativePlatform()) return;
  if (isCheckingOta) return;

  const now = Date.now();
  if (!force && now - lastOtaCheckAt < 30000) return;

  isCheckingOta = true;
  lastOtaCheckAt = now;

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
  } finally {
    isCheckingOta = false;
  }
}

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
