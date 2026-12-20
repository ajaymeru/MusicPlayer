import { useState } from 'react';
import { Clock, Disc, Moon, Plus, XCircle } from 'lucide-react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { useSettingsStore } from '@/store/settingsStore';
import { useTimerStore } from '@/store/timerStore';
import { useUIStore } from '@/store/uiStore';
import { formatTime } from '@/utils/format';
import styles from './SleepTimerSheet.module.scss';

const PRESETS = [5, 10, 15, 30, 45, 60];
const FADE_OPTIONS = [0, 10, 15, 30];

export function SleepTimerSheet() {
  const isOpen = useUIStore((s) => s.isTimerOpen);
  const close = () => useUIStore.getState().setTimerOpen(false);
  const showToast = useUIStore((s) => s.showToast);

  const defaultFade = useSettingsStore((s) => s.defaultFadeOutSeconds);

  const active = useTimerStore((s) => s.active);
  const mode = useTimerStore((s) => s.mode);
  const clockLabel = useTimerStore((s) => s.clockLabel);
  const remainingSeconds = useTimerStore((s) => s.remainingSeconds);
  const startDuration = useTimerStore((s) => s.startDuration);
  const startClockTime = useTimerStore((s) => s.startClockTime);
  const startEndOfTrack = useTimerStore((s) => s.startEndOfTrack);
  const extendMinutes = useTimerStore((s) => s.extendMinutes);
  const cancel = useTimerStore((s) => s.cancel);

  const [customMins, setCustomMins] = useState('25');
  const [clockTime, setClockTime] = useState('23:30');
  const [fadeOut, setFadeOut] = useState<number>(defaultFade);

  const handlePreset = (mins: number) => {
    startDuration(mins, fadeOut);
    showToast(`Sleep timer set for ${mins} min`, 'success');
    close();
  };

  const handleCustom = () => {
    const val = Math.max(1, Math.min(720, Math.round(Number(customMins) || 0)));
    if (!val) return;
    startDuration(val, fadeOut);
    showToast(`Sleep timer set for ${val} min`, 'success');
    close();
  };

  const handleClock = () => {
    if (!clockTime) return;
    startClockTime(clockTime, fadeOut);
    showToast(`Playback will stop at ${clockTime}`, 'success');
    close();
  };

  const handleEndOfTrack = () => {
    startEndOfTrack(fadeOut);
    showToast('Will stop after current song', 'success');
    close();
  };

  return (
    <BottomSheet open={isOpen} onClose={close} title="Sleep Timer">
      <div className={styles.wrap}>
        {active && (
          <div className={styles.activeCard}>
            <div className={styles.activeIcon}>
              <Moon size={22} fill="currentColor" />
            </div>
            <div className={styles.activeText}>
              <span className={styles.activeLabel}>
                {mode === 'end_of_track'
                  ? 'Stopping at end of song'
                  : mode === 'clock'
                  ? `Stopping at ${clockLabel}`
                  : 'Timer active'}
              </span>
              <strong className={styles.countdown}>
                {mode === 'end_of_track' ? 'Current Track' : formatTime(remainingSeconds)}
              </strong>
            </div>

            <div className={styles.activeActions}>
              <button
                type="button"
                className={styles.extendBtn}
                onClick={() => extendMinutes(5)}
              >
                <Plus size={14} /> 5m
              </button>
              <button
                type="button"
                className={styles.extendBtn}
                onClick={() => extendMinutes(10)}
              >
                <Plus size={14} /> 10m
              </button>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => {
                  cancel();
                  showToast('Sleep timer turned off', 'info');
                }}
              >
                <XCircle size={14} /> Off
              </button>
            </div>
          </div>
        )}

        {/* Quick Presets */}
        <section className={styles.section}>
          <h3>Stop After Duration</h3>
          <div className={styles.presetGrid}>
            {PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                className={styles.presetBtn}
                onClick={() => handlePreset(mins)}
              >
                {mins} min
              </button>
            ))}
          </div>

          <div className={styles.inlineRow}>
            <input
              type="number"
              min={1}
              max={720}
              className={styles.input}
              value={customMins}
              onChange={(e) => setCustomMins(e.target.value)}
              aria-label="Custom minutes"
            />
            <span className={styles.unit}>minutes</span>
            <button type="button" className={styles.setBtn} onClick={handleCustom}>
              Set
            </button>
          </div>
        </section>

        {/* End of Current Song */}
        <button type="button" className={styles.optionRow} onClick={handleEndOfTrack}>
          <Disc size={20} className={styles.optIcon} />
          <div className={styles.optMeta}>
            <strong>End of Current Track</strong>
            <small>Stop right after this song finishes</small>
          </div>
        </button>

        {/* Exact Clock Time */}
        <section className={styles.section}>
          <h3>
            <Clock size={14} /> Stop at Specific Time
          </h3>
          <div className={styles.inlineRow}>
            <input
              type="time"
              className={styles.input}
              value={clockTime}
              onChange={(e) => setClockTime(e.target.value)}
              aria-label="Stop at clock time"
            />
            <button type="button" className={styles.setBtn} onClick={handleClock}>
              Set Time
            </button>
          </div>
        </section>

        {/* Fade-out Selector */}
        <section className={styles.section}>
          <h3>Gentle Fade-Out</h3>
          <div className={styles.fadeChips}>
            {FADE_OPTIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                className={`${styles.fadeChip} ${fadeOut === sec ? styles.fadeActive : ''}`}
                onClick={() => setFadeOut(sec)}
              >
                {sec === 0 ? 'Off' : `${sec}s`}
              </button>
            ))}
          </div>
        </section>
      </div>
    </BottomSheet>
  );
}
