import { BottomSheet } from '@/components/common/BottomSheet';
import { CoverArt } from '@/components/common/CoverArt';
import { useLibraryStore } from '@/store/libraryStore';
import { useUIStore } from '@/store/uiStore';
import { formatFileSize, formatTime } from '@/utils/format';
import styles from './TrackInfoModal.module.scss';

export function TrackInfoModal() {
  const trackId = useUIStore((s) => s.trackInfoId);
  const close = () => useUIStore.getState().openTrackInfo(null);
  const track = useLibraryStore((s) => s.tracks.find((t) => t.id === trackId));

  if (!track) return null;

  const rows: Array<[string, string]> = [
    ['Title', track.title],
    ['Artist', track.artist],
    ['Album', track.album],
    ['Duration', formatTime(track.duration)],
    ['Folder', track.folderPath],
    ['File Name', track.fileName],
    ['Format', track.mimeType || 'Unknown'],
    ['Size', formatFileSize(track.sizeBytes)],
    ['Play Count', String(track.playCount || 0)],
    ['Added', new Date(track.addedAt).toLocaleDateString()],
  ];

  if (track.year) rows.splice(3, 0, ['Year', String(track.year)]);
  if (track.genre) rows.splice(3, 0, ['Genre', track.genre]);

  return (
    <BottomSheet open={Boolean(track)} onClose={close} title="Song Info">
      <div className={styles.hero}>
        <CoverArt src={track.coverDataUrl} alt={track.title} seed={track.album} size="lg" rounded="md" />
        <div className={styles.heroText}>
          <h3>{track.title}</h3>
          <p>{track.artist}</p>
        </div>
      </div>

      <dl className={styles.grid}>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </BottomSheet>
  );
}
