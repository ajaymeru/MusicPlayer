import { create } from 'zustand';
import type { AppTab, LibrarySegment } from '@/types/music';
import { generateId } from '@/utils/format';

export interface ToastMessage {
  id: string;
  text: string;
  kind: 'info' | 'success' | 'warning' | 'error';
}

export interface LibraryGroupSelection {
  type: 'album' | 'artist' | 'folder';
  name: string;
}

interface UIStore {
  activeTab: AppTab;
  tabHistory: AppTab[];
  librarySegment: LibrarySegment;
  selectedLibraryGroup: LibraryGroupSelection | null;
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
  setSelectedLibraryGroup: (group: LibraryGroupSelection | null) => void;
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
  /** Returns true if navigation/modal state consumed the back action, false if already at root Home. */
  handleBack: () => boolean;
  hasActiveOverlayOrSubpage: () => boolean;
  showToast: (text: string, kind?: ToastMessage['kind']) => void;
  dismissToast: (id: string) => void;
}

export const useUIStore = create<UIStore>((set, get) => ({
  activeTab: 'home',
  tabHistory: [],
  librarySegment: 'songs',
  selectedLibraryGroup: null,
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

  setActiveTab: (nextTab) => {
    const { activeTab, tabHistory } = get();
    if (nextTab === activeTab) {
      // Re-tapping Library tab resets any open album/artist/folder sub-page
      if (nextTab === 'library' && get().selectedLibraryGroup) {
        set({ selectedLibraryGroup: null });
      }
      return;
    }

    // Track meaningful history (avoid duplicate consecutive entries)
    const nextHistory =
      nextTab === 'home'
        ? []
        : [...tabHistory.filter((t) => t !== nextTab), activeTab].slice(-8);

    set({
      activeTab: nextTab,
      tabHistory: nextHistory,
      // Clear nested Library group when switching away from Library
      ...(nextTab !== 'library' ? { selectedLibraryGroup: null } : {}),
    });
  },

  setLibrarySegment: (librarySegment) =>
    set({ librarySegment, selectedLibraryGroup: null }),

  setSelectedLibraryGroup: (selectedLibraryGroup) => set({ selectedLibraryGroup }),

  openPlaylistDetail: (playlistId) => {
    const { activeTab, tabHistory } = get();
    const nextHistory =
      activeTab !== 'playlist'
        ? [...tabHistory.filter((t) => t !== 'playlist'), activeTab].slice(-8)
        : tabHistory;
    set({
      selectedPlaylistId: playlistId,
      activeTab: 'playlist',
      tabHistory: nextHistory,
      selectedLibraryGroup: null,
    });
  },

  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setPlayerOpen: (isPlayerOpen) => set({ isPlayerOpen }),
  setQueueOpen: (isQueueOpen) => set({ isQueueOpen }),
  setTimerOpen: (isTimerOpen) => set({ isTimerOpen }),
  setOnlineNoticeOpen: (isOnlineNoticeOpen) => set({ isOnlineNoticeOpen }),
  openTrackMenu: (trackMenuId) => set({ trackMenuId }),
  openAddToPlaylist: (addToPlaylistTrackIds) => set({ addToPlaylistTrackIds }),
  openTrackInfo: (trackInfoId) => set({ trackInfoId }),
  openPlaylistModal: (opts) => set({ playlistModal: opts ? { open: true, ...opts } : null }),

  hasActiveOverlayOrSubpage: () => {
    const s = get();
    return Boolean(
      s.trackInfoId ||
        s.playlistModal?.open ||
        s.addToPlaylistTrackIds ||
        s.trackMenuId ||
        s.isOnlineNoticeOpen ||
        s.isTimerOpen ||
        s.isQueueOpen ||
        s.isPlayerOpen ||
        s.selectedLibraryGroup ||
        s.activeTab !== 'home'
    );
  },

  handleBack: () => {
    const s = get();

    // 1. Close top-most modal / sheet first
    if (s.trackInfoId) {
      set({ trackInfoId: null });
      return true;
    }
    if (s.playlistModal?.open) {
      set({ playlistModal: null });
      return true;
    }
    if (s.addToPlaylistTrackIds) {
      set({ addToPlaylistTrackIds: null });
      return true;
    }
    if (s.trackMenuId) {
      set({ trackMenuId: null });
      return true;
    }
    if (s.isOnlineNoticeOpen) {
      set({ isOnlineNoticeOpen: false });
      return true;
    }
    if (s.isTimerOpen) {
      set({ isTimerOpen: false });
      return true;
    }
    if (s.isQueueOpen) {
      set({ isQueueOpen: false });
      return true;
    }
    if (s.isPlayerOpen) {
      set({ isPlayerOpen: false });
      return true;
    }

    // 2. Step back out of nested Album / Artist / Folder detail view
    if (s.activeTab === 'library' && s.selectedLibraryGroup) {
      set({ selectedLibraryGroup: null });
      return true;
    }

    // 3. Step back from Playlist Detail -> Library (Playlists tab) or previous tab
    if (s.activeTab === 'playlist') {
      const prev = s.tabHistory[s.tabHistory.length - 1];
      const nextHistory = s.tabHistory.slice(0, -1);
      if (prev === 'library') {
        set({
          activeTab: 'library',
          librarySegment: 'playlists',
          selectedPlaylistId: null,
          tabHistory: nextHistory,
        });
      } else if (prev) {
        set({
          activeTab: prev,
          selectedPlaylistId: null,
          tabHistory: nextHistory,
        });
      } else {
        set({
          activeTab: 'library',
          librarySegment: 'playlists',
          selectedPlaylistId: null,
          tabHistory: [],
        });
      }
      return true;
    }

    // 4. Step back through visited tabs (e.g. Settings -> Search -> Home)
    if (s.tabHistory.length > 0) {
      const prev = s.tabHistory[s.tabHistory.length - 1];
      set({
        activeTab: prev,
        tabHistory: s.tabHistory.slice(0, -1),
        selectedLibraryGroup: null,
      });
      return true;
    }

    // 5. Fallback: if on any non-home tab, go to Home
    if (s.activeTab !== 'home') {
      set({ activeTab: 'home', selectedLibraryGroup: null, tabHistory: [] });
      return true;
    }

    // Already at root Home
    return false;
  },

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
