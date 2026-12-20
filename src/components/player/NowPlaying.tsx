import { useEffect, useState } from 'react';
import {
  ChevronDown,
  Heart,
  ListMusic,
  Moon,
  MoreVertical,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { CoverArt } from '@/components/common/CoverArt';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useQueueStore } from '@/store/queueStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTimerStore } from '@/store/timerStore';
import { useUIStore } from '@/store/uiStore';
import { formatTime } from '@/utils/format';
import styles from './NowPlaying.module.scss';

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function NowPlaying() {
  const isOpen = useUIStore((s) => s.isPlayerOpen);
  const close = () => useUIStore.getState().setPlayerOpen(false);
  const setQueueOpen = useUIStore((s) => s.setQueueOpen);
  const setTimerOpen = useUIStore((s) => s.setTimerOpen);
  const openTrackMenu = useUIStore((s) => s.openTrackMenu);

  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const playbackRate = usePlayerStore((s) => s.playbackRate);
  const volume = usePlayerStore((s) => s.volume);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const seek = usePlayerStore((s) => s.seek);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const setPlaybackRate = usePlayerStore((s) => s.setPlaybackRate);
  const setVolume = usePlayerStore((s) => s.setVolume);

  const shuffleEnabled = useQueueStore((s) => s.shuffleEnabled);
  const repeatMode = useQueueStore((s) => s.repeatMode);
  const contextMeta = useQueueStore((s) => s.contextMeta);
  const toggleShuffle = useQueueStore((s) => s.toggleShuffle);
  const cycleRepeat = useQueueStore((s) => s.cycleRepeat);

  const track = useLibraryStore((s) => s.tracks.find((t) => t.id === currentTrackId));
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const dynamicArtTint = useSettingsStore((s) => s.dynamicArtTint);

  const timerActive = useTimerStore((s) => s.active);
  const timerMode = useTimerStore((s) => s.mode);
  const remainingSeconds = useTimerStore((s) => s.remainingSeconds);

  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === ' ' && (e.target as HTMLElement)?.tagName !== 'INPUT') {
        e.preventDefault();
        void togglePlayPause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, togglePlayPause]);

  if (!isOpen || !track) return null;

  const displayedTime = isScrubbing ? scrubValue : currentTime;
  const maxDur = Math.max(duration, 1);
  const progressPct = Math.min(100, (displayedTime / maxDur) * 100);
  const tintColor = dynamicArtTint && track.coverDominantColor ? track.coverDominantColor : undefined;

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const nextRate = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(nextRate);
  };

  const timerBadge = timerActive
    ? timerMode === 'end_of_track'
      ? 'End'
      : formatTime(remainingSeconds)
    : null;

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing"
      style={tintColor ? ({ '--player-tint': tintColor } as React.CSSProperties) : undefined}
    >
      {dynamicArtTint && <div className={styles.ambientGlow} aria-hidden="true" />}

      <div className={styles.container}>
        {/* Top Bar */}
        <header className={styles.topBar}>
          <button type="button" className={styles.topBtn} onClick={close} aria-label="Collapse player">
            <ChevronDown size={26} />
          </button>

          <div className={styles.contextInfo}>
            <span className={styles.contextLabel}>Playing from</span>
            <strong className={styles.contextName}>{contextMeta.name}</strong>
          </div>

          <button
            type="button"
            className={styles.topBtn}
            onClick={() => openTrackMenu(track.id)}
            aria-label="Track options"
          >
            <MoreVertical size={22} />
          </button>
        </header>

        {/* Hero Artwork */}
        <div className={styles.artworkStage}>
          <div className={`${styles.artworkFrame} ${isPlaying ? styles.playing : styles.paused}`}>
            <CoverArt
              src={track.coverDataUrl}
              alt={track.title}
              seed={track.album || track.title}
              size="hero"
              rounded="xl"
              className={styles.heroCover}
            />
          </div>
        </div>

        {/* Bottom Controls */}
        <div className={styles.lowerSection}>
          <div className={styles.titleRow}>
            <div className={styles.titleMeta}>
              <h1 className={styles.title}>{track.title}</h1>
              <p className={styles.artist}>
                {track.artist}
                {track.album && track.album !== 'Single / Unknown Album' ? ` • ${track.album}` : ''}
              </p>
            </div>
            <button
              type="button"
              className={`${styles.favBtn} ${track.isFavorite ? styles.favActive : ''}`}
              onClick={() => void toggleFavorite(track.id)}
              aria-label={track.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Heart size={24} fill={track.isFavorite ? 'currentColor' : 'none'} />
            </button>
          </div>

          {/* Scrub Bar */}
          <div className={styles.seekArea}>
            <input
              type="range"
              className={styles.seekSlider}
              min={0}
              max={maxDur}
              step={0.1}
              value={Math.min(displayedTime, maxDur)}
              style={{
                background: `linear-gradient(to right, var(--accent) ${progressPct}%, var(--border-strong) ${progressPct}%)`,
              }}
              aria-label="Seek position"
              onChange={(e) => {
                setIsScrubbing(true);
                setScrubValue(Number(e.target.value));
              }}
              onMouseUp={(e) => {
                const v = Number((e.target as HTMLInputElement).value);
                seek(v);
                setIsScrubbing(false);
              }}
              onTouchEnd={(e) => {
                const v = Number((e.target as HTMLInputElement).value);
                seek(v);
                setIsScrubbing(false);
              }}
            />
            <div className={styles.timeRow}>
              <span>{formatTime(displayedTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Main Transport Controls */}
          <div className={styles.transport}>
            <button
              type="button"
              className={`${styles.ctrlBtn} ${shuffleEnabled ? styles.ctrlActive : ''}`}
              onClick={toggleShuffle}
              aria-label="Toggle shuffle"
              aria-pressed={shuffleEnabled}
            >
              <Shuffle size={21} />
            </button>

            <button
              type="button"
              className={styles.skipBtn}
              onClick={() => void previous()}
              aria-label="Previous track"
            >
              <SkipBack size={28} fill="currentColor" />
            </button>

            <button
              type="button"
              className={styles.playCircle}
              onClick={() => void togglePlayPause()}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause size={30} fill="currentColor" />
              ) : (
                <Play size={30} fill="currentColor" className={styles.playNudge} />
              )}
            </button>

            <button
              type="button"
              className={styles.skipBtn}
              onClick={() => void next(true)}
              aria-label="Next track"
            >
              <SkipForward size={28} fill="currentColor" />
            </button>

            <button
              type="button"
              className={`${styles.ctrlBtn} ${repeatMode !== 'off' ? styles.ctrlActive : ''}`}
              onClick={cycleRepeat}
              aria-label={`Repeat mode: ${repeatMode}`}
            >
              {repeatMode === 'one' ? <Repeat1 size={21} /> : <Repeat size={21} />}
            </button>
          </div>

          {/* Volume (shown cleanly on desktop/tablets; mobile uses hardware buttons) */}
          <div className={styles.volumeRow}>
            <Volume2 size={16} className={styles.volIcon} />
            <input
              type="range"
              className={styles.volSlider}
              min={0}
              max={1}
              step={0.02}
              value={volume}
              aria-label="Volume"
              onChange={(e) => setVolume(Number(e.target.value))}
            />
          </div>

          {/* Utility Row: Speed / Sleep Timer / Queue */}
          <div className={styles.utilityRow}>
            <button
              type="button"
              className={`${styles.utilBtn} ${playbackRate !== 1 ? styles.utilActive : ''}`}
              onClick={cycleSpeed}
              aria-label="Change playback speed"
            >
              <span className={styles.speedPill}>{playbackRate}x</span>
              <span className={styles.utilLabel}>Speed</span>
            </button>

            <button
              type="button"
              className={`${styles.utilBtn} ${timerActive ? styles.utilActive : ''}`}
              onClick={() => setTimerOpen(true)}
              aria-label="Sleep timer"
            >
              <Moon size={20} fill={timerActive ? 'currentColor' : 'none'} />
              <span className={styles.utilLabel}>{timerBadge ?? 'Sleep Timer'}</span>
            </button>

            <button
              type="button"
              className={styles.utilBtn}
              onClick={() => setQueueOpen(true)}
              aria-label="Open queue"
            >
              <ListMusic size={20} />
              <span className={styles.utilLabel}>Queue</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
