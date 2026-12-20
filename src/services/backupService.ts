import type { Playlist, Track } from '@/types/music';
import { generateId } from '@/utils/format';

export interface PlaylistBackupFile {
  version: 1;
  exportedAt: string;
  playlists: Array<{
    name: string;
    description?: string;
    tracks: Array<{ title: string; artist: string; fileName: string }>;
  }>;
}

export function exportPlaylistsAsJson(playlists: Playlist[], allTracks: Track[]): void {
  const trackMap = new Map(allTracks.map((t) => [t.id, t]));
  const payload: PlaylistBackupFile = {
    version: 1,
    exportedAt: new Date().toISOString(),
    playlists: playlists.map((p) => ({
      name: p.name,
      description: p.description,
      tracks: p.trackIds
        .map((id) => trackMap.get(id))
        .filter((t): t is Track => Boolean(t))
        .map((t) => ({
          title: t.title,
          artist: t.artist,
          fileName: t.fileName,
        })),
    })),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `soundvault-playlists-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportPlaylistAsM3u(playlist: Playlist, allTracks: Track[]): void {
  const trackMap = new Map(allTracks.map((t) => [t.id, t]));
  const lines = ['#EXTM3U'];
  for (const id of playlist.trackIds) {
    const t = trackMap.get(id);
    if (!t) continue;
    lines.push(`#EXTINF:${Math.round(t.duration)},${t.artist} - ${t.title}`);
    lines.push(t.fileName);
  }
  const blob = new Blob([lines.join('\n')], { type: 'audio/x-mpegurl' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${playlist.name.replace(/[^a-z0-9-_ ]/gi, '_')}.m3u`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function parsePlaylistBackup(
  file: File,
  allTracks: Track[]
): Promise<Playlist[]> {
  const text = await file.text();
  const data = JSON.parse(text) as Partial<PlaylistBackupFile>;
  if (!Array.isArray(data.playlists)) {
    throw new Error('Invalid backup file format.');
  }

  const byFileName = new Map(allTracks.map((t) => [t.fileName.toLowerCase(), t.id]));
  const byTitleArtist = new Map(
    allTracks.map((t) => [`${t.title.toLowerCase()}::${t.artist.toLowerCase()}`, t.id])
  );

  const now = Date.now();
  return data.playlists
    .filter((p) => p && typeof p.name === 'string' && p.name.trim())
    .map((p) => {
      const matchedIds: string[] = [];
      for (const ref of p.tracks ?? []) {
        const id =
          byFileName.get((ref.fileName ?? '').toLowerCase()) ??
          byTitleArtist.get(`${(ref.title ?? '').toLowerCase()}::${(ref.artist ?? '').toLowerCase()}`);
        if (id && !matchedIds.includes(id)) {
          matchedIds.push(id);
        }
      }
      return {
        id: generateId('pl'),
        name: p.name.trim(),
        description: p.description?.trim(),
        trackIds: matchedIds,
        createdAt: now,
        updatedAt: now,
      };
    });
}
