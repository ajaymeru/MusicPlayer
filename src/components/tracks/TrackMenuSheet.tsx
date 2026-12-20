import {
  Heart,
  Info,
  ListEnd,
  ListPlus,
  ListStart,
  Play,
  Trash2,
} from 'lucide-react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { CoverArt } from '@/components/common/CoverArt';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useQueueStore } from '@/store/queueStore';
import { useUIStore } from '@/store/uiStore';
import styles from './TrackMenuSheet.module.scss';

export function TrackMenuSheet() {
  const trackId = useUIStore((s) => s.trackMenuId);
  const close = () => useUIStore.getState().openTrackMenu(null);
  const track = useLibraryStore((s) => s.tracks.find((t) => t.id === trackId));
  const tracks = useLibraryStore((s) => s.tracks);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const deleteTrack = useLibraryStore((s) => s.deleteTrack);
  const playNext = useQueueStore((s) => s.playNext);
  const addToQueue = useQueueStore((s) => s.addToQueue);
  const pruneDeletedTrack = useQueueStore((s) => s.pruneDeletedTrack);
  const playTrackInContext = usePlayerStore((s) => s.playTrackInContext);
  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const stopAndClear = usePlayerStore((s) => s.stopAndClear);
  const openAddToPlaylist = useUIStore((s) => s.openAddToPlaylist);
  const openTrackInfo = useUIStore((s) => s.openTrackInfo);
  const showToast = useUIStore((s) => s.showToast);

  if (!track) return null;

  const handlePlay = () => {
    void playTrackInContext(
      track.id,
      tracks.map((t) => t.id),
      { type: 'all', name: 'All Songs' }
    );
    close();
  };

  const handlePlayNext = () => {
    playNext([track.id]);
    showToast(`Playing "${track.title}" next`, 'success');
    close();
  };

  const handleAddQueue = () => {
    addToQueue([track.id]);
    showToast(`Added "${track.title}" to queue`, 'success');
    close();
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(`Remove "${track.title}" from SoundVault local storage?`);
    if (!confirmed) return;
    if (currentTrackId === track.id) {
      stopAndClear();
    }
    pruneDeletedTrack(track.id);
    await deleteTrack(track.id);
    showToast(`Removed "${track.title}"`, 'info');
    close();
  };

  return (
    <BottomSheet open={Boolean(track)} onClose={close}>
      <div className={styles.preview}>
        <CoverArt src={track.coverDataUrl} alt={track.title} seed={track.album} size="md" rounded="sm" />
        <div className={styles.previewMeta}>
          <span className={styles.title}>{track.title}</span>
          <span className={styles.sub}>
            {track.artist} • {track.album}
          </span>
        </div>
      </div>

      <div className={styles.list}>
        <button type="button" className={styles.item} onClick={handlePlay}>
          <Play size={20} />
          <span>Play Now</span>
        </button>
        <button type="button" className={styles.item} onClick={handlePlayNext}>
          <ListStart size={20} />
          <span>Play Next</span>
        </button>
        <button type="button" className={styles.item} onClick={handleAddQueue}>
          <ListEnd size={20} />
          <span>Add to Queue</span>
        </button>
        <button
          type="button"
          className={styles.item}
          onClick={() => {
            openAddToPlaylist([track.id]);
            close();
          }}
        >
          <ListPlus size={20} />
          <span>Add to Playlist</span>
        </button>
        <button
          type="button"
          className={styles.item}
          onClick={() => {
            void toggleFavorite(track.id);
            showToast(
              track.isFavorite ? 'Removed from Favorites' : 'Added to Favorites',
              'success'
            );
            close();
          }}
        >
          <Heart size={20} fill={track.isFavorite ? 'var(--accent)' : 'none'} color={track.isFavorite ? 'var(--accent)' : 'currentColor'} />
          <span>{track.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}</span>
        </button>
        <button
          type="button"
          className={styles.item}
          onClick={() => {
            openTrackInfo(track.id);
            close();
          }}
        >
          <Info size={20} />
          <span>Song Info</span>
        </button>
        <div className={styles.divider} />
        <button type="button" className={`${styles.item} ${styles.danger}`} onClick={() => void handleDelete()}>
          <Trash2 size={20} />
          <span>Remove from Library</span>
        </button>
      </div>
    </BottomSheet>
  );
}
