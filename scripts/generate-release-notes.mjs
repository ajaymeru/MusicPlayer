import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const changelog = JSON.parse(fs.readFileSync(path.join(root, 'changelog.json'), 'utf8'));

const latestRelease = changelog.releases[0] || {
  version: pkg.version,
  buildNumber: 1,
  date: new Date().toISOString().slice(0, 10),
  title: 'Latest Update',
  summary: 'Bug fixes and improvements.',
  added: [],
  changed: [],
  fixed: [],
  removed: [],
};

const envBuild = Number(process.env.VITE_APP_BUILD || process.env.GITHUB_RUN_NUMBER || 0);
const changelogBuild = Number(latestRelease.buildNumber || 1);
const buildNumber = Math.max(envBuild, changelogBuild);

// Gather recent commits automatically for live push visibility
let recentCommits = [];
try {
  const raw = execSync('git log -n 15 --pretty=format:"%h|%ad|%s" --date=short', {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
  if (raw) {
    recentCommits = raw.split('\n').map((line) => {
      const [hash, date, ...rest] = line.split('|');
      return { hash, date, message: rest.join('|') };
    });
  }
} catch {
  recentCommits = [];
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderGroup(label, cls, items) {
  if (!items || items.length === 0) return '';
  return `
    <div class="group">
      <span class="badge badge-${cls}">${label}</span>
      <ul>
        ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n        ')}
      </ul>
    </div>`;
}

const releasesHtml = changelog.releases
  .map(
    (rel, idx) => `
    <article class="release-card ${idx === 0 ? 'latest-card' : ''}">
      <div class="release-top">
        <div class="release-version-row">
          <span class="ver-pill">v${escapeHtml(rel.version)}${idx === 0 && buildNumber > 0 ? ` · Build #${buildNumber}` : ''}</span>
          ${idx === 0 ? '<span class="latest-tag">Latest</span>' : ''}
        </div>
        <time>${escapeHtml(rel.date)}</time>
      </div>
      <h3>${escapeHtml(rel.title)}</h3>
      ${rel.summary ? `<p class="summary">${escapeHtml(rel.summary)}</p>` : ''}
      ${renderGroup('Added', 'added', rel.added)}
      ${renderGroup('Changed', 'changed', rel.changed)}
      ${renderGroup('Fixed', 'fixed', rel.fixed)}
      ${renderGroup('Removed', 'removed', rel.removed)}
    </article>`
  )
  .join('\n');

const commitsHtml = recentCommits.length
  ? recentCommits
      .map(
        (c) => `
      <div class="commit-row">
        <code class="commit-hash">${escapeHtml(c.hash)}</code>
        <span class="commit-msg">${escapeHtml(c.message)}</span>
        <time class="commit-date">${escapeHtml(c.date)}</time>
      </div>`
      )
      .join('\n')
  : '<p class="muted">Commit history unavailable in this build environment.</p>';

const generatedAt = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

const releaseVersion = latestRelease.version || pkg.version;
const cacheBustedApkUrl = `${changelog.apkUrl}?v=${encodeURIComponent(releaseVersion)}&b=${buildNumber}`;

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(changelog.appName)} — Release Notes &amp; BRD</title>
  <meta name="description" content="Release history, changelog, and product requirements for SoundVault offline music player." />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <style>
    :root {
      --bg: #f5f7fa;
      --surface: #ffffff;
      --surface-2: #eef2f6;
      --border: rgba(15, 23, 42, 0.09);
      --text: #0f172a;
      --text-2: #475569;
      --muted: #64748b;
      --accent: #059669;
      --accent-soft: rgba(5, 150, 105, 0.12);
      --on-accent: #ffffff;
      --added-bg: rgba(16, 185, 129, 0.12);
      --added-fg: #047857;
      --changed-bg: rgba(14, 165, 233, 0.12);
      --changed-fg: #0369a1;
      --fixed-bg: rgba(245, 158, 11, 0.14);
      --fixed-fg: #b45309;
      --removed-bg: rgba(244, 63, 94, 0.12);
      --removed-fg: #be123c;
    }
    [data-theme="dark"] {
      --bg: #0b0d10;
      --surface: #14171d;
      --surface-2: #1d222b;
      --border: rgba(255, 255, 255, 0.09);
      --text: #f4f6fa;
      --text-2: #9ca3af;
      --muted: #6b7280;
      --accent: #10d98a;
      --accent-soft: rgba(16, 217, 138, 0.15);
      --on-accent: #061a12;
      --added-bg: rgba(16, 217, 138, 0.15);
      --added-fg: #34d399;
      --changed-bg: rgba(56, 189, 248, 0.15);
      --changed-fg: #38bdf8;
      --fixed-bg: rgba(251, 191, 36, 0.15);
      --fixed-fg: #fbbf24;
      --removed-bg: rgba(244, 63, 94, 0.15);
      --removed-fg: #fb7185;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.55;
    }
    .wrap { max-width: 920px; margin: 0 auto; padding: 24px 16px 64px; }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border);
    }
    .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: inherit; }
    .brand img { width: 36px; height: 36px; border-radius: 9px; }
    .brand strong { font-size: 1.125rem; }
    .brand span { display: block; font-size: 0.75rem; color: var(--muted); }
    .header-btns { display: flex; gap: 8px; align-items: center; }
    .icon-btn {
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      border-radius: 999px;
      padding: 8px 14px;
      font: inherit;
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
    }
    .hero {
      margin: 28px 0 24px;
      padding: 28px 24px;
      border-radius: 20px;
      background: var(--surface);
      border: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .hero h1 { margin: 0; font-size: clamp(1.6rem, 5vw, 2.2rem); letter-spacing: -0.025em; }
    .hero p { margin: 0; color: var(--text-2); max-width: 640px; }
    .hero-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 4px; }
    .btn-primary, .btn-secondary {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 11px 20px;
      border-radius: 999px;
      text-decoration: none;
      font-size: 0.875rem;
      font-weight: 600;
    }
    .btn-primary { background: var(--accent); color: var(--on-accent); }
    .btn-secondary { background: var(--surface-2); color: var(--text); border: 1px solid var(--border); }
    .tabs {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      margin-bottom: 20px;
      padding-bottom: 4px;
    }
    .tab {
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text-2);
      border-radius: 999px;
      padding: 9px 18px;
      font: inherit;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .tab.active { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
    .panel { display: none; flex-direction: column; gap: 16px; }
    .panel.active { display: flex; }
    .release-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .latest-card { border-color: var(--accent); box-shadow: 0 8px 28px var(--accent-soft); }
    .release-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .release-version-row { display: flex; align-items: center; gap: 8px; }
    .ver-pill {
      font-size: 0.8rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      padding: 4px 12px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent);
    }
    .latest-tag {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 3px 9px;
      border-radius: 999px;
      background: var(--accent);
      color: var(--on-accent);
    }
    time { font-size: 0.8rem; color: var(--muted); font-variant-numeric: tabular-nums; }
    .release-card h3 { margin: 0; font-size: 1.15rem; }
    .summary { margin: 0; color: var(--text-2); font-size: 0.92rem; }
    .group { display: flex; flex-direction: column; gap: 6px; margin-top: 2px; }
    .badge {
      align-self: flex-start;
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 3px 9px;
      border-radius: 6px;
    }
    .badge-added { background: var(--added-bg); color: var(--added-fg); }
    .badge-changed { background: var(--changed-bg); color: var(--changed-fg); }
    .badge-fixed { background: var(--fixed-bg); color: var(--fixed-fg); }
    .badge-removed { background: var(--removed-bg); color: var(--removed-fg); }
    .group ul { margin: 0; padding-left: 20px; color: var(--text-2); font-size: 0.9rem; }
    .group li { margin-bottom: 4px; }
    .brd-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 14px;
    }
    .brd-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 18px;
    }
    .brd-card h4 { margin: 0 0 8px; font-size: 0.98rem; color: var(--accent); }
    .brd-card p, .brd-card li { margin: 0; font-size: 0.88rem; color: var(--text-2); }
    .brd-card ul { margin: 6px 0 0; padding-left: 18px; }
    .commit-row {
      display: grid;
      grid-template-columns: 74px minmax(0, 1fr) auto;
      gap: 10px;
      align-items: center;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--surface);
      border: 1px solid var(--border);
      font-size: 0.85rem;
    }
    .commit-hash {
      font-size: 0.78rem;
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--surface-2);
      color: var(--accent);
      text-align: center;
    }
    .commit-msg { color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .commit-date { font-size: 0.76rem; color: var(--muted); }
    .muted { color: var(--muted); font-size: 0.9rem; }
    footer {
      margin-top: 36px;
      padding-top: 18px;
      border-top: 1px solid var(--border);
      font-size: 0.8rem;
      color: var(--muted);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    @media (max-width: 520px) {
      .commit-row { grid-template-columns: 64px minmax(0, 1fr); }
      .commit-date { display: none; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <a class="brand" href="/">
        <img src="/icon.svg" alt="SoundVault logo" />
        <div>
          <strong>${escapeHtml(changelog.appName)}</strong>
          <span>Releases &amp; Product BRD</span>
        </div>
      </a>
      <div class="header-btns">
        <button class="icon-btn" id="themeBtn" type="button">Dark Mode</button>
      </div>
    </header>

    <section class="hero">
      <h1>What&apos;s New in SoundVault</h1>
      <p>${escapeHtml(changelog.tagline)} Track every release, new feature, fix, and removal before updating.</p>
      <div class="hero-actions">
        <a class="btn-primary" href="${escapeHtml(cacheBustedApkUrl)}">Download Latest APK (v${escapeHtml(releaseVersion)}${buildNumber > 0 ? ` #${buildNumber}` : ''})</a>
        <a class="btn-secondary" href="/">Open Web Preview</a>
      </div>
    </section>

    <div class="tabs" role="tablist">
      <button class="tab active" type="button" data-tab="changelog">Release History</button>
      <button class="tab" type="button" data-tab="brd">Product BRD &amp; Features</button>
      <button class="tab" type="button" data-tab="commits">Recent Code Updates</button>
    </div>

    <section class="panel active" id="panel-changelog">
      ${releasesHtml}
    </section>

    <section class="panel" id="panel-brd">
      <div class="brd-grid">
        <div class="brd-card">
          <h4>Core Vision</h4>
          <p>Zero ads, zero trackers, instant offline playback. Mode 1 focuses on local phone audio; Mode 2 (Online) is reserved for a future phase via a clean source adapter.</p>
        </div>
        <div class="brd-card">
          <h4>Android Native Access</h4>
          <ul>
            <li>READ_MEDIA_AUDIO (Android 13+) &amp; READ_EXTERNAL_STORAGE (12-)</li>
            <li>Live MediaStore scan across all folders with zero file copying</li>
            <li>Auto-sync via ContentObserver &amp; app resume</li>
          </ul>
        </div>
        <div class="brd-card">
          <h4>Playback &amp; Lock Screen</h4>
          <ul>
            <li>Native MediaSessionCompat &amp; MediaStyle foreground notification</li>
            <li>Shuffle, Repeat (Off / All / One), Speed (0.5x–2x)</li>
            <li>Resume last track &amp; position automatically</li>
          </ul>
        </div>
        <div class="brd-card">
          <h4>Queue, Playlists &amp; Sleep Timer</h4>
          <ul>
            <li>Two-tier Up Next queue with drag-and-drop reorder</li>
            <li>Custom playlists, 2×2 collage artwork, Favorites</li>
            <li>Sleep timer: presets, custom min, exact clock time, end of track, fade-out</li>
          </ul>
        </div>
        <div class="brd-card">
          <h4>In-App Updates</h4>
          <ul>
            <li>Checks /version.json on every launch when online</li>
            <li>Yes / No update prompt with live APK download progress</li>
            <li>This page updates automatically on every Git push</li>
          </ul>
        </div>
        <div class="brd-card">
          <h4>Tech Stack &amp; Design</h4>
          <ul>
            <li>React 19 + TypeScript + Vite + Global SCSS Tokens</li>
            <li>Capacitor Android + Custom Java MediaStore &amp; Notification Plugins</li>
            <li>Light theme default (#F5F7FA) + Dark mode &amp; 5 accent presets</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="panel" id="panel-commits">
      ${commitsHtml}
    </section>

    <footer>
      <span>SoundVault v${escapeHtml(pkg.version)}${buildNumber > 0 ? ` · Build #${buildNumber}` : ''}</span>
      <span>Auto-generated on ${escapeHtml(generatedAt)}</span>
    </footer>
  </div>

  <script>
    const tabs = document.querySelectorAll('.tab');
    const panels = document.querySelectorAll('.panel');
    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        tabs.forEach((t) => t.classList.remove('active'));
        panels.forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('panel-' + btn.dataset.tab).classList.add('active');
      });
    });

    const themeBtn = document.getElementById('themeBtn');
    const html = document.documentElement;
    themeBtn.addEventListener('click', () => {
      const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      themeBtn.textContent = next === 'dark' ? 'Light Mode' : 'Dark Mode';
    });
  </script>
</body>
</html>
`;

const publicDir = path.join(root, 'public');
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'releases.html'), html, 'utf8');

// Also write public/version.json so Vercel ALWAYS exposes the latest version publicly
const versionPayload = {
  version: releaseVersion,
  buildNumber,
  downloadUrl: cacheBustedApkUrl,
  changelogUrl: `${changelog.vercelUrl}/releases.html`,
  notes: latestRelease.summary || latestRelease.title,
  added: latestRelease.added || [],
  changed: latestRelease.changed || [],
  fixed: latestRelease.fixed || [],
  removed: latestRelease.removed || [],
  updatedAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(publicDir, 'version.json'), JSON.stringify(versionPayload, null, 2), 'utf8');

console.log(`Generated public/releases.html and public/version.json (v${versionPayload.version} build #${buildNumber})`);
