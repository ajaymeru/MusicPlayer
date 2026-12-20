import { resolveTrackPlaybackSource, type ResolvedPlaybackSource } from '@/db/storageAdapter';
import type { Track } from '@/types/music';

export interface AudioEngineCallbacks {
  onTimeUpdate: (currentTime: number, duration: number) => void;
  onDurationChange: (duration: number) => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onEnded: () => void;
  onError: (message: string) => void;
  onNext: () => void;
  onPrev: () => void;
}

/**
 * Single persistent HTMLAudioElement engine.
 * Strongly preferred over a pure Web Audio playback graph for mobile PWAs
 * because iOS Safari and Android Chrome keep <audio> alive on lock screen
 * and expose full Media Session controls.
 */
class AudioEngine {
  private audio: HTMLAudioElement;
  private activeSource: ResolvedPlaybackSource | null = null;
  private callbacks: AudioEngineCallbacks | null = null;
  private baseVolume = 1;
  private loadSequence = 0;

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.bindEvents();
  }

  private bindEvents() {
    this.audio.addEventListener('timeupdate', () => {
      this.callbacks?.onTimeUpdate(this.audio.currentTime || 0, this.getDuration());
    });

    this.audio.addEventListener('loadedmetadata', () => {
      this.callbacks?.onDurationChange(this.getDuration());
    });

    this.audio.addEventListener('durationchange', () => {
      this.callbacks?.onDurationChange(this.getDuration());
    });

    this.audio.addEventListener('play', () => {
      this.callbacks?.onPlayStateChange(true);
      this.updateMediaPlaybackState('playing');
    });

    this.audio.addEventListener('pause', () => {
      this.callbacks?.onPlayStateChange(false);
      this.updateMediaPlaybackState('paused');
    });

    this.audio.addEventListener('ended', () => {
      this.callbacks?.onEnded();
    });

    this.audio.addEventListener('error', () => {
      const code = this.audio.error?.code;
      const msg =
        code === 4
          ? 'This audio format is not supported by your browser.'
          : 'Could not play this audio file.';
      this.callbacks?.onError(msg);
    });
  }

  public init(callbacks: AudioEngineCallbacks) {
    this.callbacks = callbacks;
    this.registerMediaSessionHandlers();
  }

  private registerMediaSessionHandlers() {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Unsupported action on current browser
      }
    };

    safeSet('play', () => {
      void this.play();
    });
    safeSet('pause', () => {
      this.pause();
    });
    safeSet('previoustrack', () => {
      this.callbacks?.onPrev();
    });
    safeSet('nexttrack', () => {
      this.callbacks?.onNext();
    });
    safeSet('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        this.seek(details.seekTime);
      }
    });
    safeSet('seekbackward', (details) => {
      this.seek(Math.max(0, this.getCurrentTime() - (details.seekOffset ?? 10)));
    });
    safeSet('seekforward', (details) => {
      this.seek(Math.min(this.getDuration(), this.getCurrentTime() + (details.seekOffset ?? 10)));
    });
  }

  private updateMediaSessionMetadata(track: Track) {
    if (!('mediaSession' in navigator)) return;
    try {
      const artwork: MediaImage[] = track.coverDataUrl
        ? [{ src: track.coverDataUrl, sizes: '280x280', type: 'image/jpeg' }]
        : [{ src: '/icon-512.png', sizes: '512x512', type: 'image/png' }];

      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork,
      });
    } catch {
      // Ignore on unsupported platforms
    }
  }

  private updateMediaPlaybackState(state: MediaSessionPlaybackState) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // Ignore
    }
  }

  public updatePositionState(position: number, duration: number, rate: number) {
    if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return;
    if (!Number.isFinite(duration) || duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: rate,
        position: Math.min(Math.max(0, position), duration),
      });
    } catch {
      // Ignore
    }
  }

  public async loadTrack(track: Track, startTime = 0, autoPlay = true): Promise<boolean> {
    const seq = ++this.loadSequence;
    try {
      const nextSource = await resolveTrackPlaybackSource(track);
      if (seq !== this.loadSequence) {
        nextSource.revoke();
        return false;
      }

      if (this.activeSource) {
        this.activeSource.revoke();
      }
      this.activeSource = nextSource;

      this.audio.src = nextSource.url;
      this.audio.volume = this.baseVolume;
      this.updateMediaSessionMetadata(track);

      if (startTime > 0) {
        const applySeek = () => {
          if (seq !== this.loadSequence) return;
          try {
            this.audio.currentTime = startTime;
          } catch {
            // Seek ignored until ready
          }
        };
        if (this.audio.readyState >= 1) {
          applySeek();
        } else {
          this.audio.addEventListener('loadedmetadata', applySeek, { once: true });
        }
      }

      if (autoPlay) {
        await this.play();
      }
      return true;
    } catch (err) {
      if (seq === this.loadSequence) {
        this.callbacks?.onError(err instanceof Error ? err.message : 'Unable to load track.');
      }
      return false;
    }
  }

  public async play(): Promise<void> {
    this.audio.volume = this.baseVolume;
    try {
      await this.audio.play();
    } catch (err) {
      // Autoplay blocked or interrupted — keep paused silently if AbortError
      if (err instanceof DOMException && err.name === 'AbortError') return;
      this.callbacks?.onPlayStateChange(false);
    }
  }

  public pause(): void {
    this.audio.pause();
  }

  public clear(): void {
    this.loadSequence++;
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    if (this.activeSource) {
      this.activeSource.revoke();
      this.activeSource = null;
    }
    this.updateMediaPlaybackState('none');
  }

  public seek(seconds: number): void {
    const dur = this.getDuration();
    const clamped = Math.max(0, dur > 0 ? Math.min(seconds, dur) : seconds);
    try {
      this.audio.currentTime = clamped;
    } catch {
      // Ignore if media not ready
    }
  }

  public setPlaybackRate(rate: number): void {
    this.audio.playbackRate = Math.max(0.5, Math.min(2.0, rate));
  }

  public setVolume(volume: number): void {
    this.baseVolume = Math.max(0, Math.min(1, volume));
    this.applyRawVolume(this.baseVolume);
  }

  public getVolume(): number {
    return this.baseVolume;
  }

  /**
   * Used by the Sleep Timer for smooth fade-out.
   * On iOS Safari audio.volume is read-only — assignment fails silently without throwing.
   */
  public applyFadeFactor(factor: number): void {
    const clamped = Math.max(0, Math.min(1, factor));
    this.applyRawVolume(this.baseVolume * clamped);
  }

  public restoreVolume(): void {
    this.applyRawVolume(this.baseVolume);
  }

  private applyRawVolume(vol: number): void {
    try {
      this.audio.volume = Math.max(0, Math.min(1, vol));
    } catch {
      // Read-only on iOS Safari
    }
  }

  public getCurrentTime(): number {
    return Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
  }

  public getDuration(): number {
    return Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
  }

  public isPlaying(): boolean {
    return !this.audio.paused && !this.audio.ended;
  }
}

export const audioEngine = new AudioEngine();
