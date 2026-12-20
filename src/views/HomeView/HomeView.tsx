import { useMemo } from 'react';
import {
  Clock,
  FolderPlus,
  Heart,
  Music2,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { CoverArt, PlaylistCollage } from '@/components/common/CoverArt';
import { TrackRow } from '@/components/tracks/TrackRow';
import { useImportMusic } from '@/hooks/useImportMusic';
import { isNativeAndroid } from '@/native/localAudioScanner';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useUIStore } from '@/store/uiStore';
import type { Track } from '@/types/music';
import { getGreeting } from '@/utils/format';
import styles from './HomeView.module.scss';

export function HomeView() {
  const tracks = useLibraryStore((s) => s.tracks);
  const playlists = useLibraryStore((s) => s.playlists);
  const playTrackInContext = usePlayerStore((s) => s.playTrackInContext);
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const setLibrarySegment = useUIStore((s) => s.setLibrarySegment);
  const openPlaylistDetail = useUIStore((s) => s.openPlaylistDetail);
  const openPlaylistModal = useUIStore((s) => s.openPlaylistModal);
  const scanNativeDeviceAudio = useLibraryStore((s) => s.scanNativeDeviceAudio);
  const isImporting = useLibraryStore((s) => s.isImporting);
  const showToast = useUIStore((s) => s.showToast);
  const { openFilePicker, openFolderPicker, renderInputs } = useImportMusic();
  const nativeAndroid = isNativeAndroid();

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  const favorites = useMemo(() => tracks.filter((t) => t.isFavorite), [tracks]);
  const recentlyPlayed = useMemo(
    () =>
      tracks
        .filter((t) => Boolean(t.lastPlayedAt))
        .sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0))
        .slice(0, 8),
    [tracks]
  );
  const mostPlayed = useMemo(
    () =>
      tracks
        .filter((t) => t.playCount > 0)
        .sort((a, b) => b.playCount - a.playCount)
        .slice(0, 6),
    [tracks]
  );
  const recentlyAdded = useMemo(() => tracks.slice(0, 6), [tracks]);

  if (tracks.length === 0) {
    if (nativeAndroid) {
      return (
        <div className={styles.emptyWrap}>
          <div className={styles.heroBadge}>
            {isImporting ? <RefreshCw size={38} /> : <Music2 size={42} />}
          </div>
          <h1 className={styles.heroTitle}>
            {isImporting ? 'Loading your music...' : 'No songs found'}
          </h1>
          <p className={styles.heroSub}>
            {isImporting
              ? 'Scanning all audio folders on your phone.'
              : 'Download or copy MP3, M4A, FLAC, WAV, or OGG files to your phone, and SoundVault will show them here automatically.'}
          </p>
          {!isImporting && (
            <div className={styles.heroActions}>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={async () => {
                  const res = await scanNativeDeviceAudio(false);
                  if (res && res.failed > 0) {
                    showToast(res.failedNames[0] || 'Could not scan device storage', 'error');
                  } else if (res && res.added === 0) {
                    showToast('No audio files found on this device yet', 'info');
                  }
                }}
              >
                <RefreshCw size={18} />
                <span>Rescan Device</span>
              </button>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className={styles.emptyWrap}>
        {renderInputs()}
        <div className={styles.heroBadge}>
          <Music2 size={42} />
        </div>
        <h1 className={styles.heroTitle}>No songs yet</h1>
        <p className={styles.heroSub}>
          You are viewing the <strong>web preview</strong>. Browsers block automatic phone storage
          permissions — install the <strong>Android APK</strong> from GitHub Actions for the native
          Allow/Deny popup and automatic folder scanning.
        </p>

        <div className={styles.heroActions}>
          <button type="button" className={styles.primaryBtn} onClick={openFolderPicker}>
            <FolderPlus size={20} />
            <span>Select Music Folder</span>
          </button>
          <button type="button" className={styles.secondaryBtn} onClick={openFilePicker}>
            <Plus size={18} />
            <span>Select Audio Files</span>
          </button>
        </div>

        <div className={styles.privacyNote}>
          <ShieldCheck size={16} />
          <span>Everything stays on this device. Nothing is uploaded.</span>
        </div>
      </div>
    );
  }

  const playShortcut = (list: Track[], name: string) => {
    if (list.length === 0) return;
    void playTrackInContext(
      list[0].id,
      list.map((t) => t.id),
      { type: 'smart', name }
    );
  };

  return (
    <div className={styles.page}>
      {renderInputs()}

      <div className={styles.topRow}>
        <div>
          <h1 className={styles.greeting}>{getGreeting()}</h1>
          <p className={styles.stats}>
            {tracks.length} {tracks.length === 1 ? 'song' : 'songs'} offline • Zero ads
          </p>
        </div>
        {!nativeAndroid && (
          <button type="button" className={styles.addChip} onClick={openFilePicker}>
            <Plus size={16} />
            <span>Add</span>
          </button>
        )}
      </div>

      {/* Quick Shortcuts Grid */}
      <section className={styles.quickGrid} aria-label="Quick collections">
        <button
          type="button"
          className={styles.quickCard}
          onClick={() => {
            setLibrarySegment('favorites');
            setActiveTab('library');
          }}
        >
          <span className={`${styles.quickIcon} ${styles.iconFav}`}>
            <Heart size={18} fill="currentColor" />
          </span>
          <span className={styles.quickText}>
            <strong>Favorites</strong>
            <small>{favorites.length} songs</small>
          </span>
        </button>

        <button
          type="button"
          className={styles.quickCard}
          onClick={() => playShortcut(recentlyAdded, 'Recently Added')}
        >
          <span className={`${styles.quickIcon} ${styles.iconNew}`}>
            <Sparkles size={18} />
          </span>
          <span className={styles.quickText}>
            <strong>Recently Added</strong>
            <small>{recentlyAdded.length} songs</small>
          </span>
        </button>

        <button
          type="button"
          className={styles.quickCard}
          onClick={() =>
            playShortcut(recentlyPlayed.length > 0 ? recentlyPlayed : tracks, 'Recently Played')
          }
        >
          <span className={`${styles.quickIcon} ${styles.iconRecent}`}>
            <Clock size={18} />
          </span>
          <span className={styles.quickText}>
            <strong>Recently Played</strong>
            <small>{recentlyPlayed.length} songs</small>
          </span>
        </button>

        <button
          type="button"
          className={styles.quickCard}
          onClick={() => playShortcut(mostPlayed.length > 0 ? mostPlayed : tracks, 'Most Played')}
        >
          <span className={`${styles.quickIcon} ${styles.iconTop}`}>
            <TrendingUp size={18} />
          </span>
          <span className={styles.quickText}>
            <strong>Most Played</strong>
            <small>{mostPlayed.length} songs</small>
          </span>
        </button>
      </section>

      {/* Jump Back In */}
      {recentlyPlayed.length > 0 && (
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2>Jump Back In</h2>
          </div>
          <div className={styles.carousel}>
            {recentlyPlayed.map((t) => (
              <button
                key={t.id}
                type="button"
                className={styles.mediaCard}
                onClick={() =>
                  void playTrackInContext(
                    t.id,
                    recentlyPlayed.map((x) => x.id),
                    { type: 'smart', name: 'Recently Played' }
                  )
                }
              >
                <div className={styles.mediaArt}>
                  <CoverArt src={t.coverDataUrl} alt={t.title} seed={t.album || t.title} size="fill" rounded="md" />
                  <span className={styles.playBadge}>
                    <Play size={16} fill="currentColor" />
                  </span>
                </div>
                <span className={styles.cardTitle}>{t.title}</span>
                <span className={styles.cardSub}>{t.artist}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Playlists Row */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Your Playlists</h2>
          <button
            type="button"
            className={styles.textLink}
            onClick={() => openPlaylistModal({})}
          >
            + New
          </button>
        </div>

        {playlists.length === 0 ? (
          <button
            type="button"
            className={styles.emptyPlaylistCard}
            onClick={() => openPlaylistModal({})}
          >
            <Plus size={18} />
            <span>Create your first playlist</span>
          </button>
        ) : (
          <div className={styles.carousel}>
            {playlists.map((pl) => {
              const plTracks = pl.trackIds
                .map((id) => trackMap.get(id))
                .filter((t): t is Track => Boolean(t));
              return (
                <button
                  key={pl.id}
                  type="button"
                  className={styles.mediaCard}
                  onClick={() => openPlaylistDetail(pl.id)}
                >
                  <div className={styles.mediaArt}>
                    <PlaylistCollage tracks={plTracks} alt={pl.name} size="fill" rounded="md" />
                  </div>
                  <span className={styles.cardTitle}>{pl.name}</span>
                  <span className={styles.cardSub}>
                    {pl.trackIds.length} {pl.trackIds.length === 1 ? 'song' : 'songs'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Added Tracks */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Recently Added</h2>
          <button
            type="button"
            className={styles.textLink}
            onClick={() => {
              setLibrarySegment('songs');
              setActiveTab('library');
            }}
          >
            See all
          </button>
        </div>
        <div className={styles.trackList}>
          {recentlyAdded.map((track) => (
            <TrackRow
              key={track.id}
              track={track}
              onPlay={() =>
                void playTrackInContext(
                  track.id,
                  recentlyAdded.map((t) => t.id),
                  { type: 'smart', name: 'Recently Added' }
                )
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
}
