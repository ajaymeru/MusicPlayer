const GRADIENT_PALETTES: Array<[string, string]> = [
  ['#10d98a', '#0f4c5c'],
  ['#8b5cf6', '#312e81'],
  ['#f43f5e', '#4c1d95'],
  ['#06b6d4', '#1e3a8a'],
  ['#f59e0b', '#7c2d12'],
  ['#ec4899', '#3b0764'],
  ['#14b8a6', '#134e4a'],
  ['#6366f1', '#1e1b4b'],
];

export function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function getFallbackGradient(seed: string): { from: string; to: string; css: string } {
  const palette = GRADIENT_PALETTES[hashString(seed) % GRADIENT_PALETTES.length];
  return {
    from: palette[0],
    to: palette[1],
    css: `linear-gradient(135deg, ${palette[0]} 0%, ${palette[1]} 100%)`,
  };
}
