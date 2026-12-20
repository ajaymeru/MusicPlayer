import { type ReactNode } from 'react';
import {
  FolderKey,
  FolderPlus,
  Home,
  Library,
  Plus,
  RefreshCw,
  Search,
  Settings,
  WifiOff,
  Globe,
} from 'lucide-react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { useImportMusic } from '@/hooks/useImportMusic';
import { isNativeAndroid } from '@/native/localAudioScanner';
import { useLibraryStore } from '@/store/libraryStore';
import { useUIStore } from '@/store/uiStore';
import type { AppTab } from '@/types/music';
import styles from './AppShell.module.scss';

interface AppShellProps {
  children: ReactNode;
  miniPlayer: ReactNode;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'library', label: 'Library', icon: Library },
];

export function AppShell({ children, miniPlayer }: AppShellProps) {
  const activeTab = useUIStore((s) => s.activeTab);
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const isOnlineNoticeOpen = useUIStore((s) => s.isOnlineNoticeOpen);
  const setOnlineNoticeOpen = useUIStore((s) => s.setOnlineNoticeOpen);
  const isImporting = useLibraryStore((s) => s.isImporting);
  const importProgress = useLibraryStore((s) => s.importProgress);
  const permissionState = useLibraryStore((s) => s.permissionState);
  const linkedFolder = useLibraryStore((s) => s.linkedFolder);
  const reconnectFolderPermission = useLibraryStore((s) => s.reconnectFolderPermission);
  const scanNativeDeviceAudio = useLibraryStore((s) => s.scanNativeDeviceAudio);
  const showToast = useUIStore((s) => s.showToast);
  const { openFilePicker, openFolderPicker, renderInputs } = useImportMusic();
  const nativeAndroid = isNativeAndroid();

  const handleReconnect = async () => {
    const res = await reconnectFolderPermission();
    if (res === 'granted') {
      showToast('Music folder reconnected & syncing', 'success');
    } else {
      showToast('Permission is still needed to access your songs', 'warning');
    }
  };

  const isNavActive = (id: AppTab) =>
    activeTab === id || (id === 'library' && activeTab === 'playlist');

  return (
    <div className={styles.shell}>
      {renderInputs()}

      {/* Desktop Sidebar */}
      <aside className={styles.sidebar} aria-label="Main navigation">
        <div className={styles.brand}>
          <img src="/icon.svg" alt="" className={styles.logo} />
          <span className={styles.brandName}>SoundVault</span>
        </div>

        <nav className={styles.sideNav}>
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`${styles.sideItem} ${isNavActive(id) ? styles.sideActive : ''}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
          <button
            type="button"
            className={`${styles.sideItem} ${activeTab === 'settings' ? styles.sideActive : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={20} />
            <span>Settings</span>
          </button>
        </nav>

        <div className={styles.sideFooter}>
          {nativeAndroid ? (
            <button
              type="button"
              className={styles.sideFolderBtn}
              disabled={isImporting}
              onClick={() => void scanNativeDeviceAudio(false)}
            >
              <RefreshCw size={18} />
              <span>Rescan Device</span>
            </button>
          ) : (
            <>
              <button type="button" className={styles.sideImportBtn} onClick={openFilePicker}>
                <Plus size={18} />
                <span>Import Music</span>
              </button>
              <button type="button" className={styles.sideFolderBtn} onClick={openFolderPicker}>
                <FolderPlus size={18} />
                <span>Import Folder</span>
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className={styles.mainColumn}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <img src="/icon.svg" alt="" className={styles.mobileLogo} />
            <div className={styles.modeSwitch} role="group" aria-label="Playback mode">
              <button type="button" className={`${styles.modeBtn} ${styles.modeActive}`}>
                <WifiOff size={13} />
                <span>Local</span>
              </button>
              <button
                type="button"
                className={styles.modeBtn}
                onClick={() => setOnlineNoticeOpen(true)}
              >
                <Globe size={13} />
                <span>Online</span>
              </button>
            </div>
          </div>

          <div className={styles.headerRight}>
            {nativeAndroid ? (
              <button
                type="button"
                className={styles.headerBtn}
                disabled={isImporting}
                onClick={async () => {
                  const res = await scanNativeDeviceAudio(false);
                  if (res) {
                    const removedPart = res.removed ? `, ${res.removed} removed` : '';
                    showToast(`Synced: ${res.added} added${removedPart}`, 'success');
                  }
                }}
                aria-label="Rescan device music"
                title="Rescan device music"
              >
                <RefreshCw size={20} />
              </button>
            ) : (
              <button
                type="button"
                className={styles.headerBtn}
                onClick={openFilePicker}
                aria-label="Import music files"
                title="Import music files"
              >
                <Plus size={22} />
              </button>
            )}
            <button
              type="button"
              className={`${styles.headerBtn} ${activeTab === 'settings' ? styles.headerBtnActive : ''}`}
              onClick={() => setActiveTab('settings')}
              aria-label="Settings"
              title="Settings"
            >
              <Settings size={20} />
            </button>
          </div>
        </header>

        {permissionState === 'prompt' && (
          <div className={styles.reconnectBanner} role="alert">
            <div className={styles.reconnectMeta}>
              <FolderKey size={18} />
              <span>
                Allow access to <strong>{linkedFolder?.name ?? 'your music folder'}</strong> to
                resume playback &amp; sync.
              </span>
            </div>
            <button
              type="button"
              className={styles.reconnectBtn}
              onClick={() => void handleReconnect()}
            >
              Allow Access
            </button>
          </div>
        )}

        {isImporting && importProgress && (
          <div className={styles.importBanner} role="status">
            <span className={styles.spinner} />
            <span className={styles.importText}>
              Importing {importProgress.current}/{importProgress.total}: {importProgress.fileName}
            </span>
          </div>
        )}

        <main className={styles.content}>{children}</main>
      </div>

      {/* Persistent Mini-Player Slot */}
      {miniPlayer}

      {/* Mobile Bottom Navigation */}
      <nav className={styles.bottomNav} aria-label="Primary navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`${styles.navBtn} ${isNavActive(id) ? styles.navActive : ''}`}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={22} strokeWidth={isNavActive(id) ? 2.4 : 1.9} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* Mode 2 Placeholder Sheet */}
      <BottomSheet
        open={isOnlineNoticeOpen}
        onClose={() => setOnlineNoticeOpen(false)}
        title="Online Mode — Coming Soon"
      >
        <div className={styles.onlineSheet}>
          <div className={styles.onlineIcon}>
            <Globe size={32} />
          </div>
          <h3>Phase 2 Roadmap</h3>
          <p>
            SoundVault is currently focused on delivering an ultra-fast, ad-free{' '}
            <strong>Local Offline Player</strong>. Online streaming mode is planned for Phase 2 and
            will plug straight into this player without changing your library, playlists, or sleep
            timer.
          </p>
          <button
            type="button"
            className={styles.primaryPill}
            onClick={() => setOnlineNoticeOpen(false)}
          >
            Keep Listening Offline
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
