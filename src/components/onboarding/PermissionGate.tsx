import {
  FolderCheck,
  FolderOpen,
  Music,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { supportsDirectoryPicker } from '@/db/storageAdapter';
import { useImportMusic } from '@/hooks/useImportMusic';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useUIStore } from '@/store/uiStore';
import styles from './PermissionGate.module.scss';

export function PermissionGate() {
  const grantFolderPermission = useLibraryStore((s) => s.grantFolderPermission);
  const isImporting = useLibraryStore((s) => s.isImporting);
  const importProgress = useLibraryStore((s) => s.importProgress);
  const setHasCompleted = useSettingsStore((s) => s.setHasCompletedPermissionOnboarding);
  const showToast = useUIStore((s) => s.showToast);
  const { openFilePicker, openFolderPicker, renderInputs } = useImportMusic();

  const hasLiveFolderApi = supportsDirectoryPicker();

  const handleAllowClick = async () => {
    if (!hasLiveFolderApi) {
      openFolderPicker();
      return;
    }

    const res = await grantFolderPermission();
    if (res.status === 'granted') {
      const added = res.result?.added ?? 0;
      showToast(
        added > 0
          ? `Connected! Found ${added} ${added === 1 ? 'song' : 'songs'}`
          : 'Music folder connected',
        'success'
      );
    } else if (res.status === 'unsupported') {
      // Seamless fallback when mobile browser rejects or lacks showDirectoryPicker
      openFolderPicker();
    } else if (res.status === 'denied') {
      showToast('Permission was not granted. Please allow access to scan music.', 'warning');
    }
  };

  const handleSkip = () => {
    setHasCompleted(true);
    useLibraryStore.setState({ permissionState: 'fallback_ready' });
  };

  return (
    <div className={styles.screen} role="main" aria-label="Music file permission request">
      {renderInputs()}
      <div className={styles.glow} aria-hidden="true" />

      <div className={styles.card}>
        <div className={styles.brandRow}>
          <img src="/icon.svg" alt="" className={styles.logo} />
          <span>SoundVault</span>
        </div>

        <div className={styles.iconBadge}>
          <FolderOpen size={40} />
        </div>

        <h1 className={styles.title}>Allow Access to Your Music</h1>
        <p className={styles.subtitle}>
          To play your offline songs like a local phone music player, allow SoundVault to access
          your music folder.
        </p>

        <ul className={styles.features}>
          <li>
            <span className={styles.featIcon}>
              <ShieldCheck size={18} />
            </span>
            <div>
              <strong>100% Private &amp; Ad-Free</strong>
              <small>Files stay on your device. Nothing is ever uploaded.</small>
            </div>
          </li>
          <li>
            <span className={styles.featIcon}>
              <FolderCheck size={18} />
            </span>
            <div>
              <strong>
                {hasLiveFolderApi ? 'Live Folder Sync' : 'Offline Library Persistence'}
              </strong>
              <small>
                {hasLiveFolderApi
                  ? 'Plays directly from your Music folder and detects new songs automatically.'
                  : 'Saves your chosen music securely offline inside app storage for instant playback.'}
              </small>
            </div>
          </li>
          <li>
            <span className={styles.featIcon}>
              <Sparkles size={18} />
            </span>
            <div>
              <strong>Full Local Player Controls</strong>
              <small>Playlists, Up Next queue, favorites, and bedtime sleep timer.</small>
            </div>
          </li>
        </ul>

        {isImporting && importProgress ? (
          <div className={styles.scanningBox} role="status">
            <RefreshCw size={20} className={styles.spin} />
            <div className={styles.scanMeta}>
              <strong>
                Scanning {importProgress.total > 0 ? `${importProgress.current}/${importProgress.total}` : 'folder...'}
              </strong>
              <small>{importProgress.fileName}</small>
            </div>
          </div>
        ) : (
          <div className={styles.actions}>
            <button type="button" className={styles.primaryBtn} onClick={() => void handleAllowClick()}>
              <FolderOpen size={20} />
              <span>Allow Music Folder Access</span>
            </button>

            <button type="button" className={styles.secondaryBtn} onClick={openFilePicker}>
              <Music size={18} />
              <span>Choose Songs Manually</span>
            </button>

            <button type="button" className={styles.skipBtn} onClick={handleSkip}>
              Skip for now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
