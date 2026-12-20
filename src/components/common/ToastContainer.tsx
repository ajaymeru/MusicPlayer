import { CheckCircle2, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { useUIStore } from '@/store/uiStore';
import styles from './ToastContainer.module.scss';

export function ToastContainer() {
  const toasts = useUIStore((s) => s.toasts);
  const dismissToast = useUIStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className={styles.container} aria-live="polite">
      {toasts.map((toast) => {
        const Icon =
          toast.kind === 'success'
            ? CheckCircle2
            : toast.kind === 'error'
            ? AlertCircle
            : toast.kind === 'warning'
            ? AlertTriangle
            : Info;

        return (
          <button
            key={toast.id}
            type="button"
            className={`${styles.toast} ${styles[toast.kind]}`}
            onClick={() => dismissToast(toast.id)}
          >
            <Icon size={16} className={styles.icon} />
            <span>{toast.text}</span>
          </button>
        );
      })}
    </div>
  );
}
