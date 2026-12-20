import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  HardDrive,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { getStorageInfo } from '@/db/storageAdapter';
import { exportPlaylistsAsJson, parsePlaylistBackup } from '@/services/backupService';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useUIStore } from '@/store/uiStore';
import type { AccentPreset, StorageInfo, ThemeMode } from '@/types/music';
import { formatFileSize } from '@/utils/format';
import styles from './SettingsView.module.scss';

const ACCENT_OPTIONS: Array<{ id: AccentPreset; label: string; swatch: string }> = [
  { id: 'mint', label: 'Electric Mint', swatch: '#10d98a' },
  { id: 'violet', label: 'Royal Violet', swatch: '#8b5cf6' },
  { id: 'coral', label: 'Sunset Coral', swatch: '#fb7185' },
  { id: 'cyan', label: 'Cyan Wave', swatch: '#22d3ee' },
  { id: 'amber', label: 'Amber Gold', swatch: '#fbbf24' },
];

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; icon: typeof Moon }> = [
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'system', label: 'System', icon: Monitor },
];

export function SettingsView() {
  const theme = useSettingsStore((s) => s.theme);
  const accentPreset = useSettingsStore((s) => s.accentPreset);
  const dynamicArtTint = useSettingsStore((s) => s.dynamicArtTint);
  const defaultFadeOutSeconds = useSettingsStore((s) => s.defaultFadeOutSeconds);
  const ignoreShortClipsUnderSeconds = useSettingsStore((s) => s.ignoreShortClipsUnderSeconds);
  const rememberPlaybackSpeed = useSettingsStore((s) => s.rememberPlaybackSpeed);

  const setTheme = useSettingsStore((s) => s.setTheme);
  const setAccentPreset = useSettingsStore((s) => s.setAccentPreset);
  const setDynamicArtTint = useSettingsStore((s) => s.setDynamicArtTint);
  const setDefaultFadeOutSeconds = useSettingsStore((s) => s.setDefaultFadeOutSeconds);
  const setIgnoreShortClipsUnderSeconds = useSettingsStore((s) => s.setIgnoreShortClipsUnderSeconds);
  const setRememberPlaybackSpeed = useSettingsStore((s) => s.setRememberPlaybackSpeed);

  const tracks = useLibraryStore((s) => s.tracks);
  const playlists = useLibraryStore((s) => s.playlists);
  const importPlaylistsBatch = useLibraryStore((s) => s.importPlaylistsBatch);
  const clearLibrary = useLibraryStore((s) => s.clearLibrary);
  const stopAndClear = usePlayerStore((s) => s.stopAndClear);
  const showToast = useUIStore((s) => s.showToast);

  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void getStorageInfo().then(setStorage);
  }, [tracks.length]);

  const handleImportBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = await parsePlaylistBackup(file, tracks);
      if (parsed.length === 0) {
        showToast('No playlists found in backup file', 'warning');
        return;
      }
      await importPlaylistsBatch(parsed);
      showToast(`Imported ${parsed.length} playlist(s)`, 'success');
    } catch {
      showToast('Invalid playlist backup file', 'error');
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Clear all imported songs and playlists from this device?')) return;
    stopAndClear();
    await clearLibrary();
    setStorage(await getStorageInfo());
    showToast('Local library cleared', 'info');
  };

  const usagePercent =
    storage && storage.quotaBytes > 0
      ? Math.min(100, Math.round((storage.usageBytes / storage.quotaBytes) * 100))
      : 0;

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Settings</h1>

      <section className={styles.card}>
        <h2>Appearance</h2>

        <div className={styles.settingBlock}>
          <span className={styles.label}>Theme</span>
          <div className={styles.segmented}>
            {THEME_OPTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`${styles.segBtn} ${theme === id ? styles.segActive : ''}`}
                onClick={() => setTheme(id)}
              >
                <Icon size={15} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className={styles.settingBlock}>
          <span className={styles.label}>Accent Color</span>
          <div className={styles.swatches}>
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`${styles.swatchBtn} ${accentPreset === opt.id ? styles.swatchActive : ''}`}
                onClick={() => setAccentPreset(opt.id)}
                title={opt.label}
                aria-label={opt.label}
              >
                <span className={styles.swatchDot} style={{ background: opt.swatch }}>
                  {accentPreset === opt.id && <Check size={14} />}
                </span>
              </button>
            ))}
          </div>
        </div>

        <label className={styles.toggleRow}>
          <div>
            <strong>Dynamic Album Art Glow</strong>
            <small>Tint Now Playing backdrop using current cover colors</small>
          </div>
          <input
            type="checkbox"
            checked={dynamicArtTint}
            onChange={(e) => setDynamicArtTint(e.target.checked)}
          />
        </label>
      </section>

      <section className={styles.card}>
        <h2>Playback &amp; Sleep Timer</h2>

        <div className={styles.rowControl}>
          <div>
            <strong>Default Fade-Out</strong>
            <small>Smoothly lower volume before sleep timer stops</small>
          </div>
          <select
            className={styles.select}
            value={defaultFadeOutSeconds}
            onChange={(e) => setDefaultFadeOutSeconds(Number(e.target.value))}
          >
            <option value={0}>Off</option>
            <option value={10}>10 sec</option>
            <option value={15}>15 sec</option>
            <option value={30}>30 sec</option>
          </select>
        </div>

        <div className={styles.rowControl}>
          <div>
            <strong>Hide Short Clips</strong>
            <small>Filter out ringtones or voice notes from Library</small>
          </div>
          <select
            className={styles.select}
            value={ignoreShortClipsUnderSeconds}
            onChange={(e) => setIgnoreShortClipsUnderSeconds(Number(e.target.value))}
          >
            <option value={0}>Show all</option>
            <option value={15}>Under 15s</option>
            <option value={30}>Under 30s</option>
            <option value={60}>Under 60s</option>
          </select>
        </div>

        <label className={styles.toggleRow}>
          <div>
            <strong>Remember Playback Speed</strong>
            <small>Keep selected speed after restarting the app</small>
          </div>
          <input
            type="checkbox"
            checked={rememberPlaybackSpeed}
            onChange={(e) => setRememberPlaybackSpeed(e.target.checked)}
          />
        </label>
      </section>

      <section className={styles.card}>
        <h2>Storage &amp; Backup</h2>

        <div className={styles.storageBox}>
          <div className={styles.storageHeader}>
            <span className={styles.storageTitle}>
              <HardDrive size={16} />
              <span>
                {storage ? `${formatFileSize(storage.usageBytes)} used` : 'Calculating...'}
              </span>
            </span>
            <span className={styles.storageBadge}>
              {storage?.backend === 'opfs' ? 'OPFS' : 'IndexedDB'}
              {storage?.persisted ? ' • Protected' : ''}
            </span>
          </div>
          <div className={styles.meterTrack}>
            <div className={styles.meterFill} style={{ width: `${Math.max(usagePercent, tracks.length > 0 ? 2 : 0)}%` }} />
          </div>
          <small className={styles.storageSub}>
            {tracks.length} songs • {playlists.length} playlists stored locally
            {storage && storage.quotaBytes > 0
              ? ` • ${formatFileSize(storage.quotaBytes)} available`
              : ''}
          </small>
        </div>

        <div className={styles.backupActions}>
          <button
            type="button"
            className={styles.actionBtn}
            onClick={() => exportPlaylistsAsJson(playlists, tracks)}
            disabled={playlists.length === 0}
          >
            <Download size={16} />
            <span>Export Playlists</span>
          </button>

          <button
            type="button"
            className={styles.actionBtn}
            onClick={() => {
              if (importRef.current) {
                importRef.current.value = '';
                importRef.current.click();
              }
            }}
          >
            <Upload size={16} />
            <span>Import Backup</span>
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => void handleImportBackup(e.target.files?.[0])}
          />
        </div>

        <button
          type="button"
          className={styles.dangerBtn}
          onClick={() => void handleReset()}
          disabled={tracks.length === 0 && playlists.length === 0}
        >
          <Trash2 size={16} />
          <span>Clear Local Library</span>
        </button>
      </section>

      <section className={styles.about}>
        <ShieldCheck size={18} />
        <div>
          <strong>SoundVault v1.0 — Local Offline Mode</strong>
          <small>Zero ads. Zero tracking. Mode 2 (Online) coming later.</small>
        </div>
      </section>
    </div>
  );
}
