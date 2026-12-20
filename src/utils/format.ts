export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatTotalDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 min';
  const totalMins = Math.round(seconds / 60);
  if (totalMins < 60) return `${totalMins} min`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '').trim();
}

export function parseFallbackFilename(fileName: string): { title: string; artist: string } {
  const base = stripExtension(fileName)
    .replace(/^\d{1,3}\s*[-._)]\s*/, '')
    .replace(/_/g, ' ')
    .trim();

  const dashParts = base.split(/\s+[-–—]\s+/);
  if (dashParts.length >= 2) {
    return {
      artist: dashParts[0].trim() || 'Unknown Artist',
      title: dashParts.slice(1).join(' - ').trim() || base,
    };
  }

  return {
    title: base || 'Untitled Track',
    artist: 'Unknown Artist',
  };
}

export function computeFileFingerprint(file: File): string {
  return `${file.name.toLowerCase()}::${file.size}::${file.lastModified}`;
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getClockTargetTimestamp(timeHHMM: string): {
  timestamp: number;
  label: string;
} {
  const [hStr, mStr] = timeHHMM.split(':');
  const hours = Math.max(0, Math.min(23, Number(hStr) || 0));
  const minutes = Math.max(0, Math.min(59, Number(mStr) || 0));
  const target = new Date();
  target.setHours(hours, minutes, 0, 0);
  if (target.getTime() <= Date.now()) {
    target.setDate(target.getDate() + 1);
  }
  const label = target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return { timestamp: target.getTime(), label };
}

export function sanitizeFolderPath(rawPath: string): string {
  if (!rawPath) return 'Imported Files';
  const normalized = rawPath.replace(/\\/g, '/');
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length <= 1) return 'Imported Files';
  return parts.slice(0, -1).join(' / ');
}
