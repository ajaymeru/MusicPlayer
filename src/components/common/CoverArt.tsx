import { Music } from 'lucide-react';
import type { Track } from '@/types/music';
import { getFallbackGradient } from '@/utils/artwork';
import styles from './CoverArt.module.scss';

type CoverSize = 'xs' | 'sm' | 'md' | 'lg' | 'hero' | 'fill';
type CoverRounded = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASS: Record<CoverSize, string> = {
  xs: styles.sizeXs,
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
  hero: styles.sizeHero,
  fill: styles.sizeFill,
};

const ROUND_CLASS: Record<CoverRounded, string> = {
  sm: styles.roundSm,
  md: styles.roundMd,
  lg: styles.roundLg,
  xl: styles.roundXl,
};

interface CoverArtProps {
  src?: string;
  alt: string;
  seed?: string;
  size?: CoverSize;
  rounded?: CoverRounded;
  className?: string;
}

export function CoverArt({
  src,
  alt,
  seed,
  size = 'md',
  rounded = 'sm',
  className = '',
}: CoverArtProps) {
  const grad = getFallbackGradient(seed || alt || 'soundvault');

  return (
    <div
      className={`${styles.cover} ${SIZE_CLASS[size]} ${ROUND_CLASS[rounded]} ${className}`}
      style={!src ? { background: grad.css } : undefined}
    >
      {src ? (
        <img src={src} alt={alt} loading="lazy" decoding="async" className={styles.img} />
      ) : (
        <Music className={styles.fallbackIcon} aria-hidden="true" />
      )}
    </div>
  );
}

interface PlaylistCollageProps {
  tracks: Track[];
  alt: string;
  size?: 'sm' | 'md' | 'lg' | 'fill';
  rounded?: CoverRounded;
  className?: string;
}

export function PlaylistCollage({
  tracks,
  alt,
  size = 'md',
  rounded = 'md',
  className = '',
}: PlaylistCollageProps) {
  const uniqueCovers: string[] = [];
  for (const t of tracks) {
    if (t.coverDataUrl && !uniqueCovers.includes(t.coverDataUrl)) {
      uniqueCovers.push(t.coverDataUrl);
    }
    if (uniqueCovers.length === 4) break;
  }

  if (uniqueCovers.length < 4) {
    return (
      <CoverArt
        src={uniqueCovers[0]}
        alt={alt}
        seed={alt}
        size={size}
        rounded={rounded}
        className={className}
      />
    );
  }

  return (
    <div
      className={`${styles.cover} ${styles.collage} ${SIZE_CLASS[size]} ${ROUND_CLASS[rounded]} ${className}`}
      aria-label={alt}
    >
      {uniqueCovers.map((url, idx) => (
        <img key={idx} src={url} alt="" loading="lazy" className={styles.collageImg} />
      ))}
    </div>
  );
}
