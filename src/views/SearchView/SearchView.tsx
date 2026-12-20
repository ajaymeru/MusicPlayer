import { useMemo } from 'react';
import { Search as SearchIcon, X } from 'lucide-react';
import { PlaylistCollage } from '@/components/common/CoverArt';
import { TrackRow } from '@/components/tracks/TrackRow';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useUIStore } from '@/store/uiStore';
import type { Track } from '@/types/music';
import styles from './SearchView.module.scss';

export function SearchView() {
  const query = useUIStore((s) => s.searchQuery);
  const setQuery = useUIStore((s) => s.setSearchQuery);
  const openPlaylistDetail = useUIStore((s) => s.openPlaylistDetail);
  const tracks = useLibraryStore((s) => s.tracks);
  const playlists = useLibraryStore((s) => s.playlists);
  const playTrackInContext = usePlayerStore((s) => s.playTrackInContext);

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  const normalized = query.trim().toLowerCase();

  const matchedTracks = useMemo(() => {
    if (!normalized) return [];
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(normalized) ||
        t.artist.toLowerCase().includes(normalized) ||
        t.album.toLowerCase().includes(normalized) ||
        t.folderPath.toLowerCase().includes(normalized) ||
        t.fileName.toLowerCase().includes(normalized)
    );
  }, [tracks, normalized]);

  const matchedPlaylists = useMemo(() => {
    if (!normalized) return [];
    return playlists.filter(
      (p) =>
        p.name.toLowerCase().includes(normalized) ||
        (p.description ?? '').toLowerCase().includes(normalized)
    );
  }, [playlists, normalized]);

  const hasResults = matchedTracks.length > 0 || matchedPlaylists.length > 0;

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Search</h1>

      <div className={styles.searchBar}>
        <SearchIcon size={20} className={styles.searchIcon} />
        <input
          type="search"
          className={styles.input}
          placeholder="Songs, artists, albums, folders, playlists..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className={styles.clearBtn}
            onClick={() => setQuery('')}
            aria-label="Clear search"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {!normalized ? (
        <div className={styles.hint}>
          <SearchIcon size={36} />
          <p>Instant offline search across all {tracks.length} imported songs and playlists.</p>
        </div>
      ) : !hasResults ? (
        <div className={styles.hint}>
          <p>No matches found for &ldquo;{query}&rdquo;.</p>
        </div>
      ) : (
        <div className={styles.results}>
          {matchedPlaylists.length > 0 && (
            <section className={styles.section}>
              <h2>Playlists</h2>
              <div className={styles.playlistList}>
                {matchedPlaylists.map((pl) => {
                  const plTracks = pl.trackIds
                    .map((id) => trackMap.get(id))
                    .filter((t): t is Track => Boolean(t));
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      className={styles.plRow}
                      onClick={() => openPlaylistDetail(pl.id)}
                    >
                      <PlaylistCollage tracks={plTracks} alt={pl.name} size="md" rounded="sm" />
                      <div className={styles.plMeta}>
                        <strong>{pl.name}</strong>
                        <span>
                          {pl.trackIds.length} {pl.trackIds.length === 1 ? 'song' : 'songs'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {matchedTracks.length > 0 && (
            <section className={styles.section}>
              <h2>Songs ({matchedTracks.length})</h2>
              <div className={styles.list}>
                {matchedTracks.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    onPlay={() =>
                      void playTrackInContext(
                        track.id,
                        matchedTracks.map((t) => t.id),
                        { type: 'search', name: `Search: ${query}` }
                      )
                    }
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
