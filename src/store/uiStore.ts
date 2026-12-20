import { create } from 'zustand';
import type { AppTab, LibrarySegment } from '@/types/music';
import { generateId } from '@/utils/format';

export interface ToastMessage {
  id: string;
  text: string;
  kind: 'info' | 'success' | 'warning' | 'error';
}

interface UIStore {
  activeTab: AppTab;
  librarySegment: LibrarySegment;
  selectedPlaylistId: string | null;
  searchQuery: string;
  isPlayerOpen: boolean;
  isQueueOpen: boolean;
  isTimerOpen: boolean;
  isOnlineNoticeOpen: boolean;
  trackMenuId: string | null;
  addToPlaylistTrackIds: string[] | null;
  trackInfoId: string | null;
  playlistModal: { open: boolean; editingId?: string; initialTrackIds?: string[] } | null;
  toasts: ToastMessage[];

  setActiveTab: (tab: AppTab) => void;
  setLibrarySegment: (segment: LibrarySegment) => void;
  openPlaylistDetail: (playlistId: string) => void;
  setSearchQuery: (query: string) => void;
  setPlayerOpen: (open: boolean) => void;
  setQueueOpen: (open: boolean) => void;
  setTimerOpen: (open: boolean) => void;
  setOnlineNoticeOpen: (open: boolean) => void;
  openTrackMenu: (trackId: string | null) => void;
  openAddToPlaylist: (trackIds: string[] | null) => void;
  openTrackInfo: (trackId: string | null) => void;
  openPlaylistModal: (opts: { editingId?: string; initialTrackIds?: string[] } | null) => void;
  showToast: (text: string, kind?: ToastMessage['kind']) => void;
  dismissToast: (id: string) => void;
}

export const useUIStore = create<UIStore>((set, get) => ({
  activeTab: 'home',
  librarySegment: 'songs',
  selectedPlaylistId: null,
  searchQuery: '',
  isPlayerOpen: false,
  isQueueOpen: false,
  isTimerOpen: false,
  isOnlineNoticeOpen: false,
  trackMenuId: null,
  addToPlaylistTrackIds: null,
  trackInfoId: null,
  playlistModal: null,
  toasts: [],

  setActiveTab: (activeTab) => set({ activeTab }),
  setLibrarySegment: (librarySegment) => set({ librarySegment }),
  openPlaylistDetail: (playlistId) =>
    set({ selectedPlaylistId: playlistId, activeTab: 'playlist' }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setPlayerOpen: (isPlayerOpen) => set({ isPlayerOpen }),
  setQueueOpen: (isQueueOpen) => set({ isQueueOpen }),
  setTimerOpen: (isTimerOpen) => set({ isTimerOpen }),
  setOnlineNoticeOpen: (isOnlineNoticeOpen) => set({ isOnlineNoticeOpen }),
  openTrackMenu: (trackMenuId) => set({ trackMenuId }),
  openAddToPlaylist: (addToPlaylistTrackIds) => set({ addToPlaylistTrackIds }),
  openTrackInfo: (trackInfoId) => set({ trackInfoId }),
  openPlaylistModal: (opts) => set({ playlistModal: opts ? { open: true, ...opts } : null }),

  showToast: (text, kind = 'info') => {
    const id = generateId('toast');
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, kind }] }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, 3000);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
