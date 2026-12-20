import { create } from 'zustand';
import { db } from '@/db/database';
import {
  clearAllAudioFiles,
  deleteAudioFile,
  requestPersistentStorage,
  saveAudioFile,
} from '@/db/storageAdapter';
import { isSupportedAudioFile, parseAudioMetadata } from '@/services/metadataParser';
import type { ImportProgress, ImportResult, Playlist, Track } from '@/types/music';
import { computeFileFingerprint, generateId, sanitizeFolderPath } from '@/utils/format';

interface LibraryStore {
  tracks: Track[];
  playlists: Playlist[];
  hydrated: boolean;
  isImporting: boolean;
  importProgress: ImportProgress | null;

  hydrate: () => Promise<void>;
  importFiles: (files: FileList | File[]) => Promise<ImportResult>;
  deleteTrack: (trackId: string) => Promise<void>;
  toggleFavorite: (trackId: string) => Promise<void>;
  recordTrackPlay: (trackId: string) => Promise<void>;
  updateTrackMeta: (trackId: string, patch: Partial<Pick<Track, 'title' | 'artist' | 'album'>>) => Promise<void>;

  createPlaylist: (name: string, description?: string, initialTrackIds?: string[]) => Promise<Playlist>;
  updatePlaylist: (id: string, patch: { name?: string; description?: string }) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addTracksToPlaylist: (playlistId: string, trackIds: string[]) => Promise<number>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  reorderPlaylistTracks: (playlistId: string, trackIds: string[]) => Promise<void>;
  importPlaylistsBatch: (playlists: Playlist[]) => Promise<void>;

  clearLibrary: () => Promise<void>;
}

export const useLibraryStore = create<LibraryStore>((set, get) => ({
  tracks: [],
  playlists: [],
  hydrated: false,
  isImporting: false,
  importProgress: null,

  hydrate: async () => {
    const [tracks, playlists] = await Promise.all([
      db.tracks.orderBy('addedAt').reverse().toArray(),
      db.playlists.orderBy('updatedAt').reverse().toArray(),
    ]);
    set({ tracks, playlists, hydrated: true });
  },

  importFiles: async (fileList) => {
    const files = Array.from(fileList).filter(isSupportedAudioFile);
    const result: ImportResult = {
      added: 0,
      skippedDuplicates: 0,
      failed: 0,
      failedNames: [],
    };

    if (files.length === 0) {
      return result;
    }

    set({
      isImporting: true,
      importProgress: { current: 0, total: files.length, fileName: files[0].name },
    });

    const existingFingerprints = new Set(get().tracks.map((t) => t.fingerprint));
    const newlyAdded: Track[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      set({
        importProgress: { current: i + 1, total: files.length, fileName: file.name },
      });

      const fingerprint = computeFileFingerprint(file);
      if (existingFingerprints.has(fingerprint)) {
        result.skippedDuplicates++;
        continue;
      }

      try {
        const meta = await parseAudioMetadata(file);
        const trackId = generateId('trk');
        const storageKey = trackId;
        await saveAudioFile(storageKey, file);

        const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath ?? '';
        const track: Track = {
          id: trackId,
          source: 'local',
          title: meta.title,
          artist: meta.artist,
          album: meta.album,
          albumArtist: meta.albumArtist,
          genre: meta.genre,
          year: meta.year,
          trackNumber: meta.trackNumber,
          duration: meta.duration,
          folderPath: sanitizeFolderPath(relPath),
          fileName: file.name,
          mimeType: file.type || 'audio/mpeg',
          sizeBytes: file.size,
          storageKey,
          coverDataUrl: meta.coverDataUrl,
          coverDominantColor: meta.coverDominantColor,
          isFavorite: false,
          playCount: 0,
          addedAt: Date.now(),
          fingerprint,
        };

        await db.tracks.put(track);
        existingFingerprints.add(fingerprint);
        newlyAdded.push(track);
        result.added++;
      } catch {
        result.failed++;
        result.failedNames.push(file.name);
      }
    }

    if (newlyAdded.length > 0) {
      set((s) => ({ tracks: [...newlyAdded.reverse(), ...s.tracks] }));
      // Ask browser not to evict local audio storage
      void requestPersistentStorage();
    }

    set({ isImporting: false, importProgress: null });
    return result;
  },

  deleteTrack: async (trackId) => {
    const track = get().tracks.find((t) => t.id === trackId);
    if (!track) return;

    await deleteAudioFile(track.storageKey);
    await db.tracks.delete(trackId);

    // Strip deleted track from every playlist
    const updatedPlaylists: Playlist[] = [];
    for (const pl of get().playlists) {
      if (pl.trackIds.includes(trackId)) {
        const next: Playlist = {
          ...pl,
          trackIds: pl.trackIds.filter((id) => id !== trackId),
          updatedAt: Date.now(),
        };
        await db.playlists.put(next);
        updatedPlaylists.push(next);
      } else {
        updatedPlaylists.push(pl);
      }
    }

    set((s) => ({
      tracks: s.tracks.filter((t) => t.id !== trackId),
      playlists: updatedPlaylists,
    }));
  },

  toggleFavorite: async (trackId) => {
    const track = get().tracks.find((t) => t.id === trackId);
    if (!track) return;
    const isFavorite = !track.isFavorite;
    await db.tracks.update(trackId, { isFavorite });
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, isFavorite } : t)),
    }));
  },

  recordTrackPlay: async (trackId) => {
    const track = get().tracks.find((t) => t.id === trackId);
    if (!track) return;
    const playCount = (track.playCount || 0) + 1;
    const lastPlayedAt = Date.now();
    await db.tracks.update(trackId, { playCount, lastPlayedAt });
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId ? { ...t, playCount, lastPlayedAt } : t
      ),
    }));
  },

  updateTrackMeta: async (trackId, patch) => {
    await db.tracks.update(trackId, patch);
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)),
    }));
  },

  createPlaylist: async (name, description = '', initialTrackIds = []) => {
    const now = Date.now();
    const playlist: Playlist = {
      id: generateId('pl'),
      name: name.trim(),
      description: description.trim() || undefined,
      trackIds: Array.from(new Set(initialTrackIds)),
      createdAt: now,
      updatedAt: now,
    };
    await db.playlists.put(playlist);
    set((s) => ({ playlists: [playlist, ...s.playlists] }));
    return playlist;
  },

  updatePlaylist: async (id, patch) => {
    const pl = get().playlists.find((p) => p.id === id);
    if (!pl) return;
    const updated: Playlist = {
      ...pl,
      name: patch.name !== undefined ? patch.name.trim() : pl.name,
      description: patch.description !== undefined ? patch.description.trim() || undefined : pl.description,
      updatedAt: Date.now(),
    };
    await db.playlists.put(updated);
    set((s) => ({
      playlists: s.playlists.map((p) => (p.id === id ? updated : p)),
    }));
  },

  deletePlaylist: async (id) => {
    await db.playlists.delete(id);
    set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id) }));
  },

  addTracksToPlaylist: async (playlistId, trackIds) => {
    const pl = get().playlists.find((p) => p.id === playlistId);
    if (!pl) return 0;
    const existing = new Set(pl.trackIds);
    const toAdd = trackIds.filter((id) => !existing.has(id));
    if (toAdd.length === 0) return 0;
    const updated: Playlist = {
      ...pl,
      trackIds: [...pl.trackIds, ...toAdd],
      updatedAt: Date.now(),
    };
    await db.playlists.put(updated);
    set((s) => ({
      playlists: s.playlists.map((p) => (p.id === playlistId ? updated : p)),
    }));
    return toAdd.length;
  },

  removeTrackFromPlaylist: async (playlistId, trackId) => {
    const pl = get().playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    const updated: Playlist = {
      ...pl,
      trackIds: pl.trackIds.filter((id) => id !== trackId),
      updatedAt: Date.now(),
    };
    await db.playlists.put(updated);
    set((s) => ({
      playlists: s.playlists.map((p) => (p.id === playlistId ? updated : p)),
    }));
  },

  reorderPlaylistTracks: async (playlistId, trackIds) => {
    const pl = get().playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    const updated: Playlist = { ...pl, trackIds, updatedAt: Date.now() };
    await db.playlists.put(updated);
    set((s) => ({
      playlists: s.playlists.map((p) => (p.id === playlistId ? updated : p)),
    }));
  },

  importPlaylistsBatch: async (newPlaylists) => {
    if (newPlaylists.length === 0) return;
    await db.playlists.bulkPut(newPlaylists);
    set((s) => ({ playlists: [...newPlaylists, ...s.playlists] }));
  },

  clearLibrary: async () => {
    await clearAllAudioFiles();
    await db.tracks.clear();
    await db.playlists.clear();
    set({ tracks: [], playlists: [] });
  },
}));
