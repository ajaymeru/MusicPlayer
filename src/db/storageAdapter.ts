import { db } from './database';
import type { StorageInfo, Track } from '@/types/music';

const AUDIO_DIR = 'soundvault-audio';

let opfsSupportedCache: boolean | null = null;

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
