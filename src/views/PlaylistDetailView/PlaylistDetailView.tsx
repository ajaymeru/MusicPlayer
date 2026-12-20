import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Edit3,
  ListPlus,
  Play,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { PlaylistCollage } from '@/components/common/CoverArt';
import { TrackRow } from '@/components/tracks/TrackRow';
import { exportPlaylistAsM3u } from '@/services/backupService';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useQueueStore } from '@/store/queueStore';
import { useUIStore } from '@/store/uiStore';
import type { Track } from '@/types/music';
import { formatTotalDuration, shuffleArray } from '@/utils/format';
import styles from './PlaylistDetailView.module.scss';

export function PlaylistDetailView() {
  const playlistId = useUIStore((s) => s.selectedPlaylistId);
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const setLibrarySegment = useUIStore((s) => s.setLibrarySegment);
  const openPlaylistModal = useUIStore((s) => s.openPlaylistModal);
  const showToast = useUIStore((s) => s.showToast);

  const playlists = useLibraryStore((s) => s.playlists);
  const allTracks = useLibraryStore((s) => s.tracks);
  const addTracksToPlaylist = useLibraryStore((s) => s.addTracksToPlaylist);
  const removeTrackFromPlaylist = useLibraryStore((s) => s.removeTrackFromPlaylist);
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist);
  const playTrackInContext = usePlayerStore((s) => s.playTrackInContext);

  const [showAddSongs, setShowAddSongs] = useState(false);

  const playlist = playlists.find((p) => p.id === playlistId);
  const trackMap = useMemo(() => new Map(allTracks.map((t) => [t.id, t])), [allTracks]);

  const plTracks = useMemo(
    () =>
      (playlist?.trackIds ?? [])
        .map((id) => trackMap.get(id))
        .filter((t): t is Track => Boolean(t)),
    [playlist?.trackIds, trackMap]
  );

  const totalDuration = useMemo(
    () => plTracks.reduce((sum, t) => sum + (t.duration || 0), 0),
    [plTracks]
  );

  const availableTracks = useMemo(() => {
    const existing = new Set(playlist?.trackIds ?? []);
    return allTracks.filter((t) => !existing.has(t.id));
  }, [allTracks, playlist?.trackIds]);

  const goBack = () => {
    setLibrarySegment('playlists');
    setActiveTab('library');
  };

  if (!playlist) {
    return (
      <div className={styles.page}>
        <button type="button" className={styles.backBtn} onClick={goBack}>
          <ArrowLeft size={18} />
          <span>Back to Playlists</span>
        </button>
        <p className={styles.empty}>Playlist not found.</p>
      </div>
    );
  }

  const handlePlayAll = () => {
    if (plTracks.length === 0) return;
    void playTrackInContext(
      plTracks[0].id,
      plTracks.map((t) => t.id),
      { type: 'playlist', id: playlist.id, name: playlist.name }
    );
  };

  const handleShuffle = () => {
    if (plTracks.length === 0) return;
    const shuffled = shuffleArray(plTracks);
    if (!useQueueStore.getState().shuffleEnabled) {
      useQueueStore.getState().toggleShuffle();
    }
    void playTrackInContext(
      shuffled[0].id,
      shuffled.map((t) => t.id),
      { type: 'playlist', id: playlist.id, name: playlist.name }
    );
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete playlist "${playlist.name}"? Your song files will stay safe.`)) {
      return;
    }
    await deletePlaylist(playlist.id);
    showToast(`Deleted "${playlist.name}"`, 'info');
    goBack();
  };

  return (
    <div className={styles.page}>
      <button type="button" className={styles.backBtn} onClick={goBack}>
        <ArrowLeft size={18} />
        <span>Back to Playlists</span>
      </button>

      <div className={styles.hero}>
        <PlaylistCollage tracks={plTracks} alt={playlist.name} size="lg" rounded="lg" />
        <div className={styles.heroMeta}>
          <h1>{playlist.name}</h1>
          {playlist.description && <p className={styles.desc}>{playlist.description}</p>}
          <span className={styles.stats}>
            {plTracks.length} {plTracks.length === 1 ? 'song' : 'songs'} •{' '}
            {formatTotalDuration(totalDuration)}
          </span>
        </div>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.playPill}
          onClick={handlePlayAll}
          disabled={plTracks.length === 0}
        >
          <Play size={16} fill="currentColor" />
          <span>Play</span>
        </button>
        <button
          type="button"
          className={styles.secondaryPill}
          onClick={handleShuffle}
          disabled={plTracks.length === 0}
        >
          <Shuffle size={16} />
          <span>Shuffle</span>
        </button>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => setShowAddSongs(true)}
          aria-label="Add songs"
          title="Add songs"
        >
          <ListPlus size={20} />
        </button>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => openPlaylistModal({ editingId: playlist.id })}
          aria-label="Edit playlist"
          title="Edit playlist"
        >
          <Edit3 size={18} />
        </button>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => exportPlaylistAsM3u(playlist, allTracks)}
          aria-label="Export M3U playlist"
          title="Export M3U"
        >
          <Download size={18} />
        </button>
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.danger}`}
          onClick={() => void handleDelete()}
          aria-label="Delete playlist"
          title="Delete playlist"
        >
          <Trash2 size={18} />
        </button>
      </div>

      {plTracks.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>This playlist is empty.</p>
          <button
            type="button"
            className={styles.secondaryPill}
            onClick={() => setShowAddSongs(true)}
          >
            <ListPlus size={16} />
            <span>Add Songs</span>
          </button>
        </div>
      ) : (
        <div className={styles.list}>
          {plTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              showIndex
              onPlay={() =>
                void playTrackInContext(
                  track.id,
                  plTracks.map((t) => t.id),
                  { type: 'playlist', id: playlist.id, name: playlist.name }
                )
              }
              rightSlot={
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => void removeTrackFromPlaylist(playlist.id, track.id)}
                  aria-label="Remove from playlist"
                >
                  <X size={18} />
                </button>
              }
            />
          ))}
        </div>
      )}

      <BottomSheet
        open={showAddSongs}
        onClose={() => setShowAddSongs(false)}
        title="Add Songs to Playlist"
        tall
      >
        {availableTracks.length === 0 ? (
          <p className={styles.empty}>All songs in your library are already in this playlist.</p>
        ) : (
          <div className={styles.list}>
            {availableTracks.map((t) => (
              <TrackRow
                key={t.id}
                track={t}
                onPlay={() => {
                  void addTracksToPlaylist(playlist.id, [t.id]);
                  showToast(`Added "${t.title}"`, 'success');
                }}
                rightSlot={
                  <button
                    type="button"
                    className={styles.addTag}
                    onClick={() => {
                      void addTracksToPlaylist(playlist.id, [t.id]);
                      showToast(`Added "${t.title}"`, 'success');
                    }}
                  >
                    Add
                  </button>
                }
              />
            ))}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
