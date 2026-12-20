import { Heart, MoreVertical } from 'lucide-react';
import { CoverArt } from '@/components/common/CoverArt';
import { EqualizerBars } from '@/components/common/EqualizerBars';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useUIStore } from '@/store/uiStore';
import type { Track } from '@/types/music';
import { formatTime } from '@/utils/format';
import styles from './TrackRow.module.scss';

interface TrackRowProps {
  track: Track;
  index?: number;
  showIndex?: boolean;
  onPlay: () => void;
  rightSlot?: React.ReactNode;
}

export function TrackRow({ track, index, showIndex = false, onPlay, rightSlot }: TrackRowProps) {
  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const openTrackMenu = useUIStore((s) => s.openTrackMenu);

  const isActive = currentTrackId === track.id;

  return (
    <div className={`${styles.row} ${isActive ? styles.active : ''}`}>
      <button type="button" className={styles.mainBtn} onClick={onPlay}>
        {showIndex && (
          <span className={styles.index}>
            {isActive ? <EqualizerBars active={isPlaying} /> : (index ?? 0) + 1}
          </span>
        )}
        <div className={styles.coverWrap}>
          <CoverArt src={track.coverDataUrl} alt={track.title} seed={track.album || track.title} size="md" rounded="sm" />
          {!showIndex && isActive && (
            <div className={styles.activeOverlay}>
              <EqualizerBars active={isPlaying} />
            </div>
          )}
        </div>
        <div className={styles.meta}>
          <span className={styles.title}>{track.title}</span>
          <span className={styles.subtitle}>
            {track.artist}
            {track.album && track.album !== 'Single / Unknown Album' ? ` • ${track.album}` : ''}
          </span>
        </div>
      </button>

      <div className={styles.actions}>
        {rightSlot ? (
          rightSlot
        ) : (
          <>
            <span className={styles.duration}>{formatTime(track.duration)}</span>
            <button
              type="button"
              className={`${styles.iconBtn} ${track.isFavorite ? styles.favActive : ''}`}
              onClick={() => void toggleFavorite(track.id)}
              aria-label={track.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Heart size={18} fill={track.isFavorite ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => openTrackMenu(track.id)}
              aria-label="Track options"
            >
              <MoreVertical size={18} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
