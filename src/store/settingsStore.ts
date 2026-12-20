import { create } from 'zustand';
import { getKV, setKV } from '@/db/database';
import type { AccentPreset, AppSettings, ThemeMode, TrackSource } from '@/types/music';

const STORAGE_KEY = 'settings';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  accentPreset: 'mint',
  dynamicArtTint: true,
  defaultFadeOutSeconds: 15,
  ignoreShortClipsUnderSeconds: 0,
  rememberPlaybackSpeed: false,
  hasCompletedPermissionOnboarding: false,
  activeMode: 'local',
  schemaVersion: 1,
};

function applyThemeToDom(theme: ThemeMode, accent: AccentPreset) {
  if (typeof document === 'undefined') return;
  const resolved =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : theme;

  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.setAttribute('data-accent', accent);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', resolved === 'light' ? '#F5F7FA' : '#0B0D10');
  }
}

interface SettingsStore extends AppSettings {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setTheme: (theme: ThemeMode) => void;
  setAccentPreset: (accent: AccentPreset) => void;
  setDynamicArtTint: (enabled: boolean) => void;
  setDefaultFadeOutSeconds: (seconds: number) => void;
  setIgnoreShortClipsUnderSeconds: (seconds: number) => void;
  setRememberPlaybackSpeed: (enabled: boolean) => void;
  setHasCompletedPermissionOnboarding: (done: boolean) => void;
  setActiveMode: (mode: TrackSource) => void;
}

export const useSettingsStore = create<SettingsStore>((set, get) => {
  const persist = () => {
    const {
      theme,
      accentPreset,
      dynamicArtTint,
      defaultFadeOutSeconds,
      ignoreShortClipsUnderSeconds,
      rememberPlaybackSpeed,
      hasCompletedPermissionOnboarding,
      activeMode,
      schemaVersion,
    } = get();
    void setKV<AppSettings>(STORAGE_KEY, {
      theme,
      accentPreset,
      dynamicArtTint,
      defaultFadeOutSeconds,
      ignoreShortClipsUnderSeconds,
      rememberPlaybackSpeed,
      hasCompletedPermissionOnboarding,
      activeMode,
      schemaVersion,
    });
  };

  return {
    ...DEFAULT_SETTINGS,
    hydrated: false,

    hydrate: async () => {
      const saved = await getKV<Partial<AppSettings>>(STORAGE_KEY, {});
      const validAccents: AccentPreset[] = ['mint', 'violet', 'cyan', 'amber', 'indigo'];
      const accentPreset: AccentPreset = validAccents.includes(saved.accentPreset as AccentPreset)
        ? (saved.accentPreset as AccentPreset)
        : 'mint';
      const merged: AppSettings = { ...DEFAULT_SETTINGS, ...saved, accentPreset };
      set({ ...merged, hydrated: true });
      applyThemeToDom(merged.theme, merged.accentPreset);

      if (typeof window !== 'undefined') {
        const mq = window.matchMedia('(prefers-color-scheme: light)');
        mq.addEventListener('change', () => {
          if (get().theme === 'system') {
            applyThemeToDom('system', get().accentPreset);
          }
        });
      }
    },

    setTheme: (theme) => {
      set({ theme });
      applyThemeToDom(theme, get().accentPreset);
      persist();
    },

    setAccentPreset: (accentPreset) => {
      set({ accentPreset });
      applyThemeToDom(get().theme, accentPreset);
      persist();
    },

    setDynamicArtTint: (dynamicArtTint) => {
      set({ dynamicArtTint });
      persist();
    },

    setDefaultFadeOutSeconds: (defaultFadeOutSeconds) => {
      set({ defaultFadeOutSeconds });
      persist();
    },

    setIgnoreShortClipsUnderSeconds: (ignoreShortClipsUnderSeconds) => {
      set({ ignoreShortClipsUnderSeconds });
      persist();
    },

    setRememberPlaybackSpeed: (rememberPlaybackSpeed) => {
      set({ rememberPlaybackSpeed });
      persist();
    },

    setHasCompletedPermissionOnboarding: (hasCompletedPermissionOnboarding) => {
      set({ hasCompletedPermissionOnboarding });
      persist();
    },

    setActiveMode: (activeMode) => {
      set({ activeMode });
      persist();
    },
  };
});
