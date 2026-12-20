import { ArrowRight, Download, Sparkles } from 'lucide-react';
import { BottomSheet } from '@/components/common/BottomSheet';
import {
  dismissUpdate,
  getCurrentAppVersion,
  type RemoteVersionInfo,
} from '@/services/updateService';
import styles from './UpdateModal.module.scss';

interface UpdateModalProps {
  update: RemoteVersionInfo | null;
  onClose: () => void;
}

export function UpdateModal({ update, onClose }: UpdateModalProps) {
  if (!update) return null;

  const { version: currentVersion, buildNumber: currentBuild } = getCurrentAppVersion();
  const sameSemver = currentVersion === update.version;

  const handleDownload = () => {
    window.open(update.downloadUrl, '_system', 'noopener,noreferrer');
    onClose();
  };

  const handleLater = () => {
    void dismissUpdate(update);
    onClose();
  };

  return (
    <BottomSheet open={Boolean(update)} onClose={handleLater} title="Update Available">
      <div className={styles.wrap}>
        <div className={styles.badge}>
          <Sparkles size={28} />
        </div>

        <h3 className={styles.heading}>A newer version of SoundVault is ready</h3>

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

        {update.notes && (
          <div className={styles.notesBox}>
            <span className={styles.notesLabel}>What&apos;s new</span>
            <p>{update.notes}</p>
          </div>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.downloadBtn} onClick={handleDownload}>
            <Download size={18} />
            <span>Download Update</span>
          </button>
          <button type="button" className={styles.laterBtn} onClick={handleLater}>
            Later
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
