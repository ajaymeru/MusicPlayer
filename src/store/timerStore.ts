import { create } from 'zustand';
import { audioEngine } from '@/services/audioEngine';
import type { SleepTimerSnapshot } from '@/types/music';
import { getClockTargetTimestamp } from '@/utils/format';

interface TimerStore extends SleepTimerSnapshot {
  remainingSeconds: number;
  startDuration: (minutes: number, fadeOutSeconds: number) => void;
  startClockTime: (timeHHMM: string, fadeOutSeconds: number) => void;
  startEndOfTrack: (fadeOutSeconds: number) => void;
  extendMinutes: (minutes: number) => void;
  cancel: () => void;
  /** Called periodically + on audio timeupdate + on visibilitychange. Returns true if playback should stop now. */
  evaluate: () => boolean;
  consumeEndOfTrack: () => boolean;
}

export const useTimerStore = create<TimerStore>((set, get) => ({
  active: false,
  mode: 'duration',
  targetTimestamp: null,
  fadeOutSeconds: 15,
  clockLabel: undefined,
  durationMinutes: undefined,
  remainingSeconds: 0,

  startDuration: (minutes, fadeOutSeconds) => {
    const ms = Math.max(1, minutes) * 60 * 1000;
    const targetTimestamp = Date.now() + ms;
    audioEngine.restoreVolume();
    set({
      active: true,
      mode: 'duration',
      targetTimestamp,
      fadeOutSeconds,
      durationMinutes: minutes,
      clockLabel: undefined,
      remainingSeconds: Math.ceil(ms / 1000),
    });
  },

  startClockTime: (timeHHMM, fadeOutSeconds) => {
    const { timestamp, label } = getClockTargetTimestamp(timeHHMM);
    audioEngine.restoreVolume();
    set({
      active: true,
      mode: 'clock',
      targetTimestamp: timestamp,
      fadeOutSeconds,
      clockLabel: label,
      durationMinutes: undefined,
      remainingSeconds: Math.max(0, Math.ceil((timestamp - Date.now()) / 1000)),
    });
  },

  startEndOfTrack: (fadeOutSeconds) => {
    audioEngine.restoreVolume();
    set({
      active: true,
      mode: 'end_of_track',
      targetTimestamp: null,
      fadeOutSeconds,
      clockLabel: undefined,
      durationMinutes: undefined,
      remainingSeconds: 0,
    });
  },

  extendMinutes: (minutes) => {
    const s = get();
    if (!s.active) return;
    if (s.mode === 'end_of_track') {
      s.startDuration(minutes, s.fadeOutSeconds);
      return;
    }
    const base = Math.max(Date.now(), s.targetTimestamp ?? Date.now());
    const nextTarget = base + minutes * 60 * 1000;
    audioEngine.restoreVolume();
    set({
      targetTimestamp: nextTarget,
      remainingSeconds: Math.max(0, Math.ceil((nextTarget - Date.now()) / 1000)),
      clockLabel:
        s.mode === 'clock'
          ? new Date(nextTarget).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : undefined,
    });
  },

  cancel: () => {
    audioEngine.restoreVolume();
    set({
      active: false,
      targetTimestamp: null,
      clockLabel: undefined,
      durationMinutes: undefined,
      remainingSeconds: 0,
    });
  },

  evaluate: () => {
    const s = get();
    if (!s.active || s.mode === 'end_of_track' || !s.targetTimestamp) {
      return false;
    }

    const diffMs = s.targetTimestamp - Date.now();
    if (diffMs <= 0) {
      audioEngine.pause();
      audioEngine.restoreVolume();
      set({
        active: false,
        targetTimestamp: null,
        clockLabel: undefined,
        durationMinutes: undefined,
        remainingSeconds: 0,
      });
      return true;
    }

    const remaining = Math.ceil(diffMs / 1000);
    if (remaining !== s.remainingSeconds) {
      set({ remainingSeconds: remaining });
    }

    // Gentle fade-out during the final N seconds (auto-no-op on iOS read-only volume)
    if (s.fadeOutSeconds > 0 && diffMs <= s.fadeOutSeconds * 1000) {
      const factor = diffMs / (s.fadeOutSeconds * 1000);
      audioEngine.applyFadeFactor(factor);
    }

    return false;
  },

  consumeEndOfTrack: () => {
    const s = get();
    if (s.active && s.mode === 'end_of_track') {
      audioEngine.pause();
      audioEngine.restoreVolume();
      set({
        active: false,
        targetTimestamp: null,
        clockLabel: undefined,
        durationMinutes: undefined,
        remainingSeconds: 0,
      });
      return true;
    }
    return false;
  },
}));
