import { create } from 'zustand';
import { db, getKV, setKV } from '@/db/database';
import {
  clearAllAudioFiles,
  deleteAudioFile,
  deleteDirectoryHandle,
  getDirectoryHandle,
  queryHandleReadPermission,
  requestHandleReadPermission,
  requestPersistentStorage,
  saveAudioFile,
  saveDirectoryHandle,
  saveTrackFileHandle,
  supportsDirectoryPicker,
  type DirectoryPickerWindow,
} from '@/db/storageAdapter';
import { isSupportedAudioFile, parseAudioMetadata } from '@/services/metadataParser';
import { isNativeAndroid, LocalAudioScanner } from '@/native/localAudioScanner';
import type {
  ImportProgress,
  ImportResult,
  LinkedFolderInfo,
  PermissionState,
  Playlist,
  Track,
} from '@/types/music';
import { computeFileFingerprint, generateId, sanitizeFolderPath } from '@/utils/format';
import { useSettingsStore } from './settingsStore';

const LINKED_META_KEY = 'linked_folder_meta';
let mediaObserverAttached = false;
let mediaObserverDebounce: number | null = null;

interface DiscoveredFile {
  handle: FileSystemFileHandle;
  file: File;
  folderPath: string;
}

type IterableDirectoryHandle = FileSystemDirectoryHandle & {
  values?: () => AsyncIterable<FileSystemHandle>;
};

async function scanDirectoryRecursively(
  dirHandle: FileSystemDirectoryHandle,
  parentPath: string,
  out: DiscoveredFile[]
): Promise<void> {
  const iter = (dirHandle as IterableDirectoryHandle).values?.();
  if (!iter) return;

  for await (const entry of iter) {
    // Skip hidden/system folders like .thumbnails or .trashed on Android
    if (entry.name.startsWith('.')) continue;

    if (entry.kind === 'directory') {
      const nextPath = parentPath ? `${parentPath} / ${entry.name}` : entry.name;
      await scanDirectoryRecursively(entry as FileSystemDirectoryHandle, nextPath, out);
    } else if (entry.kind === 'file') {
      try {
        const fileHandle = entry as FileSystemFileHandle;
        const file = await fileHandle.getFile();
        if (isSupportedAudioFile(file)) {
          out.push({
            handle: fileHandle,
            file,
            folderPath: parentPath || dirHandle.name || 'Music',
          });
        }
      } catch {
        // Skip unreadable entries gracefully
      }
    }
  }
}

interface LibraryStore {
  tracks: Track[];
  playlists: Playlist[];
  hydrated: boolean;
  isImporting: boolean;
  importProgress: ImportProgress | null;
  permissionState: PermissionState;
  linkedFolder: LinkedFolderInfo | null;

  hydrate: () => Promise<void>;
  requestNativeAudioAccess: () => Promise<'granted' | 'denied'>;
  scanNativeDeviceAudio: (quiet?: boolean) => Promise<ImportResult | null>;
  openNativeAppSettings: () => Promise<void>;
  grantFolderPermission: () => Promise<{ status: 'granted' | 'cancelled' | 'unsupported' | 'denied'; result?: ImportResult }>;
  reconnectFolderPermission: () => Promise<'granted' | 'denied'>;
  rescanLinkedFolder: (quiet?: boolean) => Promise<ImportResult | null>;
  disconnectLinkedFolder: () => Promise<void>;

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
  permissionState: 'unknown',
  linkedFolder: null,

  hydrate: async () => {
    // On Native Android APK (Capacitor), check real OS READ_MEDIA_AUDIO / READ_EXTERNAL_STORAGE permission
    if (isNativeAndroid()) {
      const [tracks, playlists] = await Promise.all([
        db.tracks.orderBy('addedAt').reverse().toArray(),
        db.playlists.orderBy('updatedAt').reverse().toArray(),
      ]);

      try {
        // Real-time auto-refresh when songs are downloaded/deleted on the phone
        if (!mediaObserverAttached) {
          mediaObserverAttached = true;
          void LocalAudioScanner.addListener('mediaStoreChanged', () => {
            if (mediaObserverDebounce !== null) {
              window.clearTimeout(mediaObserverDebounce);
            }
            mediaObserverDebounce = window.setTimeout(() => {
              void get().scanNativeDeviceAudio(true);
            }, 1200);
          });
        }

        const perm = await LocalAudioScanner.checkAudioPermission();
        if (perm.granted) {
          set({
            tracks,
            playlists,
            hydrated: true,
            permissionState: 'granted',
            linkedFolder: {
              name: 'All Device Music',
              lastSyncedAt: Date.now(),
              trackCount: tracks.length,
            },
          });
          // Automatically sync every audio folder on the phone!
          void get().scanNativeDeviceAudio(true);
          return;
        }

        set({
          tracks,
          playlists,
          hydrated: true,
          permissionState: perm.state === 'denied' ? 'denied' : 'not_granted',
        });
        return;
      } catch {
        set({ tracks, playlists, hydrated: true, permissionState: 'not_granted' });
        return;
      }
    }

    const [tracks, playlists, dirHandle, linkedMeta] = await Promise.all([
      db.tracks.orderBy('addedAt').reverse().toArray(),
      db.playlists.orderBy('updatedAt').reverse().toArray(),
      getDirectoryHandle(),
      getKV<LinkedFolderInfo | null>(LINKED_META_KEY, null),
    ]);

    const onboardingDone = useSettingsStore.getState().hasCompletedPermissionOnboarding;
    let permissionState: PermissionState = 'not_granted';

    if (dirHandle) {
      const perm = await queryHandleReadPermission(dirHandle);
      permissionState = perm === 'granted' ? 'granted' : 'prompt';
    } else if (tracks.length > 0 || onboardingDone) {
      permissionState = 'fallback_ready';
    }

    set({
      tracks,
      playlists,
      hydrated: true,
      permissionState,
      linkedFolder: linkedMeta,
    });

    // Silently sync newly added/deleted songs when permission is already granted
    if (dirHandle && permissionState === 'granted') {
      void get().rescanLinkedFolder(true);
    }
  },

  requestNativeAudioAccess: async () => {
    if (!isNativeAndroid()) return 'denied';
    try {
      const res = await LocalAudioScanner.requestAudioPermission();
      if (res.granted) {
        useSettingsStore.getState().setHasCompletedPermissionOnboarding(true);
        const scanResult = await get().scanNativeDeviceAudio(false);
        set({ permissionState: 'granted' });
        if (scanResult && scanResult.failed > 0 && scanResult.added === 0 && get().tracks.length === 0) {
          // Allow UI to open even if device scan had issues so user can retry Sync
          return 'granted';
        }
        return 'granted';
      }
      set({ permissionState: res.state === 'denied' ? 'denied' : 'not_granted' });
      return 'denied';
    } catch {
      set({ permissionState: 'denied' });
      return 'denied';
    }
  },

  scanNativeDeviceAudio: async (quiet = false) => {
    if (!isNativeAndroid()) return null;

    set({
      isImporting: true,
      importProgress: quiet
        ? null
        : { current: 0, total: 0, fileName: 'Scanning all phone music folders...' },
    });

    const result: ImportResult = {
      added: 0,
      removed: 0,
      skippedDuplicates: 0,
      failed: 0,
      failedNames: [],
    };

    try {
      const scanned = await LocalAudioScanner.scanDeviceAudio();
      const existingTracks = get().tracks;
      const existingById = new Map(existingTracks.map((t) => [t.id, t]));
      const seenIds = new Set<string>();
      const upsertedTracks: Track[] = [];

      for (const nt of scanned.tracks) {
        seenIds.add(nt.id);
        const prev = existingById.get(nt.id);
        if (prev) {
          // Preserve user's favorite, playCount, lastPlayedAt while refreshing file metadata
          const updated: Track = {
            ...prev,
            title: nt.title,
            artist: nt.artist,
            album: nt.album,
            duration: nt.duration,
            folderPath: nt.folderPath,
            fileName: nt.fileName,
            localPath: nt.localPath,
            contentUri: nt.contentUri,
            storageType: 'mediastore',
            coverDataUrl: nt.coverDataUrl ?? prev.coverDataUrl,
          };
          upsertedTracks.push(updated);
          result.skippedDuplicates++;
        } else {
          upsertedTracks.push({
            id: nt.id,
            source: 'local',
            title: nt.title,
            artist: nt.artist,
            album: nt.album,
            year: nt.year,
            trackNumber: nt.trackNumber,
            duration: nt.duration,
            folderPath: nt.folderPath,
            fileName: nt.fileName,
            mimeType: nt.mimeType,
            sizeBytes: nt.sizeBytes,
            storageKey: nt.id,
            storageType: 'mediastore',
            localPath: nt.localPath,
            contentUri: nt.contentUri,
            coverDataUrl: nt.coverDataUrl,
            isFavorite: false,
            playCount: 0,
            addedAt: nt.addedAt,
            fingerprint: `${nt.fileName.toLowerCase()}::${nt.sizeBytes}::${nt.localPath}`,
          });
          result.added++;
        }
      }

      if (upsertedTracks.length > 0) {
        await db.tracks.bulkPut(upsertedTracks);
      }

      // Remove MediaStore tracks that were deleted from the phone
      const removedIds: string[] = [];
      for (const prev of existingTracks) {
        if (prev.storageType === 'mediastore' && !seenIds.has(prev.id)) {
          await db.tracks.delete(prev.id);
          removedIds.push(prev.id);
        }
      }
      result.removed = removedIds.length;

      const keptManual = existingTracks.filter((t) => t.storageType !== 'mediastore');
      const nextTracks = [...upsertedTracks, ...keptManual].sort(
        (a, b) => b.addedAt - a.addedAt
      );

      const linkedInfo: LinkedFolderInfo = {
        name: 'All Device Music',
        lastSyncedAt: Date.now(),
        trackCount: scanned.count,
      };
      await setKV(LINKED_META_KEY, linkedInfo);

      set({
        tracks: nextTracks,
        linkedFolder: linkedInfo,
        permissionState: 'granted',
      });
    } catch (err) {
      result.failed++;
      result.failedNames.push(err instanceof Error ? err.message : 'Device scan failed');
    } finally {
      set({ isImporting: false, importProgress: null });
    }

    return result;
  },

  openNativeAppSettings: async () => {
    if (!isNativeAndroid()) return;
    try {
      await LocalAudioScanner.openAppSettings();
    } catch {
      // Ignore
    }
  },

  grantFolderPermission: async () => {
    if (!supportsDirectoryPicker()) {
      return { status: 'unsupported' };
    }

    const picker = (window as DirectoryPickerWindow).showDirectoryPicker;
    if (!picker) return { status: 'unsupported' };

    try {
      const dirHandle = await picker({
        id: 'soundvault-music-library',
        mode: 'read',
        startIn: 'music',
      });

      const perm = await requestHandleReadPermission(dirHandle);
      if (perm !== 'granted') {
        return { status: 'denied' };
      }

      await saveDirectoryHandle(dirHandle);
      useSettingsStore.getState().setHasCompletedPermissionOnboarding(true);
      set({
        permissionState: 'granted',
        linkedFolder: {
          name: dirHandle.name,
          lastSyncedAt: Date.now(),
          trackCount: 0,
        },
      });

      const result = await get().rescanLinkedFolder(false);
      return { status: 'granted', result: result ?? undefined };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      return { status: 'unsupported' };
    }
  },

  reconnectFolderPermission: async () => {
    const dirHandle = await getDirectoryHandle();
    if (!dirHandle) {
      set({ permissionState: 'not_granted' });
      return 'denied';
    }

    const perm = await requestHandleReadPermission(dirHandle);
    if (perm === 'granted') {
      set({ permissionState: 'granted' });
      void get().rescanLinkedFolder(false);
      return 'granted';
    }
    return 'denied';
  },

  rescanLinkedFolder: async (quiet = false) => {
    const dirHandle = await getDirectoryHandle();
    if (!dirHandle) return null;

    const perm = await queryHandleReadPermission(dirHandle);
    if (perm !== 'granted') {
      set({ permissionState: 'prompt' });
      return null;
    }

    set({
      isImporting: true,
      importProgress: quiet
        ? null
        : { current: 0, total: 0, fileName: `Scanning "${dirHandle.name}"...` },
    });

    const result: ImportResult = {
      added: 0,
      removed: 0,
      skippedDuplicates: 0,
      failed: 0,
      failedNames: [],
    };

    try {
      const discovered: DiscoveredFile[] = [];
      await scanDirectoryRecursively(dirHandle, dirHandle.name, discovered);

      const currentTracks = get().tracks;
      const byFingerprint = new Map(currentTracks.map((t) => [t.fingerprint, t]));
      const seenFingerprints = new Set<string>();
      const newlyAdded: Track[] = [];

      for (let i = 0; i < discovered.length; i++) {
        const { handle, file, folderPath } = discovered[i];
        const fingerprint = computeFileFingerprint(file);
        seenFingerprints.add(fingerprint);

        set({
          importProgress: {
            current: i + 1,
            total: discovered.length,
            fileName: file.name,
          },
        });

        const existing = byFingerprint.get(fingerprint);
        if (existing) {
          // Refresh handle reference if needed so playback stays valid
          if (existing.storageType === 'handle') {
            await saveTrackFileHandle(existing.storageKey, handle);
          }
          result.skippedDuplicates++;
          continue;
        }

        try {
          const meta = await parseAudioMetadata(file);
          const trackId = generateId('trk');
          await saveTrackFileHandle(trackId, handle);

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
            folderPath,
            fileName: file.name,
            mimeType: file.type || 'audio/mpeg',
            sizeBytes: file.size,
            storageKey: trackId,
            storageType: 'handle',
            coverDataUrl: meta.coverDataUrl,
            coverDominantColor: meta.coverDominantColor,
            isFavorite: false,
            playCount: 0,
            addedAt: Date.now(),
            fingerprint,
          };

          await db.tracks.put(track);
          newlyAdded.push(track);
          result.added++;
        } catch {
          result.failed++;
          result.failedNames.push(file.name);
        }
      }

      // Prune handle-backed tracks whose files were deleted from the device folder
      const removedIds: string[] = [];
      for (const existing of currentTracks) {
        if (existing.storageType === 'handle' && !seenFingerprints.has(existing.fingerprint)) {
          await deleteAudioFile(existing.storageKey);
          await db.tracks.delete(existing.id);
          removedIds.push(existing.id);
        }
      }
      result.removed = removedIds.length;

      const removedSet = new Set(removedIds);
      const nextTracks = [
        ...newlyAdded.reverse(),
        ...currentTracks.filter((t) => !removedSet.has(t.id)),
      ];

      const linkedInfo: LinkedFolderInfo = {
        name: dirHandle.name,
        lastSyncedAt: Date.now(),
        trackCount: discovered.length,
      };
      await setKV(LINKED_META_KEY, linkedInfo);

      set({
        tracks: nextTracks,
        linkedFolder: linkedInfo,
        permissionState: 'granted',
      });

      if (newlyAdded.length > 0) {
        void requestPersistentStorage();
      }
    } finally {
      set({ isImporting: false, importProgress: null });
    }

    return result;
  },

  disconnectLinkedFolder: async () => {
    await deleteDirectoryHandle();
    await setKV(LINKED_META_KEY, null);

    const remaining: Track[] = [];
    const removedIds = new Set<string>();
    for (const t of get().tracks) {
      if (t.storageType === 'handle') {
        await deleteAudioFile(t.storageKey);
        await db.tracks.delete(t.id);
        removedIds.add(t.id);
      } else {
        remaining.push(t);
      }
    }

    const updatedPlaylists: Playlist[] = [];
    for (const pl of get().playlists) {
      const nextIds = pl.trackIds.filter((id) => !removedIds.has(id));
      if (nextIds.length !== pl.trackIds.length) {
        const next = { ...pl, trackIds: nextIds, updatedAt: Date.now() };
        await db.playlists.put(next);
        updatedPlaylists.push(next);
      } else {
        updatedPlaylists.push(pl);
      }
    }

    set({
      tracks: remaining,
      playlists: updatedPlaylists,
      linkedFolder: null,
      permissionState: remaining.length > 0 ? 'fallback_ready' : 'not_granted',
    });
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
        const storageType = await saveAudioFile(storageKey, file);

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
          storageType,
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
      useSettingsStore.getState().setHasCompletedPermissionOnboarding(true);
      set((s) => ({
        tracks: [...newlyAdded.reverse(), ...s.tracks],
        permissionState: s.permissionState === 'not_granted' ? 'fallback_ready' : s.permissionState,
      }));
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
    await setKV(LINKED_META_KEY, null);
    useSettingsStore.getState().setHasCompletedPermissionOnboarding(false);
    set({ tracks: [], playlists: [], linkedFolder: null, permissionState: 'not_granted' });
  },
}));
