import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Disc3,
  Folder,
  FolderPlus,
  Heart,
  Music,
  Play,
  Plus,
  RefreshCw,
  Shuffle,
  User,
} from 'lucide-react';
import { CoverArt, PlaylistCollage } from '@/components/common/CoverArt';
import { TrackRow } from '@/components/tracks/TrackRow';
import { useImportMusic } from '@/hooks/useImportMusic';
import { isNativeAndroid } from '@/native/localAudioScanner';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useQueueStore } from '@/store/queueStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useUIStore } from '@/store/uiStore';
import type { LibrarySegment, SortDirection, SortOption, Track } from '@/types/music';
import { shuffleArray } from '@/utils/format';
import styles from './LibraryView.module.scss';

const SEGMENTS: Array<{ id: LibrarySegment; label: string }> = [
  { id: 'songs', label: 'Songs' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'folders', label: 'Folders' },
  { id: 'favorites', label: 'Favorites' },
];

interface GroupSelection {
  type: 'album' | 'artist' | 'folder';
  name: string;
}

export function LibraryView() {
  const segment = useUIStore((s) => s.librarySegment);
  const setSegment = useUIStore((s) => s.setLibrarySegment);
  const openPlaylistDetail = useUIStore((s) => s.openPlaylistDetail);
  const openPlaylistModal = useUIStore((s) => s.openPlaylistModal);
  const allTracks = useLibraryStore((s) => s.tracks);
  const playlists = useLibraryStore((s) => s.playlists);
  const linkedFolder = useLibraryStore((s) => s.linkedFolder);
  const isImporting = useLibraryStore((s) => s.isImporting);
  const rescanLinkedFolder = useLibraryStore((s) => s.rescanLinkedFolder);
  const scanNativeDeviceAudio = useLibraryStore((s) => s.scanNativeDeviceAudio);
  const showToast = useUIStore((s) => s.showToast);
  const ignoreShortUnder = useSettingsStore((s) => s.ignoreShortClipsUnderSeconds);
  const playTrackInContext = usePlayerStore((s) => s.playTrackInContext);
  const { openFilePicker, openFolderPicker, renderInputs } = useImportMusic();

  const [sortBy, setSortBy] = useState<SortOption>('title');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [selectedGroup, setSelectedGroup] = useState<GroupSelection | null>(null);

  const visibleTracks = useMemo(
    () =>
      ignoreShortUnder > 0
        ? allTracks.filter((t) => t.duration === 0 || t.duration >= ignoreShortUnder)
        : allTracks,
    [allTracks, ignoreShortUnder]
  );

  const trackMap = useMemo(() => new Map(allTracks.map((t) => [t.id, t])), [allTracks]);

  const sortedTracks = useMemo(() => {
    const copy = [...visibleTracks];
    const mult = sortDir === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      switch (sortBy) {
        case 'title':
          return a.title.localeCompare(b.title) * mult;
        case 'artist':
          return a.artist.localeCompare(b.artist) * mult;
        case 'album':
          return a.album.localeCompare(b.album) * mult;
        case 'duration':
          return (a.duration - b.duration) * mult;
        case 'playCount':
          return (a.playCount - b.playCount) * mult;
        case 'addedAt':
        default:
          return (a.addedAt - b.addedAt) * mult;
      }
    });
    return copy;
  }, [visibleTracks, sortBy, sortDir]);

  const favoriteTracks = useMemo(
    () => sortedTracks.filter((t) => t.isFavorite),
    [sortedTracks]
  );

  const groupTracks = (keyFn: (t: Track) => string) => {
    const map = new Map<string, Track[]>();
    for (const t of visibleTracks) {
      const k = keyFn(t);
      const list = map.get(k);
      if (list) list.push(t);
      else map.set(k, [t]);
    }
    return Array.from(map.entries())
      .map(([name, items]) => ({ name, items }))
      .sort((a, b) => a.name.localeCompare(b.name));
  };

  const albums = useMemo(() => groupTracks((t) => t.album), [visibleTracks]);
  const artists = useMemo(() => groupTracks((t) => t.artist), [visibleTracks]);
  const folders = useMemo(() => groupTracks((t) => t.folderPath), [visibleTracks]);

  const handlePlayAll = (list: Track[], meta: { type: 'all' | 'album' | 'artist' | 'folder' | 'favorites'; name: string }) => {
    if (list.length === 0) return;
    void playTrackInContext(
      list[0].id,
      list.map((t) => t.id),
      meta
    );
  };

  const handleShuffleAll = (list: Track[], meta: { type: 'all' | 'album' | 'artist' | 'folder' | 'favorites'; name: string }) => {
    if (list.length === 0) return;
    const shuffled = shuffleArray(list);
    if (!useQueueStore.getState().shuffleEnabled) {
      useQueueStore.getState().toggleShuffle();
    }
    void playTrackInContext(
      shuffled[0].id,
      shuffled.map((t) => t.id),
      meta
    );
  };

  // Sub-view for selected Album / Artist / Folder
  if (selectedGroup) {
    const source =
      selectedGroup.type === 'album'
        ? albums
        : selectedGroup.type === 'artist'
        ? artists
        : folders;
    const group = source.find((g) => g.name === selectedGroup.name);
    const items = group?.items ?? [];

    return (
      <div className={styles.page}>
        {renderInputs()}
        <button
          type="button"
          className={styles.backBtn}
          onClick={() => setSelectedGroup(null)}
        >
          <ArrowLeft size={18} />
          <span>Back to {selectedGroup.type}s</span>
        </button>

        <div className={styles.groupHero}>
          <CoverArt
            src={items[0]?.coverDataUrl}
            alt={selectedGroup.name}
            seed={selectedGroup.name}
            size="lg"
            rounded="md"
          />
          <div className={styles.groupHeroMeta}>
            <h1>{selectedGroup.name}</h1>
            <p>
              {items.length} {items.length === 1 ? 'song' : 'songs'}
            </p>
          </div>
        </div>

        <div className={styles.actionBar}>
          <button
            type="button"
            className={styles.playPill}
            onClick={() => handlePlayAll(items, { type: selectedGroup.type, name: selectedGroup.name })}
          >
            <Play size={16} fill="currentColor" />
            <span>Play</span>
          </button>
          <button
            type="button"
            className={styles.shufflePill}
            onClick={() =>
              handleShuffleAll(items, { type: selectedGroup.type, name: selectedGroup.name })
            }
          >
            <Shuffle size={16} />
            <span>Shuffle</span>
          </button>
        </div>

        <div className={styles.trackList}>
          {items.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              showIndex={selectedGroup.type === 'album'}
              onPlay={() =>
                void playTrackInContext(
                  track.id,
                  items.map((t) => t.id),
                  { type: selectedGroup.type, name: selectedGroup.name }
                )
              }
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {renderInputs()}

      <div className={styles.headerRow}>
        <h1 className={styles.title}>Library</h1>
        <div className={styles.headerActions}>
          {(linkedFolder || isNativeAndroid()) && (
            <button
              type="button"
              className={styles.smallBtn}
              disabled={isImporting}
              onClick={async () => {
                const res = isNativeAndroid()
                  ? await scanNativeDeviceAudio(false)
                  : await rescanLinkedFolder(false);
                if (res) {
                  const removedPart = res.removed ? `, ${res.removed} removed` : '';
                  showToast(`Synced: ${res.added} added${removedPart}`, 'success');
                }
              }}
              aria-label="Rescan music library"
              title={`Rescan "${linkedFolder?.name ?? 'All Device Music'}"`}
            >
              <RefreshCw size={15} />
              <span>Sync</span>
            </button>
          )}
          {!isNativeAndroid() && (
            <>
              <button type="button" className={styles.smallBtn} onClick={openFolderPicker}>
                <FolderPlus size={16} />
                <span>Folder</span>
              </button>
              <button type="button" className={styles.smallBtnAccent} onClick={openFilePicker}>
                <Plus size={16} />
                <span>Add</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter Chips */}
      <div className={styles.chips} role="tablist">
        {SEGMENTS.map((seg) => (
          <button
            key={seg.id}
            type="button"
            role="tab"
            aria-selected={segment === seg.id}
            className={`${styles.chip} ${segment === seg.id ? styles.chipActive : ''}`}
            onClick={() => setSegment(seg.id)}
          >
            {seg.label}
          </button>
        ))}
      </div>

      {/* SONGS / FAVORITES */}
      {(segment === 'songs' || segment === 'favorites') && (() => {
        const list = segment === 'favorites' ? favoriteTracks : sortedTracks;
        const metaType = segment === 'favorites' ? 'favorites' : 'all';
        const metaName = segment === 'favorites' ? 'Favorites' : 'All Songs';

        return (
          <>
            <div className={styles.toolbar}>
              <div className={styles.toolbarBtns}>
                <button
                  type="button"
                  className={styles.playPill}
                  onClick={() => handlePlayAll(list, { type: metaType, name: metaName })}
                  disabled={list.length === 0}
                >
                  <Play size={15} fill="currentColor" />
                  <span>Play</span>
                </button>
                <button
                  type="button"
                  className={styles.shufflePill}
                  onClick={() => handleShuffleAll(list, { type: metaType, name: metaName })}
                  disabled={list.length === 0}
                >
                  <Shuffle size={15} />
                  <span>Shuffle</span>
                </button>
              </div>

              <div className={styles.sortWrap}>
                <select
                  className={styles.sortSelect}
                  value={sortBy}
                  aria-label="Sort tracks by"
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                >
                  <option value="title">Title</option>
                  <option value="artist">Artist</option>
                  <option value="album">Album</option>
                  <option value="addedAt">Date Added</option>
                  <option value="duration">Duration</option>
                  <option value="playCount">Most Played</option>
                </select>
                <button
                  type="button"
                  className={styles.sortDirBtn}
                  onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  aria-label={`Sort ${sortDir === 'asc' ? 'descending' : 'ascending'}`}
                >
                  <ArrowUpDown size={15} />
                </button>
              </div>
            </div>

            {list.length === 0 ? (
              <div className={styles.empty}>
                {segment === 'favorites' ? <Heart size={34} /> : <Music size={34} />}
                <p>
                  {segment === 'favorites'
                    ? 'Tap the heart on any song to save it here.'
                    : isNativeAndroid()
                    ? 'No songs found on this device.'
                    : 'No songs yet. Select your music folder or files above.'}
                </p>
              </div>
            ) : (
              <div className={styles.trackList}>
                {list.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    onPlay={() =>
                      void playTrackInContext(
                        track.id,
                        list.map((t) => t.id),
                        { type: metaType, name: metaName }
                      )
                    }
                  />
                ))}
              </div>
            )}
          </>
        );
      })()}

      {/* PLAYLISTS */}
      {segment === 'playlists' && (
        <div className={styles.grid}>
          <button
            type="button"
            className={styles.newPlaylistTile}
            onClick={() => openPlaylistModal({})}
          >
            <Plus size={28} />
            <span>New Playlist</span>
          </button>

          {playlists.map((pl) => {
            const plTracks = pl.trackIds
              .map((id) => trackMap.get(id))
              .filter((t): t is Track => Boolean(t));
            return (
              <button
                key={pl.id}
                type="button"
                className={styles.tile}
                onClick={() => openPlaylistDetail(pl.id)}
              >
                <PlaylistCollage tracks={plTracks} alt={pl.name} size="fill" rounded="md" />
                <strong>{pl.name}</strong>
                <span>
                  {pl.trackIds.length} {pl.trackIds.length === 1 ? 'song' : 'songs'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ALBUMS */}
      {segment === 'albums' &&
        (albums.length === 0 ? (
          <div className={styles.empty}>
            <Disc3 size={34} />
            <p>Import local music to see albums grouped automatically.</p>
          </div>
        ) : (
          <div className={styles.grid}>
            {albums.map((album) => (
              <button
                key={album.name}
                type="button"
                className={styles.tile}
                onClick={() => setSelectedGroup({ type: 'album', name: album.name })}
              >
                <CoverArt
                  src={album.items[0]?.coverDataUrl}
                  alt={album.name}
                  seed={album.name}
                  size="fill"
                  rounded="md"
                />
                <strong>{album.name}</strong>
                <span>{album.items[0]?.artist}</span>
              </button>
            ))}
          </div>
        ))}

      {/* ARTISTS */}
      {segment === 'artists' &&
        (artists.length === 0 ? (
          <div className={styles.empty}>
            <User size={34} />
            <p>Import local music to browse by artist.</p>
          </div>
        ) : (
          <div className={styles.groupList}>
            {artists.map((artist) => (
              <button
                key={artist.name}
                type="button"
                className={styles.groupRow}
                onClick={() => setSelectedGroup({ type: 'artist', name: artist.name })}
              >
                <CoverArt
                  src={artist.items[0]?.coverDataUrl}
                  alt={artist.name}
                  seed={artist.name}
                  size="md"
                  rounded="md"
                />
                <div className={styles.groupRowMeta}>
                  <strong>{artist.name}</strong>
                  <span>
                    {artist.items.length} {artist.items.length === 1 ? 'song' : 'songs'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        ))}

      {/* FOLDERS */}
      {segment === 'folders' &&
        (folders.length === 0 ? (
          <div className={styles.empty}>
            <Folder size={34} />
            <p>Import folders to keep songs organized by their original directory.</p>
          </div>
        ) : (
          <div className={styles.groupList}>
            {folders.map((folder) => (
              <button
                key={folder.name}
                type="button"
                className={styles.groupRow}
                onClick={() => setSelectedGroup({ type: 'folder', name: folder.name })}
              >
                <span className={styles.folderIcon}>
                  <Folder size={22} />
                </span>
                <div className={styles.groupRowMeta}>
                  <strong>{folder.name}</strong>
                  <span>
                    {folder.items.length} {folder.items.length === 1 ? 'song' : 'songs'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        ))}
    </div>
  );
}
