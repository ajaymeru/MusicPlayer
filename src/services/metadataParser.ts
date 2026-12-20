import { parseBlob } from 'music-metadata';
import { parseFallbackFilename } from '@/utils/format';

export interface ParsedAudioMeta {
  title: string;
  artist: string;
  album: string;
  albumArtist?: string;
  genre?: string;
  year?: number;
  trackNumber?: number;
  duration: number;
  coverDataUrl?: string;
  coverDominantColor?: string;
}

const COVER_SIZE = 280;

function extractDominantColor(ctx: CanvasRenderingContext2D, w: number, h: number): string | undefined {
  try {
    const data = ctx.getImageData(0, 0, w, h).data;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;
    const step = 16; // Sample every 4th pixel (4 * 4)

    for (let i = 0; i < data.length; i += step) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 180) continue;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (max + min) / 2;
      const sat = max === min ? 0 : (max - min) / (lum > 127 ? 510 - max - min : max + min);

      // Prefer vivid, mid-brightness colors for nice ambient tint
      if (lum > 28 && lum < 228 && sat > 0.14) {
        rSum += r;
        gSum += g;
        bSum += b;
        count++;
      }
    }

    if (count === 0) {
      // Fallback average
      for (let i = 0; i < data.length; i += 64) {
        rSum += data[i];
        gSum += data[i + 1];
        bSum += data[i + 2];
        count++;
      }
    }

    if (count === 0) return undefined;
    const r = Math.round(rSum / count);
    const g = Math.round(gSum / count);
    const b = Math.round(bSum / count);
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
      .toString(16)
      .padStart(2, '0')}`;
  } catch {
    return undefined;
  }
}

async function processCoverPicture(
  data: Uint8Array,
  format: string
): Promise<{ dataUrl?: string; dominantColor?: string }> {
  let blobUrl = '';
  try {
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    const blob = new Blob([copy], { type: format || 'image/jpeg' });
    blobUrl = URL.createObjectURL(blob);

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    const ratio = Math.min(COVER_SIZE / img.naturalWidth, COVER_SIZE / img.naturalHeight, 1);
    const w = Math.max(1, Math.round(img.naturalWidth * ratio));
    const h = Math.max(1, Math.round(img.naturalHeight * ratio));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return {};

    ctx.drawImage(img, 0, 0, w, h);
    const dominantColor = extractDominantColor(ctx, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    return { dataUrl, dominantColor };
  } catch {
    return {};
  } finally {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  }
}

function probeDurationWithAudio(file: File): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    const url = URL.createObjectURL(file);
    const cleanup = () => {
      audio.src = '';
      URL.revokeObjectURL(url);
    };
    const timer = window.setTimeout(() => {
      cleanup();
      resolve(0);
    }, 3000);

    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      cleanup();
      resolve(dur);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(0);
    };
    audio.src = url;
  });
}

export async function parseAudioMetadata(file: File): Promise<ParsedAudioMeta> {
  const fallback = parseFallbackFilename(file.name);

  try {
    const meta = await parseBlob(file, { duration: true, skipCovers: false });
    const common = meta.common;
    let duration = meta.format.duration ?? 0;

    if (!Number.isFinite(duration) || duration <= 0) {
      duration = await probeDurationWithAudio(file);
    }

    let coverDataUrl: string | undefined;
    let coverDominantColor: string | undefined;
    const picture = common.picture?.[0];
    if (picture && picture.data?.byteLength > 0) {
      const processed = await processCoverPicture(picture.data, picture.format);
      coverDataUrl = processed.dataUrl;
      coverDominantColor = processed.dominantColor;
    }

    return {
      title: common.title?.trim() || fallback.title,
      artist: common.artist?.trim() || common.artists?.join(', ').trim() || fallback.artist,
      album: common.album?.trim() || 'Single / Unknown Album',
      albumArtist: common.albumartist?.trim(),
      genre: common.genre?.[0]?.trim(),
      year: common.year,
      trackNumber: common.track?.no ?? undefined,
      duration: Math.max(0, duration),
      coverDataUrl,
      coverDominantColor,
    };
  } catch {
    const duration = await probeDurationWithAudio(file);
    return {
      title: fallback.title,
      artist: fallback.artist,
      album: 'Single / Unknown Album',
      duration,
    };
  }
}

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'm4a',
  'aac',
  'wav',
  'ogg',
  'opus',
  'flac',
  'webm',
  'mp4',
  'm4b',
]);

export function isSupportedAudioFile(file: File): boolean {
  if (file.type && file.type.startsWith('audio/')) return true;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return AUDIO_EXTENSIONS.has(ext);
}
