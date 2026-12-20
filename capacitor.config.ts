import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.soundvault.player',
  appName: 'SoundVault',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    allowNavigation: [],
  },
  android: {
    backgroundColor: '#F5F7FA',
    allowMixedContent: false,
  },
};

export default config;
