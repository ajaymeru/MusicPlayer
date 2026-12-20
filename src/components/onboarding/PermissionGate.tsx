import { useEffect, useRef } from 'react';
import { FolderOpen, Music2, RefreshCw, Settings } from 'lucide-react';
import { supportsDirectoryPicker } from '@/db/storageAdapter';
import { useImportMusic } from '@/hooks/useImportMusic';
import { isNativeAndroid } from '@/native/localAudioScanner';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useUIStore } from '@/store/uiStore';
import styles from './PermissionGate.module.scss';

/**
 * Native-style minimal permission gate:
 * - On Android APK (Capacitor): immediately pops the OS dialog
 *   "Allow SoundVault to access music and other audio files on this device? [Allow] [Don't allow]"
 *   with zero "Import" clutter.
 * - On Web browser: provides a clean folder selection fallback.
 */
export function PermissionGate() {
  const permissionState = useLibraryStore((s) => s.permissionState);
  const requestNativeAudioAccess = useLibraryStore((s) => s.requestNativeAudioAccess);
  const openNativeAppSettings = useLibraryStore((s) => s.openNativeAppSettings);
  const grantFolderPermission = useLibraryStore((s) => s.grantFolderPermission);
  const isImporting = useLibraryStore((s) => s.isImporting);
  const importProgress = useLibraryStore((s) => s.importProgress);
  const setHasCompleted = useSettingsStore((s) => s.setHasCompletedPermissionOnboarding);
  const showToast = useUIStore((s) => s.showToast);
  const { openFolderPicker, renderInputs } = useImportMusic();

  const nativeAndroid = isNativeAndroid();
  const hasLiveFolderApi = supportsDirectoryPicker();
  const autoPromptedRef = useRef(false);

  // Immediately fire Android's native system permission dialog on first launch
  useEffect(() => {
    if (nativeAndroid && permissionState === 'not_granted' && !autoPromptedRef.current) {
      autoPromptedRef.current = true;
      void requestNativeAudioAccess();
    }
  }, [nativeAndroid, permissionState, requestNativeAudioAccess]);

  const handleAllow = async () => {
    if (nativeAndroid) {
      const res = await requestNativeAudioAccess();
      if (res !== 'granted') {
        showToast('Permission required to show songs on your phone', 'warning');
      }
      return;
    }

    if (!hasLiveFolderApi) {
      openFolderPicker();
      return;
    }

    const res = await grantFolderPermission();
    if (res.status === 'unsupported') {
      openFolderPicker();
    }
  };

  const title = isImporting
    ? 'Loading your music...'
    : permissionState === 'denied'
    ? 'Music access is off'
    : 'Allow access to your music';

  return (
    <div className={styles.screen} role="main" aria-label="Music permission">
      {renderInputs()}
      <div className={styles.glow} aria-hidden="true" />

      <div className={styles.card}>
        <div className={styles.iconBadge}>
          <Music2 size={40} />
        </div>

        <h1 className={styles.title}>{title}</h1>

        <p className={styles.subtitle}>
          {isImporting
            ? 'Scanning audio files and folders on this device.'
            : nativeAndroid
            ? 'Allow SoundVault to access music and audio files on this device to show all your songs, albums, and folders automatically.'
            : 'Web browsers (Vercel URL) cannot show Android’s OS storage permission popup. Install the Android APK for automatic phone scanning, or choose a folder here to preview.'}
        </p>

        {isImporting ? (
          <div className={styles.scanningBox} role="status">
            <RefreshCw size={20} className={styles.spin} />
            <div className={styles.scanMeta}>
              <strong>
                {importProgress && importProgress.total > 0
                  ? `${importProgress.current} / ${importProgress.total}`
                  : 'Scanning folders...'}
              </strong>
              <small>{importProgress?.fileName ?? 'Please wait'}</small>
            </div>
          </div>
        ) : (
          <div className={styles.actions}>
            <button type="button" className={styles.primaryBtn} onClick={() => void handleAllow()}>
              <FolderOpen size={20} />
              <span>{nativeAndroid ? 'Allow' : 'Select Music Folder'}</span>
            </button>

            {nativeAndroid && permissionState === 'denied' && (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => void openNativeAppSettings()}
              >
                <Settings size={18} />
                <span>Open App Settings</span>
              </button>
            )}

            {!nativeAndroid && (
              <button
                type="button"
                className={styles.skipBtn}
                onClick={() => {
                  setHasCompleted(true);
                  useLibraryStore.setState({ permissionState: 'fallback_ready' });
                }}
              >
                Continue without songs
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
