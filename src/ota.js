import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { Clipboard } from '@capacitor/clipboard';
import { App } from '@capacitor/app';

const QuickSaveBubble = registerPlugin('QuickSaveBubble');

window.QuickSaveBubble = QuickSaveBubble;
window.__isAndroidNative = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
window.__hasQuickSaveBubblePlugin = () =>
  window.__isAndroidNative() && Capacitor.isPluginAvailable('QuickSaveBubble');
window.__convertFileSrc = (filePath) => Capacitor.convertFileSrc(filePath);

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

if (window.__isAndroidNative()) {
  QuickSaveBubble.addListener('onTrackDownloaded', () => {
    if (typeof window.syncNativeTracks === 'function') {
      window.syncNativeTracks();
    }
  });
  App.addListener('appStateChange', ({ isActive }) => {
    if (isActive && typeof window.onAppResumeOrReady === 'function') {
      window.onAppResumeOrReady();
    }
  });
  QuickSaveBubble.addListener('onTikTokLinkCaptured', (data) => {
    const capturedUrl = data && data.url ? data.url : '';
    if (typeof window.drainPendingQuickSaveLinks === 'function') {
      window.drainPendingQuickSaveLinks(capturedUrl);
    } else if (capturedUrl && typeof window.handleQuickSaveTikTokUrl === 'function') {
      window.handleQuickSaveTikTokUrl(capturedUrl);
    }
  });
}

window.dispatchEvent(new Event('capacitorBridgeReady'));

const VERSION_URL = 'https://ngthien52.github.io/tiktok-music/version.json';

function showOtaToast(message) {
  let toast = document.getElementById('ota-update-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'ota-update-toast';
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: '24px',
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

async function checkOtaUpdate() {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await CapacitorUpdater.notifyAppReady();

    const response = await CapacitorHttp.get({
      url: `${VERSION_URL}?t=${Date.now()}`,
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
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', checkOtaUpdate);
} else {
  checkOtaUpdate();
}
