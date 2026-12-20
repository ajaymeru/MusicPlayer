import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface NativePermissionResult {
  granted: boolean;
  state: 'granted' | 'prompt' | 'denied';
}

export interface NativeAudioTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  year?: number;
  trackNumber?: number;
  duration: number; // seconds
  folderPath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  localPath: string;
  contentUri: string;
  addedAt: number; // epoch ms
  coverDataUrl?: string;
}

export interface NativeScanResult {
  tracks: NativeAudioTrack[];
  count: number;
}

export interface NotificationPayload {
  title: string;
  artist: string;
  album: string;
  coverDataUrl?: string;
  isPlaying: boolean;
  duration: number;
  position: number;
}

export interface NotificationActionEvent {
  action: 'play' | 'pause' | 'next' | 'prev' | 'seek';
  seekSeconds?: number;
}

export interface LocalAudioScannerPlugin {
  checkAudioPermission(): Promise<NativePermissionResult>;
  requestAudioPermission(): Promise<NativePermissionResult>;
  requestNotificationPermission(): Promise<NativePermissionResult>;
  scanDeviceAudio(): Promise<NativeScanResult>;
  updateNotification(payload: NotificationPayload): Promise<void>;
  clearNotification(): Promise<void>;
  downloadAndInstallApk(payload: { url: string }): Promise<{ status: 'installer_launched' | 'needs_install_permission' }>;
  minimizeApp(): Promise<void>;
  openAppSettings(): Promise<void>;
  addListener(
    eventName: 'mediaStoreChanged',
    listenerFunc: () => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'notificationAction',
    listenerFunc: (event: NotificationActionEvent) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'updateDownloadProgress',
    listenerFunc: (event: { progress: number }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'backButtonPressed',
    listenerFunc: () => void
  ): Promise<PluginListenerHandle>;
}

export const LocalAudioScanner = registerPlugin<LocalAudioScannerPlugin>('LocalAudioScanner');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function toPlayableNativeUrl(localPath?: string, contentUri?: string): string | null {
  if (localPath) {
    return Capacitor.convertFileSrc(localPath);
  }
  if (contentUri) {
    return Capacitor.convertFileSrc(contentUri);
  }
  return null;
}
