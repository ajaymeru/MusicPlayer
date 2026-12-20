import { useEffect, useRef } from 'react';
import {
  FolderCheck,
  FolderOpen,
  Music,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { supportsDirectoryPicker } from '@/db/storageAdapter';
import { useImportMusic } from '@/hooks/useImportMusic';
import { isNativeAndroid } from '@/native/localAudioScanner';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useUIStore } from '@/store/uiStore';
import styles from './PermissionGate.module.scss';

export function PermissionGate() {
  const permissionState = useLibraryStore((s) => s.permissionState);
  const requestNativeAudioAccess = useLibraryStore((s) => s.requestNativeAudioAccess);
  const openNativeAppSettings = useLibraryStore((s) => s.openNativeAppSettings);
  const grantFolderPermission = useLibraryStore((s) => s.grantFolderPermission);
  const isImporting = useLibraryStore((s) => s.isImporting);
  const importProgress = useLibraryStore((s) => s.importProgress);
  const setHasCompleted = useSettingsStore((s) => s.setHasCompletedPermissionOnboarding);
  const showToast = useUIStore((s) => s.showToast);
  const { openFilePicker, openFolderPicker, renderInputs } = useImportMusic();

  const nativeAndroid = isNativeAndroid();
  const hasLiveFolderApi = supportsDirectoryPicker();
  const autoPromptedRef = useRef(false);

  // On installed Android APK, trigger the real OS permission popup automatically once on launch
  useEffect(() => {
    if (nativeAndroid && permissionState === 'not_granted' && !autoPromptedRef.current) {
      autoPromptedRef.current = true;
      void requestNativeAudioAccess();
    }
  }, [nativeAndroid, permissionState, requestNativeAudioAccess]);

  const handleAllowClick = async () => {
    if (nativeAndroid) {
      const res = await requestNativeAudioAccess();
      if (res === 'granted') {
        showToast('Audio access granted! Loading your phone music...', 'success');
      } else {
        showToast('Please allow music & audio permission in the popup or App Settings.', 'warning');
      }
      return;
    }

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

        <h1 className={styles.title}>Allow Access to Music &amp; Audio</h1>
        <p className={styles.subtitle}>
          {nativeAndroid
            ? 'Grant storage permission once so SoundVault automatically loads every song and folder on your phone — just like a built-in music player.'
            : 'To play your offline songs like a local phone music player, allow SoundVault to access your music folder.'}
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
                {nativeAndroid
                  ? 'Automatic Phone Folder Scan'
                  : hasLiveFolderApi
                  ? 'Live Folder Sync'
                  : 'Offline Library Persistence'}
              </strong>
              <small>
                {nativeAndroid
                  ? 'Finds Music, Downloads, WhatsApp Audio & all subfolders automatically with zero copying.'
                  : hasLiveFolderApi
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
                Scanning{' '}
                {importProgress.total > 0
                  ? `${importProgress.current}/${importProgress.total}`
                  : 'device folders...'}
              </strong>
              <small>{importProgress.fileName}</small>
            </div>
          </div>
        ) : (
          <div className={styles.actions}>
            <button type="button" className={styles.primaryBtn} onClick={() => void handleAllowClick()}>
              <FolderOpen size={20} />
              <span>
                {nativeAndroid ? 'Allow Music & Audio Access' : 'Allow Music Folder Access'}
              </span>
            </button>

            {nativeAndroid && permissionState === 'denied' && (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => void openNativeAppSettings()}
              >
                <Settings size={18} />
                <span>Open App Permissions Settings</span>
              </button>
            )}

            {!nativeAndroid && (
              <>
                <button type="button" className={styles.secondaryBtn} onClick={openFilePicker}>
                  <Music size={18} />
                  <span>Choose Songs Manually</span>
                </button>

                <button type="button" className={styles.skipBtn} onClick={handleSkip}>
                  Skip for now
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
