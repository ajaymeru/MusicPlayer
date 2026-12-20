import { getKV, setKV } from '@/db/database';

export interface RemoteVersionInfo {
  version: string;
  buildNumber: number;
  downloadUrl: string;
  notes?: string;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  currentBuild: number;
  remote: RemoteVersionInfo | null;
}

const DEFAULT_VERSION_URL =
  import.meta.env.VITE_UPDATE_URL ||
  'https://github.com/ajaymeru/MusicPlayer/releases/latest/download/version.json';

const DISMISS_KEY = 'dismissed_app_update';
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface DismissedRecord {
  version: string;
  buildNumber: number;
  dismissedAt: number;
}

export function getCurrentAppVersion(): { version: string; buildNumber: number } {
  return {
    version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0',
    buildNumber: typeof __APP_BUILD__ !== 'undefined' ? Number(__APP_BUILD__) || 0 : 0,
  };
}

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export async function isUpdateDismissed(remote: RemoteVersionInfo): Promise<boolean> {
  const saved = await getKV<DismissedRecord | null>(DISMISS_KEY, null);
  if (!saved) return false;
  if (Date.now() - saved.dismissedAt > DISMISS_TTL_MS) return false;
  return saved.version === remote.version && saved.buildNumber === remote.buildNumber;
}

export async function dismissUpdate(remote: RemoteVersionInfo): Promise<void> {
  await setKV<DismissedRecord>(DISMISS_KEY, {
    version: remote.version,
    buildNumber: remote.buildNumber,
    dismissedAt: Date.now(),
  });
}

export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  const { version: currentVersion, buildNumber: currentBuild } = getCurrentAppVersion();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { hasUpdate: false, currentVersion, currentBuild, remote: null };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`${DEFAULT_VERSION_URL}?t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      return { hasUpdate: false, currentVersion, currentBuild, remote: null };
    }

    const data = (await res.json()) as Partial<RemoteVersionInfo>;
    if (!data || typeof data.version !== 'string' || typeof data.downloadUrl !== 'string') {
      return { hasUpdate: false, currentVersion, currentBuild, remote: null };
    }

    const remote: RemoteVersionInfo = {
      version: data.version.trim(),
      buildNumber: Number(data.buildNumber) || 0,
      downloadUrl: data.downloadUrl.trim(),
      notes: typeof data.notes === 'string' ? data.notes.trim() : undefined,
    };

    const semverDiff = compareSemver(remote.version, currentVersion);
    const hasNewerBuild =
      semverDiff === 0 && remote.buildNumber > 0 && currentBuild > 0 && remote.buildNumber > currentBuild;
    const hasUpdate = semverDiff > 0 || hasNewerBuild;

    return { hasUpdate, currentVersion, currentBuild, remote };
  } catch {
    return { hasUpdate: false, currentVersion, currentBuild, remote: null };
  } finally {
    window.clearTimeout(timeout);
  }
}
