import { create } from 'zustand';
import { getKV, setKV } from '@/db/database';
import { audioEngine } from '@/services/audioEngine';
import { isNativeAndroid } from '@/native/localAudioScanner';
import type { PlaybackSnapshot, QueueContextMeta } from '@/types/music';
import { useLibraryStore } from './libraryStore';
import { useQueueStore } from './queueStore';
import { useSettingsStore } from './settingsStore';
import { useTimerStore } from './timerStore';
import { useUIStore } from './uiStore';

const STORAGE_KEY = 'playback_state';

let lastPersistAt = 0;
let initialized = false;
let timerInterval: number | null = null;

interface PlayerStore {
  currentTrackId: string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  volume: number;
  isLoading: boolean;

  init: () => Promise<void>;
  playTrackInContext: (trackId: string, contextTrackIds: string[], meta: QueueContextMeta) => Promise<void>;
  playTrackById: (trackId: string, autoPlay?: boolean, startTime?: number) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  seek: (seconds: number) => void;
  next: (forceSkip?: boolean) => Promise<void>;
  previous: () => Promise<void>;
  setPlaybackRate: (rate: number) => void;
  setVolume: (volume: number) => void;
  stopAndClear: () => void;
}

export const usePlayerStore = create<PlayerStore>((set, get) => {
  const persistPosition = (force = false) => {
    const now = Date.now();
    if (!force && now - lastPersistAt < 3000) return;
    lastPersistAt = now;
    const s = get();
    const snap: PlaybackSnapshot = {
      trackId: s.currentTrackId,
      positionSeconds: s.currentTime,
      playbackRate: s.playbackRate,
      volume: s.volume,
      updatedAt: now,
    };
    void setKV(STORAGE_KEY, snap);
  };

  return {
    currentTrackId: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    playbackRate: 1,
    volume: 1,
    isLoading: false,

    init: async () => {
      if (initialized) return;
      initialized = true;

      audioEngine.init({
        onTimeUpdate: (currentTime, duration) => {
          set({ currentTime, ...(duration > 0 ? { duration } : {}) });
          audioEngine.updatePositionState(currentTime, duration, get().playbackRate);
          const stopped = useTimerStore.getState().evaluate();
          if (stopped) {
            useUIStore.getState().showToast('Sleep timer stopped playback', 'info');
          }
          persistPosition(false);
        },
        onDurationChange: (duration) => {
          if (duration > 0) set({ duration });
        },
        onPlayStateChange: (isPlaying) => {
          set({ isPlaying });
          if (!isPlaying) persistPosition(true);
        },
        onEnded: () => {
          if (useTimerStore.getState().consumeEndOfTrack()) {
            useUIStore.getState().showToast('Sleep timer ended after track', 'info');
            return;
          }
          void get().next(false);
        },
        onError: (msg) => {
          set({ isLoading: false, isPlaying: false });
          useUIStore.getState().showToast(msg, 'error');
        },
        onNext: () => {
          void get().next(true);
        },
        onPrev: () => {
          void get().previous();
        },
      });

      // Evaluate sleep timer every second + whenever app returns from background
      if (timerInterval === null) {
        timerInterval = window.setInterval(() => {
          const stopped = useTimerStore.getState().evaluate();
          if (stopped) {
            useUIStore.getState().showToast('Sleep timer stopped playback', 'info');
          }
        }, 1000);
      }

      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          const stopped = useTimerStore.getState().evaluate();
          if (stopped) {
            useUIStore.getState().showToast('Sleep timer stopped playback', 'info');
          }
          // Silently pick up any songs added or deleted while app was in background
          if (isNativeAndroid() && useLibraryStore.getState().permissionState === 'granted') {
            void useLibraryStore.getState().scanNativeDeviceAudio(true);
          }
        }
      });

      window.addEventListener('beforeunload', () => persistPosition(true));

      // Resume last played session paused at saved position
      const saved = await getKV<PlaybackSnapshot | null>(STORAGE_KEY, null);
      if (saved) {
        const vol = Number.isFinite(saved.volume) ? saved.volume : 1;
        const rate = useSettingsStore.getState().rememberPlaybackSpeed
          ? saved.playbackRate || 1
          : 1;
        audioEngine.setVolume(vol);
        audioEngine.setPlaybackRate(rate);
        set({ volume: vol, playbackRate: rate });

        if (saved.trackId) {
          const exists = useLibraryStore.getState().tracks.some((t) => t.id === saved.trackId);
          if (exists) {
            await get().playTrackById(saved.trackId, false, saved.positionSeconds || 0);
          }
        }
      }
    },

    playTrackInContext: async (trackId, contextTrackIds, meta) => {
      useQueueStore.getState().setContextAndPlay(trackId, contextTrackIds, meta);
      await get().playTrackById(trackId, true, 0);
    },

    playTrackById: async (trackId, autoPlay = true, startTime = 0) => {
      const track = useLibraryStore.getState().tracks.find((t) => t.id === trackId);
      if (!track) return;

      set({
        currentTrackId: track.id,
        duration: track.duration || 0,
        currentTime: startTime,
        isLoading: true,
      });

      const ok = await audioEngine.loadTrack(track, startTime, autoPlay);
      set({ isLoading: false });

      if (ok && autoPlay) {
        void useLibraryStore.getState().recordTrackPlay(track.id);
      }
      persistPosition(true);
    },

    togglePlayPause: async () => {
      const { currentTrackId, isPlaying } = get();
      if (!currentTrackId) {
        const firstTrack = useLibraryStore.getState().tracks[0];
        if (firstTrack) {
          await get().playTrackInContext(
            firstTrack.id,
            useLibraryStore.getState().tracks.map((t) => t.id),
            { type: 'all', name: 'All Songs' }
          );
        }
        return;
      }

      if (isPlaying) {
        audioEngine.pause();
      } else {
        await audioEngine.play();
      }
    },

    seek: (seconds) => {
      audioEngine.seek(seconds);
      set({ currentTime: seconds });
      persistPosition(true);
    },

    next: async (forceSkip = true) => {
      const nextId = useQueueStore.getState().advanceNext(forceSkip);
      if (nextId) {
        await get().playTrackById(nextId, true, 0);
      } else {
        audioEngine.pause();
        audioEngine.seek(0);
        set({ isPlaying: false, currentTime: 0 });
      }
    },

    previous: async () => {
      if (get().currentTime > 3) {
        get().seek(0);
        return;
      }
      const prevId = useQueueStore.getState().advancePrevious();
      if (prevId) {
        await get().playTrackById(prevId, true, 0);
      } else {
        get().seek(0);
      }
    },

    setPlaybackRate: (rate) => {
      const clamped = Math.max(0.5, Math.min(2.0, rate));
      audioEngine.setPlaybackRate(clamped);
      set({ playbackRate: clamped });
      persistPosition(true);
    },

    setVolume: (volume) => {
      const clamped = Math.max(0, Math.min(1, volume));
      audioEngine.setVolume(clamped);
      set({ volume: clamped });
      persistPosition(true);
    },

    stopAndClear: () => {
      audioEngine.clear();
      useQueueStore.getState().reset();
      useTimerStore.getState().cancel();
      set({
        currentTrackId: null,
        isPlaying: false,
        currentTime: 0,
        duration: 0,
        isLoading: false,
      });
      persistPosition(true);
    },
  };
});
