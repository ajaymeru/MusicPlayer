import { useEffect, useState } from 'react';
import { ArrowRight, Download, ExternalLink, Sparkles } from 'lucide-react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { isNativeAndroid, LocalAudioScanner } from '@/native/localAudioScanner';
import {
  getCurrentAppVersion,
  PUBLIC_CHANGELOG_URL,
  type RemoteVersionInfo,
} from '@/services/updateService';
import { useUIStore } from '@/store/uiStore';
import styles from './UpdateModal.module.scss';

interface UpdateModalProps {
  update: RemoteVersionInfo | null;
  onClose: () => void;
}

export function UpdateModal({ update, onClose }: UpdateModalProps) {
  const showToast = useUIStore((s) => s.showToast);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!update || !isNativeAndroid()) return;
    let disposed = false;
    let removeFn: (() => void) | undefined;

    void LocalAudioScanner.addListener('updateDownloadProgress', (evt) => {
      if (!disposed) setProgress(evt.progress);
    }).then((handle) => {
      removeFn = () => void handle.remove();
    });

    return () => {
      disposed = true;
      removeFn?.();
    };
  }, [update]);

  if (!update) return null;

  const { version: currentVersion, buildNumber: currentBuild } = getCurrentAppVersion();
  const sameSemver = currentVersion === update.version;

  const handleYesUpdate = async () => {
    if (!isNativeAndroid()) {
      window.open(update.downloadUrl, '_blank', 'noopener,noreferrer');
      onClose();
      return;
    }

    setDownloading(true);
    setProgress(0);
    try {
      const res = await LocalAudioScanner.downloadAndInstallApk({ url: update.downloadUrl });
      if (res.status === 'needs_install_permission') {
        showToast('Enable "Install unknown apps" for SoundVault, then tap Yes again', 'warning');
      } else {
        showToast('Update downloaded — follow Android prompt to install', 'success');
      }
      onClose();
    } catch {
      // Fallback to browser download if direct in-app download fails (e.g., restricted network)
      showToast('Opening update download in browser...', 'info');
      window.open(update.downloadUrl, '_system', 'noopener,noreferrer');
      onClose();
    } finally {
      setDownloading(false);
    }
  };

  const openChangelog = () => {
    const url = update.changelogUrl || PUBLIC_CHANGELOG_URL;
    window.open(url, isNativeAndroid() ? '_system' : '_blank', 'noopener,noreferrer');
  };

  return (
    <BottomSheet open={Boolean(update)} onClose={downloading ? () => undefined : onClose} title="Update Available">
      <div className={styles.wrap}>
        <div className={styles.badge}>
          <Sparkles size={28} />
        </div>

        <h3 className={styles.heading}>A new version of SoundVault is available</h3>

        <div className={styles.versionPill}>
          <span>
            v{currentVersion}
            {sameSemver && currentBuild > 0 ? ` (#${currentBuild})` : ''}
          </span>
          <ArrowRight size={14} />
          <strong>
            v{update.version}
            {sameSemver && update.buildNumber > 0 ? ` (#${update.buildNumber})` : ''}
          </strong>
        </div>

        {(update.notes || update.added?.length || update.changed?.length || update.fixed?.length) && (
          <div className={styles.notesBox}>
            <span className={styles.notesLabel}>What&apos;s new</span>
            {update.notes && <p>{update.notes}</p>}
            <button type="button" className={styles.changelogLink} onClick={openChangelog}>
              <span>View full release notes</span>
              <ExternalLink size={13} />
            </button>
          </div>
        )}

        {downloading ? (
          <div className={styles.progressBox}>
            <div className={styles.progressHeader}>
              <span>Downloading latest APK...</span>
              <strong>{progress}%</strong>
            </div>
            <div className={styles.progressTrack}>
              <div className={styles.progressFill} style={{ width: `${Math.max(progress, 3)}%` }} />
            </div>
          </div>
        ) : (
          <div className={styles.actions}>
            <button type="button" className={styles.downloadBtn} onClick={() => void handleYesUpdate()}>
              <Download size={18} />
              <span>Yes, Update Now</span>
            </button>
            <button type="button" className={styles.laterBtn} onClick={onClose}>
              No, Later
            </button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
