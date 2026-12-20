import { Plus, ListMusic } from 'lucide-react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { PlaylistCollage } from '@/components/common/CoverArt';
import { useLibraryStore } from '@/store/libraryStore';
import { useUIStore } from '@/store/uiStore';
import type { Track } from '@/types/music';
import styles from './AddToPlaylistSheet.module.scss';

export function AddToPlaylistSheet() {
  const trackIds = useUIStore((s) => s.addToPlaylistTrackIds);
  const close = () => useUIStore.getState().openAddToPlaylist(null);
  const playlists = useLibraryStore((s) => s.playlists);
  const tracks = useLibraryStore((s) => s.tracks);
  const addTracksToPlaylist = useLibraryStore((s) => s.addTracksToPlaylist);
  const openPlaylistModal = useUIStore((s) => s.openPlaylistModal);
  const showToast = useUIStore((s) => s.showToast);

  if (!trackIds || trackIds.length === 0) return null;

  const trackMap = new Map(tracks.map((t) => [t.id, t]));

  const handleAdd = async (playlistId: string, name: string) => {
    const added = await addTracksToPlaylist(playlistId, trackIds);
    if (added > 0) {
      showToast(`Added ${added} ${added === 1 ? 'song' : 'songs'} to "${name}"`, 'success');
    } else {
      showToast(`Already in "${name}"`, 'info');
    }
    close();
  };

  return (
    <BottomSheet open={Boolean(trackIds)} onClose={close} title="Add to Playlist">
      <div className={styles.list}>
        <button
          type="button"
          className={styles.newBtn}
          onClick={() => {
            openPlaylistModal({ initialTrackIds: trackIds });
            close();
          }}
        >
          <span className={styles.newIcon}>
            <Plus size={20} />
          </span>
          <span>New Playlist</span>
        </button>

        {playlists.length === 0 ? (
          <div className={styles.empty}>
            <ListMusic size={28} />
            <p>No playlists yet. Create your first one above.</p>
          </div>
        ) : (
          playlists.map((pl) => {
            const plTracks = pl.trackIds
              .map((id) => trackMap.get(id))
              .filter((t): t is Track => Boolean(t));
            return (
              <button
                key={pl.id}
                type="button"
                className={styles.item}
                onClick={() => void handleAdd(pl.id, pl.name)}
              >
                <PlaylistCollage tracks={plTracks} alt={pl.name} size="sm" rounded="sm" />
                <div className={styles.meta}>
                  <span className={styles.name}>{pl.name}</span>
                  <span className={styles.count}>
                    {pl.trackIds.length} {pl.trackIds.length === 1 ? 'song' : 'songs'}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </BottomSheet>
  );
}
