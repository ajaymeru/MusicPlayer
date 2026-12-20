import Dexie, { type Table } from 'dexie';
import type { Playlist, Track } from '@/types/music';

export interface StoredAudioBlob {
  key: string;
  blob: Blob;
  mimeType: string;
}

export interface KeyValueEntry {
  key: string;
  value: unknown;
}

class SoundVaultDB extends Dexie {
  tracks!: Table<Track, string>;
  audioBlobs!: Table<StoredAudioBlob, string>;
  playlists!: Table<Playlist, string>;
  kv!: Table<KeyValueEntry, string>;

  constructor() {
    super('SoundVaultDB');
    this.version(1).stores({
      tracks: 'id, source, title, artist, album, folderPath, addedAt, lastPlayedAt, playCount, isFavorite, fingerprint',
      audioBlobs: 'key',
      playlists: 'id, name, updatedAt',
      kv: 'key',
    });
  }
}

export const db = new SoundVaultDB();

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  try {
    const entry = await db.kv.get(key);
    return entry ? (entry.value as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function setKV<T>(key: string, value: T): Promise<void> {
  try {
    await db.kv.put({ key, value });
  } catch {
    // Ignore transient storage write errors
  }
}
