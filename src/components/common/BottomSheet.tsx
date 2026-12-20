import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import styles from './BottomSheet.module.scss';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  headerRight?: ReactNode;
  tall?: boolean;
  children: ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  headerRight,
  tall = false,
  children,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        className={styles.backdrop}
        onClick={onClose}
        aria-label="Close panel"
      />
      <div className={`${styles.sheet} ${tall ? styles.tall : ''}`}>
        <div className={styles.handleWrap} onClick={onClose}>
          <span className={styles.handle} />
        </div>
        {(title || headerRight) && (
          <div className={styles.header}>
            <h2 className={styles.title}>{title}</h2>
            <div className={styles.headerActions}>
              {headerRight}
              <button
                type="button"
                className={styles.closeBtn}
                onClick={onClose}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        )}
        <div className={styles.body}>{children}</div>
      </div>
    </div>
  );
}
