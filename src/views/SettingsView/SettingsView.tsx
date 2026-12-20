import { useRef, useState } from 'react';
import {
  Check,
  Download,
  FolderOpen,
  Monitor,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react';
import { UpdateModal } from '@/components/modals/UpdateModal';
import { isNativeAndroid } from '@/native/localAudioScanner';
import { exportPlaylistsAsJson, parsePlaylistBackup } from '@/services/backupService';
import {
  checkForAppUpdate,
  getCurrentAppVersion,
  type RemoteVersionInfo,
} from '@/services/updateService';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useUIStore } from '@/store/uiStore';
import type { AccentPreset, ThemeMode } from '@/types/music';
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
  const permissionState = useLibraryStore((s) => s.permissionState);
  const openNativeAppSettings = useLibraryStore((s) => s.openNativeAppSettings);
  const importPlaylistsBatch = useLibraryStore((s) => s.importPlaylistsBatch);
  const showToast = useUIStore((s) => s.showToast);

  const nativeAndroid = isNativeAndroid();
  const importRef = useRef<HTMLInputElement | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [foundUpdate, setFoundUpdate] = useState<RemoteVersionInfo | null>(null);
  const { version: appVersion, buildNumber: appBuild } = getCurrentAppVersion();

  const handleCheckUpdate = async () => {
    if (!navigator.onLine) {
      showToast("You're offline — connect to check for updates", 'warning');
      return;
    }
    setCheckingUpdate(true);
    try {
      const res = await checkForAppUpdate();
      if (res.hasUpdate && res.remote) {
        setFoundUpdate(res.remote);
      } else {
        showToast(`You're on the latest version (v${appVersion})`, 'success');
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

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

      {nativeAndroid && (
        <section className={styles.card}>
          <h2>Music Access</h2>
          <div className={styles.storageBox}>
            <div className={styles.storageHeader}>
              <span className={styles.storageTitle}>
                <FolderOpen size={16} />
                <span>All Device Music</span>
              </span>
              <span className={styles.storageBadge}>
                {permissionState === 'granted' ? 'Auto-sync active' : 'Permission needed'}
              </span>
            </div>
            <small className={styles.storageSub}>
              {tracks.length} {tracks.length === 1 ? 'song' : 'songs'} detected • New songs added
              to your phone appear automatically.
            </small>
          </div>
          <button
            type="button"
            className={styles.actionBtn}
            onClick={() => void openNativeAppSettings()}
          >
            <FolderOpen size={16} />
            <span>Manage App Permissions</span>
          </button>
        </section>
      )}

      <section className={styles.card}>
        <h2>Playlists Backup</h2>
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
      </section>

      <section className={styles.about}>
        <ShieldCheck size={18} />
        <div>
          <strong>
            SoundVault v{appVersion}
            {appBuild > 0 ? ` (Build #${appBuild})` : ''}
          </strong>
          <small>Zero ads. Zero tracking. Mode 2 (Online) coming later.</small>
        </div>
      </section>

      {nativeAndroid && (
        <button
          type="button"
          className={styles.actionBtn}
          disabled={checkingUpdate}
          onClick={() => void handleCheckUpdate()}
        >
          <RefreshCw size={16} />
          <span>{checkingUpdate ? 'Checking...' : 'Check for Updates'}</span>
        </button>
      )}

      <UpdateModal update={foundUpdate} onClose={() => setFoundUpdate(null)} />
    </div>
  );
}
