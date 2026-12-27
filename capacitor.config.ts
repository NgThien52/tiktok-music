import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ngthien.ttmusic',
  appName: 'TikTok Music',
  webDir: 'dist',
  plugins: {
    CapacitorUpdater: {
      autoUpdate: false,
    },
    CapacitorHttp: {
      enabled: false,
    },
  },
};

export default config;
