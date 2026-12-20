import { useEffect, useRef, useState } from 'react';
import { ToastContainer } from '@/components/common/ToastContainer';
import { AppShell } from '@/components/layout/AppShell';
import { PlaylistEditorModal } from '@/components/modals/PlaylistEditorModal';
import { TrackInfoModal } from '@/components/modals/TrackInfoModal';
import { UpdateModal } from '@/components/modals/UpdateModal';
import { PermissionGate } from '@/components/onboarding/PermissionGate';
import { MiniPlayer } from '@/components/player/MiniPlayer';
import { NowPlaying } from '@/components/player/NowPlaying';
import { QueueSheet } from '@/components/player/QueueSheet';
import { SleepTimerSheet } from '@/components/player/SleepTimerSheet';
import { AddToPlaylistSheet } from '@/components/tracks/AddToPlaylistSheet';
import { TrackMenuSheet } from '@/components/tracks/TrackMenuSheet';
import {
  checkForAppUpdate,
  type RemoteVersionInfo,
} from '@/services/updateService';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useQueueStore } from '@/store/queueStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useUIStore } from '@/store/uiStore';
import { isNativeAndroid, LocalAudioScanner } from '@/native/localAudioScanner';
import { HomeView } from '@/views/HomeView/HomeView';
import { LibraryView } from '@/views/LibraryView/LibraryView';
import { PlaylistDetailView } from '@/views/PlaylistDetailView/PlaylistDetailView';
import { SearchView } from '@/views/SearchView/SearchView';
import { SettingsView } from '@/views/SettingsView/SettingsView';

export function App() {
  const activeTab = useUIStore((s) => s.activeTab);
  const permissionState = useLibraryStore((s) => s.permissionState);
  const isImporting = useLibraryStore((s) => s.isImporting);
  const trackCount = useLibraryStore((s) => s.tracks.length);
  const [ready, setReady] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<RemoteVersionInfo | null>(null);
  const lastRootBackAtRef = useRef(0);
  const availableUpdateRef = useRef<RemoteVersionInfo | null>(null);
  availableUpdateRef.current = availableUpdate;

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      await useSettingsStore.getState().hydrate();
      await Promise.all([
        useLibraryStore.getState().hydrate(),
        useQueueStore.getState().hydrate(),
      ]);
      await usePlayerStore.getState().init();
      if (active) setReady(true);
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Universal Back Button & Gesture Navigation (Android hardware/swipe back + Web browser back)
  useEffect(() => {
    const performBack = () => {
      // If Update modal is open, close it first
      if (availableUpdateRef.current) {
        setAvailableUpdate(null);
        return true;
      }
      return useUIStore.getState().handleBack();
    };

    if (isNativeAndroid()) {
      let disposed = false;
      let removeListener: (() => void) | undefined;

      void LocalAudioScanner.addListener('backButtonPressed', () => {
        if (disposed) return;
        const handled = performBack();
        if (handled) return;

        // Already on root Home: if music is playing, minimize so playback keeps going in notification
        if (usePlayerStore.getState().isPlaying) {
          void LocalAudioScanner.minimizeApp();
          return;
        }

        // Otherwise double-press back within 2s to minimize/exit cleanly
        const now = Date.now();
        if (now - lastRootBackAtRef.current < 2000) {
          void LocalAudioScanner.minimizeApp();
        } else {
          lastRootBackAtRef.current = now;
          useUIStore.getState().showToast('Press back again to exit', 'info');
        }
      }).then((handle) => {
        removeListener = () => void handle.remove();
      });

      return () => {
        disposed = true;
        removeListener?.();
      };
    }

    // Web / Mobile Browser: keep a single sentinel history state so Back steps through app views
    if (typeof window !== 'undefined') {
      const pushGuard = () => {
        if (!window.history.state?.svGuard) {
          window.history.pushState({ svGuard: true }, '');
        }
      };

      const onPopState = () => {
        const handled = performBack();
        if (handled && useUIStore.getState().hasActiveOverlayOrSubpage()) {
          window.history.pushState({ svGuard: true }, '');
        }
      };

      const unsub = useUIStore.subscribe((state) => {
        if (state.hasActiveOverlayOrSubpage() || availableUpdateRef.current) {
          pushGuard();
        }
      });

      window.addEventListener('popstate', onPopState);
      return () => {
        unsub();
        window.removeEventListener('popstate', onPopState);
      };
    }
  }, []);

  // Check for a newer APK release EVERY time the app opens (silent when offline)
  useEffect(() => {
    if (!ready || !isNativeAndroid()) return;
    const timer = window.setTimeout(async () => {
      const res = await checkForAppUpdate();
      if (res.hasUpdate && res.remote) {
        setAvailableUpdate(res.remote);
      }
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [ready]);

  if (!ready) {
    return null;
  }

  // Keep PermissionGate visible while denied/ungranted OR during the very first native scan after tapping Allow
  if (
    permissionState === 'not_granted' ||
    permissionState === 'denied' ||
    (isNativeAndroid() && isImporting && trackCount === 0)
  ) {
    return (
      <>
        <PermissionGate />
        <ToastContainer />
      </>
    );
  }

  return (
    <>
      <AppShell miniPlayer={<MiniPlayer />}>
        {activeTab === 'home' && <HomeView />}
        {activeTab === 'search' && <SearchView />}
        {activeTab === 'library' && <LibraryView />}
        {activeTab === 'playlist' && <PlaylistDetailView />}
        {activeTab === 'settings' && <SettingsView />}
      </AppShell>

      <NowPlaying />
      <QueueSheet />
      <SleepTimerSheet />
      <TrackMenuSheet />
      <AddToPlaylistSheet />
      <PlaylistEditorModal />
      <TrackInfoModal />
      <UpdateModal update={availableUpdate} onClose={() => setAvailableUpdate(null)} />
      <ToastContainer />
    </>
  );
}

export default App;
