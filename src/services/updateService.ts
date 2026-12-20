export interface RemoteVersionInfo {
  version: string;
  buildNumber: number;
  downloadUrl: string;
  changelogUrl?: string;
  notes?: string;
  added?: string[];
  changed?: string[];
  fixed?: string[];
  removed?: string[];
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  currentBuild: number;
  remote: RemoteVersionInfo | null;
}

export const PUBLIC_CHANGELOG_URL = 'https://musicplayer-phi-rouge.vercel.app/releases.html';

const VERSION_ENDPOINTS = [
  import.meta.env.VITE_UPDATE_URL || 'https://musicplayer-phi-rouge.vercel.app/version.json',
  'https://github.com/ajaymeru/MusicPlayer/releases/latest/download/version.json',
];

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

async function fetchJsonWithTimeout(url: string): Promise<Partial<RemoteVersionInfo> | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${url}?t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as Partial<RemoteVersionInfo>;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  const { version: currentVersion, buildNumber: currentBuild } = getCurrentAppVersion();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { hasUpdate: false, currentVersion, currentBuild, remote: null };
  }

  for (const endpoint of VERSION_ENDPOINTS) {
    const data = await fetchJsonWithTimeout(endpoint);
    if (!data || typeof data.version !== 'string' || typeof data.downloadUrl !== 'string') {
      continue;
    }

    const remote: RemoteVersionInfo = {
      version: data.version.trim(),
      buildNumber: Number(data.buildNumber) || 0,
      downloadUrl: data.downloadUrl.trim(),
      changelogUrl:
        typeof data.changelogUrl === 'string' && data.changelogUrl.trim()
          ? data.changelogUrl.trim()
          : PUBLIC_CHANGELOG_URL,
      notes: typeof data.notes === 'string' ? data.notes.trim() : undefined,
      added: Array.isArray(data.added) ? data.added : undefined,
      changed: Array.isArray(data.changed) ? data.changed : undefined,
      fixed: Array.isArray(data.fixed) ? data.fixed : undefined,
      removed: Array.isArray(data.removed) ? data.removed : undefined,
    };

    const semverDiff = compareSemver(remote.version, currentVersion);
    const hasNewerBuild =
      semverDiff === 0 && remote.buildNumber > 0 && remote.buildNumber > currentBuild;
    const hasUpdate = semverDiff > 0 || hasNewerBuild;

    return { hasUpdate, currentVersion, currentBuild, remote };
  }

  return { hasUpdate: false, currentVersion, currentBuild, remote: null };
}
