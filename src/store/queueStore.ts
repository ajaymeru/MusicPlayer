import { create } from 'zustand';
import { getKV, setKV } from '@/db/database';
import type { QueueContextMeta, QueueStateSnapshot, RepeatMode } from '@/types/music';
import { shuffleArray } from '@/utils/format';

const STORAGE_KEY = 'queue_state';

const DEFAULT_CONTEXT: QueueContextMeta = {
  type: 'all',
  name: 'All Songs',
};

const DEFAULT_STATE: QueueStateSnapshot = {
  manualQueue: [],
  contextQueue: [],
  originalContextOrder: [],
  history: [],
  currentTrackId: null,
  contextMeta: DEFAULT_CONTEXT,
  shuffleEnabled: false,
  repeatMode: 'off',
};

interface QueueStore extends QueueStateSnapshot {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setContextAndPlay: (trackId: string, contextTrackIds: string[], meta: QueueContextMeta) => void;
  playNext: (trackIds: string[]) => void;
  addToQueue: (trackIds: string[]) => void;
  removeManualAt: (index: number) => void;
  removeContextAt: (index: number) => void;
  reorderManualQueue: (nextOrder: string[]) => void;
  reorderContextQueue: (nextOrder: string[]) => void;
  clearManualQueue: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  advanceNext: (forceSkip?: boolean) => string | null;
  advancePrevious: () => string | null;
  jumpToManualAt: (index: number) => string | null;
  jumpToContextAt: (index: number) => string | null;
  pruneDeletedTrack: (trackId: string) => void;
  reset: () => void;
}

export const useQueueStore = create<QueueStore>((set, get) => {
  const persist = () => {
    const s = get();
    const snapshot: QueueStateSnapshot = {
      manualQueue: s.manualQueue,
      contextQueue: s.contextQueue,
      originalContextOrder: s.originalContextOrder,
      history: s.history.slice(-100),
      currentTrackId: s.currentTrackId,
      contextMeta: s.contextMeta,
      shuffleEnabled: s.shuffleEnabled,
      repeatMode: s.repeatMode,
    };
    void setKV(STORAGE_KEY, snapshot);
  };

  return {
    ...DEFAULT_STATE,
    hydrated: false,

    hydrate: async () => {
      const saved = await getKV<Partial<QueueStateSnapshot>>(STORAGE_KEY, {});
      set({ ...DEFAULT_STATE, ...saved, hydrated: true });
    },

    setContextAndPlay: (trackId, contextTrackIds, meta) => {
      const { currentTrackId, history, shuffleEnabled } = get();
      const idx = contextTrackIds.indexOf(trackId);
      const after = idx >= 0 ? contextTrackIds.slice(idx + 1) : contextTrackIds.filter((id) => id !== trackId);
      const before = idx > 0 ? contextTrackIds.slice(0, idx) : [];
      const original = [trackId, ...after, ...before];

      const nextContext = shuffleEnabled
        ? shuffleArray(contextTrackIds.filter((id) => id !== trackId))
        : after;

      const nextHistory =
        currentTrackId && currentTrackId !== trackId
          ? [...history.slice(-99), currentTrackId]
          : history;

      set({
        currentTrackId: trackId,
        contextQueue: nextContext,
        originalContextOrder: original,
        contextMeta: meta,
        history: nextHistory,
      });
      persist();
    },

    playNext: (trackIds) => {
      if (trackIds.length === 0) return;
      set((s) => ({
        manualQueue: [...trackIds, ...s.manualQueue],
      }));
      persist();
    },

    addToQueue: (trackIds) => {
      if (trackIds.length === 0) return;
      set((s) => ({
        manualQueue: [...s.manualQueue, ...trackIds],
      }));
      persist();
    },

    removeManualAt: (index) => {
      set((s) => ({
        manualQueue: s.manualQueue.filter((_, i) => i !== index),
      }));
      persist();
    },

    removeContextAt: (index) => {
      set((s) => ({
        contextQueue: s.contextQueue.filter((_, i) => i !== index),
      }));
      persist();
    },

    reorderManualQueue: (nextOrder) => {
      set({ manualQueue: nextOrder });
      persist();
    },

    reorderContextQueue: (nextOrder) => {
      set({ contextQueue: nextOrder });
      persist();
    },

    clearManualQueue: () => {
      set({ manualQueue: [] });
      persist();
    },

    toggleShuffle: () => {
      const { shuffleEnabled, currentTrackId, contextQueue, originalContextOrder } = get();
      const nextShuffle = !shuffleEnabled;
      let nextContext = contextQueue;

      if (nextShuffle) {
        nextContext = shuffleArray(contextQueue);
      } else if (originalContextOrder.length > 0 && currentTrackId) {
        const idx = originalContextOrder.indexOf(currentTrackId);
        nextContext = idx >= 0
          ? originalContextOrder.slice(idx + 1)
          : originalContextOrder.filter((id) => id !== currentTrackId);
      }

      set({ shuffleEnabled: nextShuffle, contextQueue: nextContext });
      persist();
    },

    cycleRepeat: () => {
      const order: RepeatMode[] = ['off', 'all', 'one'];
      const curr = get().repeatMode;
      const next = order[(order.indexOf(curr) + 1) % order.length];
      set({ repeatMode: next });
      persist();
    },

    advanceNext: (forceSkip = false) => {
      const { repeatMode, currentTrackId, manualQueue, contextQueue, history, originalContextOrder, shuffleEnabled } = get();

      if (!forceSkip && repeatMode === 'one' && currentTrackId) {
        return currentTrackId;
      }

      if (manualQueue.length > 0) {
        const [nextId, ...rest] = manualQueue;
        set({
          currentTrackId: nextId,
          manualQueue: rest,
          history: currentTrackId ? [...history.slice(-99), currentTrackId] : history,
        });
        persist();
        return nextId;
      }

      if (contextQueue.length > 0) {
        const [nextId, ...rest] = contextQueue;
        set({
          currentTrackId: nextId,
          contextQueue: rest,
          history: currentTrackId ? [...history.slice(-99), currentTrackId] : history,
        });
        persist();
        return nextId;
      }

      if (repeatMode === 'all' && originalContextOrder.length > 0) {
        const pool = shuffleEnabled ? shuffleArray(originalContextOrder) : originalContextOrder;
        const [nextId, ...rest] = pool;
        set({
          currentTrackId: nextId,
          contextQueue: rest,
          history: currentTrackId ? [...history.slice(-99), currentTrackId] : history,
        });
        persist();
        return nextId;
      }

      return null;
    },

    advancePrevious: () => {
      const { history, currentTrackId, contextQueue } = get();
      if (history.length === 0) return null;
      const prevId = history[history.length - 1];
      set({
        currentTrackId: prevId,
        history: history.slice(0, -1),
        contextQueue: currentTrackId ? [currentTrackId, ...contextQueue] : contextQueue,
      });
      persist();
      return prevId;
    },

    jumpToManualAt: (index) => {
      const { manualQueue, currentTrackId, history } = get();
      if (index < 0 || index >= manualQueue.length) return null;
      const nextId = manualQueue[index];
      set({
        currentTrackId: nextId,
        manualQueue: manualQueue.slice(index + 1),
        history: currentTrackId ? [...history.slice(-99), currentTrackId] : history,
      });
      persist();
      return nextId;
    },

    jumpToContextAt: (index) => {
      const { contextQueue, currentTrackId, history } = get();
      if (index < 0 || index >= contextQueue.length) return null;
      const nextId = contextQueue[index];
      set({
        currentTrackId: nextId,
        manualQueue: [],
        contextQueue: contextQueue.slice(index + 1),
        history: currentTrackId ? [...history.slice(-99), currentTrackId] : history,
      });
      persist();
      return nextId;
    },

    pruneDeletedTrack: (trackId) => {
      set((s) => ({
        manualQueue: s.manualQueue.filter((id) => id !== trackId),
        contextQueue: s.contextQueue.filter((id) => id !== trackId),
        originalContextOrder: s.originalContextOrder.filter((id) => id !== trackId),
        history: s.history.filter((id) => id !== trackId),
        currentTrackId: s.currentTrackId === trackId ? null : s.currentTrackId,
      }));
      persist();
    },

    reset: () => {
      set({ ...DEFAULT_STATE });
      persist();
    },
  };
});
