export type TrackSource = 'local' | 'online';

export type ThemeMode = 'dark' | 'light' | 'system';

export type AccentPreset = 'mint' | 'violet' | 'coral' | 'cyan' | 'amber' | 'indigo';

export type RepeatMode = 'off' | 'all' | 'one';

export type AppTab = 'home' | 'search' | 'library' | 'settings' | 'playlist';

export type LibrarySegment = 'songs' | 'albums' | 'artists' | 'folders' | 'playlists' | 'favorites';

export type SortOption = 'title' | 'artist' | 'album' | 'addedAt' | 'duration' | 'playCount';

export type SortDirection = 'asc' | 'desc';

export type SleepTimerMode = 'duration' | 'clock' | 'end_of_track';

export type StorageKind = 'opfs' | 'indexeddb' | 'handle' | 'mediastore';

export type PermissionState =
  | 'unknown'
  | 'not_granted'
  | 'granted'
  | 'prompt'
  | 'denied'
  | 'fallback_ready';

export interface LinkedFolderInfo {
  name: string;
  lastSyncedAt: number;
  trackCount: number;
}

export interface Track {
  id: string;
  source: TrackSource;
  title: string;
  artist: string;
  album: string;
  albumArtist?: string;
  genre?: string;
  year?: number;
  trackNumber?: number;
  duration: number; // seconds
  folderPath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  storageType?: StorageKind;
  localPath?: string; // Native Android file path (MediaStore)
  contentUri?: string; // Native Android content:// URI (MediaStore)
  coverDataUrl?: string; // Resized inline data URL thumbnail for instant offline rendering
  coverDominantColor?: string;
  isFavorite: boolean;
  playCount: number;
  lastPlayedAt?: number;
  addedAt: number;
  fingerprint: string;
  remoteUrl?: string; // Reserved for Mode 2 (Online)
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface QueueContextMeta {
  type: 'all' | 'album' | 'artist' | 'folder' | 'playlist' | 'favorites' | 'smart' | 'search';
  id?: string;
  name: string;
}

export interface QueueStateSnapshot {
  manualQueue: string[]; // Play Next / Add to Queue track IDs
  contextQueue: string[]; // Upcoming tracks from active context
  originalContextOrder: string[]; // Saved order when shuffle toggles off
  history: string[]; // Previously played track IDs
  currentTrackId: string | null;
  contextMeta: QueueContextMeta;
  shuffleEnabled: boolean;
  repeatMode: RepeatMode;
}

export interface PlaybackSnapshot {
  trackId: string | null;
  positionSeconds: number;
  playbackRate: number;
  volume: number;
  updatedAt: number;
}

export interface SleepTimerSnapshot {
  active: boolean;
  mode: SleepTimerMode;
  targetTimestamp: number | null; // epoch ms for duration & clock modes
  fadeOutSeconds: number; // 0, 10, 15, or 30
  clockLabel?: string; // e.g. "23:30"
  durationMinutes?: number;
}

export interface AppSettings {
  theme: ThemeMode;
  accentPreset: AccentPreset;
  dynamicArtTint: boolean;
  defaultFadeOutSeconds: number;
  ignoreShortClipsUnderSeconds: number;
  rememberPlaybackSpeed: boolean;
  hasCompletedPermissionOnboarding: boolean;
  activeMode: TrackSource;
  schemaVersion: number;
}

export interface ImportResult {
  added: number;
  removed?: number;
  skippedDuplicates: number;
  failed: number;
  failedNames: string[];
}

export interface ImportProgress {
  current: number;
  total: number;
  fileName: string;
}

export interface StorageInfo {
  usageBytes: number;
  quotaBytes: number;
  persisted: boolean;
  backend: 'opfs' | 'indexeddb';
}
