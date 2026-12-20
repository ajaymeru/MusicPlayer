import { useEffect, useState } from 'react';
import { ToastContainer } from '@/components/common/ToastContainer';
import { AppShell } from '@/components/layout/AppShell';
import { PlaylistEditorModal } from '@/components/modals/PlaylistEditorModal';
import { TrackInfoModal } from '@/components/modals/TrackInfoModal';
import { PermissionGate } from '@/components/onboarding/PermissionGate';
import { MiniPlayer } from '@/components/player/MiniPlayer';
import { NowPlaying } from '@/components/player/NowPlaying';
import { QueueSheet } from '@/components/player/QueueSheet';
import { SleepTimerSheet } from '@/components/player/SleepTimerSheet';
import { AddToPlaylistSheet } from '@/components/tracks/AddToPlaylistSheet';
import { TrackMenuSheet } from '@/components/tracks/TrackMenuSheet';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useQueueStore } from '@/store/queueStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useUIStore } from '@/store/uiStore';
import { isNativeAndroid } from '@/native/localAudioScanner';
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
      <ToastContainer />
    </>
  );
}

export default App;
