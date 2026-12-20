import { ArrowRight, Download, ExternalLink, Sparkles } from 'lucide-react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { isNativeAndroid } from '@/native/localAudioScanner';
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

  if (!update) return null;

  const { version: currentVersion, buildNumber: currentBuild } = getCurrentAppVersion();
  const sameSemver = currentVersion === update.version;

  const handleYesUpdate = () => {
    window.open(update.downloadUrl, isNativeAndroid() ? '_system' : '_blank', 'noopener,noreferrer');
    showToast('Opening latest SoundVault APK download...', 'success');
    onClose();
  };

  const openChangelog = () => {
    const url = update.changelogUrl || PUBLIC_CHANGELOG_URL;
    window.open(url, isNativeAndroid() ? '_system' : '_blank', 'noopener,noreferrer');
  };

  return (
    <BottomSheet open={Boolean(update)} onClose={onClose} title="Update Available">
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

        <div className={styles.actions}>
          <button type="button" className={styles.downloadBtn} onClick={handleYesUpdate}>
            <Download size={18} />
            <span>Yes, Update Now</span>
          </button>
          <button type="button" className={styles.laterBtn} onClick={onClose}>
            No, Later
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
