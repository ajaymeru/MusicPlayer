import { db } from './database';
import { toPlayableNativeUrl } from '@/native/localAudioScanner';
import type { StorageInfo, Track } from '@/types/music';

const AUDIO_DIR = 'soundvault-audio';
const LINKED_DIR_KEY = '__linked_music_dir__';

let opfsSupportedCache: boolean | null = null;

// -----------------------------------------------------------------------------
// File System Access API Handle Helpers (Live Zero-Copy Music Access)
// -----------------------------------------------------------------------------
export interface DirectoryPickerWindow extends Window {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: 'music' | 'downloads' | 'documents' | 'desktop';
  }) => Promise<FileSystemDirectoryHandle>;
}

export interface PermissionableHandle {
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
}

export function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function'
  );
}

export async function saveDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  await db.fileHandles.put({ key: LINKED_DIR_KEY, handle });
}

export async function getDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const entry = await db.fileHandles.get(LINKED_DIR_KEY);
    return (entry?.handle as FileSystemDirectoryHandle) ?? null;
  } catch {
    return null;
  }
}

export async function deleteDirectoryHandle(): Promise<void> {
  try {
    await db.fileHandles.delete(LINKED_DIR_KEY);
  } catch {
    // Ignore
  }
}

export async function saveTrackFileHandle(key: string, handle: FileSystemFileHandle): Promise<void> {
  await db.fileHandles.put({ key: `trk_${key}`, handle });
}

export async function getTrackFileHandle(key: string): Promise<FileSystemFileHandle | null> {
  try {
    const entry = await db.fileHandles.get(`trk_${key}`);
    return (entry?.handle as FileSystemFileHandle) ?? null;
  } catch {
    return null;
  }
}

export async function queryHandleReadPermission(
  handle: FileSystemFileHandle | FileSystemDirectoryHandle
): Promise<'granted' | 'prompt' | 'denied'> {
  const perm = handle as PermissionableHandle;
  if (typeof perm.queryPermission !== 'function') return 'granted';
  try {
    const res = await perm.queryPermission({ mode: 'read' });
    return res === 'granted' || res === 'denied' ? res : 'prompt';
  } catch {
    return 'prompt';
  }
}

export async function requestHandleReadPermission(
  handle: FileSystemFileHandle | FileSystemDirectoryHandle
): Promise<'granted' | 'prompt' | 'denied'> {
  const perm = handle as PermissionableHandle;
  if (typeof perm.requestPermission !== 'function') return 'granted';
  try {
    const res = await perm.requestPermission({ mode: 'read' });
    return res === 'granted' || res === 'denied' ? res : 'prompt';
  } catch {
    return 'denied';
  }
}

async function getOpfsDir(): Promise<FileSystemDirectoryHandle | null> {
  if (opfsSupportedCache === false) return null;
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) {
    opfsSupportedCache = false;
    return null;
  }
  try {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(AUDIO_DIR, { create: true });
    opfsSupportedCache = true;
    return dir;
  } catch {
    opfsSupportedCache = false;
    return null;
  }
}

function safeFileKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function saveAudioFile(key: string, blob: Blob): Promise<'opfs' | 'indexeddb'> {
  const dir = await getOpfsDir();
  if (dir) {
    try {
      const fileHandle = await dir.getFileHandle(safeFileKey(key), { create: true });
      if (typeof fileHandle.createWritable === 'function') {
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        return 'opfs';
      }
    } catch {
      // Fall back to IndexedDB seamlessly
    }
  }

  await db.audioBlobs.put({
    key,
    blob,
    mimeType: blob.type || 'audio/mpeg',
  });
  return 'indexeddb';
}

export async function readAudioFile(key: string): Promise<Blob | null> {
  const dir = await getOpfsDir();
  if (dir) {
    try {
      const fileHandle = await dir.getFileHandle(safeFileKey(key));
      const file = await fileHandle.getFile();
      if (file.size > 0) return file;
    } catch {
      // May exist in IndexedDB fallback
    }
  }

  const record = await db.audioBlobs.get(key);
  return record?.blob ?? null;
}

export async function deleteAudioFile(key: string): Promise<void> {
  const dir = await getOpfsDir();
  if (dir) {
    try {
      await dir.removeEntry(safeFileKey(key));
    } catch {
      // Ignore if absent
    }
  }
  try {
    await db.audioBlobs.delete(key);
  } catch {
    // Ignore if absent
  }
  try {
    await db.fileHandles.delete(`trk_${key}`);
  } catch {
    // Ignore if absent
  }
}

export async function clearAllAudioFiles(): Promise<void> {
  const dir = await getOpfsDir();
  if (dir) {
    try {
      const root = await navigator.storage.getDirectory();
      await root.removeEntry(AUDIO_DIR, { recursive: true });
    } catch {
      // Ignore if absent
    }
  }
  await db.audioBlobs.clear();
  await db.fileHandles.clear();
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Unsupported
  }
  return false;
}

export async function getStorageInfo(): Promise<StorageInfo> {
  const dir = await getOpfsDir();
  let usageBytes = 0;
  let quotaBytes = 0;
  let persisted = false;

  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage ?? 0;
      quotaBytes = est.quota ?? 0;
    }
    if (navigator.storage?.persisted) {
      persisted = await navigator.storage.persisted();
    }
  } catch {
    // Ignore
  }

  return {
    usageBytes,
    quotaBytes,
    persisted,
    backend: dir ? 'opfs' : 'indexeddb',
  };
}

// -----------------------------------------------------------------------------
// Track Source Adapter Seam (Phase 1 = Local, Phase 2 = Online)
// -----------------------------------------------------------------------------
export interface ResolvedPlaybackSource {
  url: string;
  revoke: () => void;
}

export async function resolveTrackPlaybackSource(track: Track): Promise<ResolvedPlaybackSource> {
  if (track.source === 'online' && track.remoteUrl) {
    return { url: track.remoteUrl, revoke: () => undefined };
  }

  // Native Android MediaStore playback (direct from phone storage, zero copying)
  if (track.storageType === 'mediastore') {
    const url = toPlayableNativeUrl(track.localPath, track.contentUri);
    if (!url) {
      throw new Error(`Unable to locate "${track.title}" on device storage.`);
    }
    return { url, revoke: () => undefined };
  }

  // Live zero-copy FileSystemFileHandle playback
  if (track.storageType === 'handle') {
    const fileHandle = await getTrackFileHandle(track.storageKey);
    if (!fileHandle) {
      throw new Error(`Permission link missing for "${track.title}". Please rescan your music folder.`);
    }
    let state = await queryHandleReadPermission(fileHandle);
    if (state !== 'granted') {
      state = await requestHandleReadPermission(fileHandle);
    }
    if (state !== 'granted') {
      throw new Error('File access permission is required. Tap Reconnect to allow access.');
    }
    const file = await fileHandle.getFile();
    const objectUrl = URL.createObjectURL(file);
    return {
      url: objectUrl,
      revoke: () => URL.revokeObjectURL(objectUrl),
    };
  }

  const blob = await readAudioFile(track.storageKey);
  if (!blob) {
    throw new Error(`Audio file not found in local storage for "${track.title}"`);
  }

  const objectUrl = URL.createObjectURL(blob);
  return {
    url: objectUrl,
    revoke: () => URL.revokeObjectURL(objectUrl),
  };
}
