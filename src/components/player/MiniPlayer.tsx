import { useRef } from 'react';
import { Heart, Moon, Pause, Play, SkipForward } from 'lucide-react';
import { CoverArt } from '@/components/common/CoverArt';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useTimerStore } from '@/store/timerStore';
import { useUIStore } from '@/store/uiStore';
import styles from './MiniPlayer.module.scss';

export function MiniPlayer() {
  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);

  const track = useLibraryStore((s) => s.tracks.find((t) => t.id === currentTrackId));
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const setPlayerOpen = useUIStore((s) => s.setPlayerOpen);
  const timerActive = useTimerStore((s) => s.active);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  if (!track) return null;

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) void next(true);
      else void previous();
    } else if (dy < -48 && Math.abs(dy) > Math.abs(dx)) {
      setPlayerOpen(true);
    }
  };

  return (
    <div
      className={styles.wrapper}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className={styles.card}>
        <div className={styles.progressTrack} aria-hidden="true">
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>

        <button
          type="button"
          className={styles.mainBtn}
          onClick={() => setPlayerOpen(true)}
          aria-label={`Open player for ${track.title}`}
        >
          <CoverArt
            src={track.coverDataUrl}
            alt={track.title}
            seed={track.album || track.title}
            size="sm"
            rounded="sm"
          />
          <div className={styles.meta}>
            <span className={styles.title}>{track.title}</span>
            <span className={styles.artist}>
              {timerActive && <Moon size={11} className={styles.timerIcon} />}
              {track.artist}
            </span>
          </div>
        </button>

        <div className={styles.controls}>
          <button
            type="button"
            className={`${styles.iconBtn} ${track.isFavorite ? styles.favActive : ''}`}
            onClick={() => void toggleFavorite(track.id)}
            aria-label={track.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Heart size={19} fill={track.isFavorite ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            className={styles.playBtn}
            onClick={() => void togglePlayPause()}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause size={19} fill="currentColor" />
            ) : (
              <Play size={19} fill="currentColor" className={styles.playNudge} />
            )}
          </button>

          <button
            type="button"
            className={styles.nextBtn}
            onClick={() => void next(true)}
            aria-label="Next track"
          >
            <SkipForward size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
