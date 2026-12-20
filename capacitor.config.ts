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
    backgroundColor: '#0B0D10',
    allowMixedContent: false,
  },
};

export default config;
