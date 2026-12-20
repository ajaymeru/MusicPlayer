import styles from './EqualizerBars.module.scss';

interface EqualizerBarsProps {
  active: boolean;
}

export function EqualizerBars({ active }: EqualizerBarsProps) {
  return (
    <span className={`${styles.eq} ${active ? styles.active : ''}`} aria-hidden="true">
      <span className={styles.bar} />
      <span className={styles.bar} />
      <span className={styles.bar} />
    </span>
  );
}
