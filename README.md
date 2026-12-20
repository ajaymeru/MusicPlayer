# SoundVault — Ad-Free Offline Music Player (PWA)

A privacy-first, mobile-first **Progressive Web App** built for **Mode 1: Local Offline Music Playback** with clean architectural hooks for a future **Mode 2: Online Mode**.

See the full requirements and design system in [docs/BRD.md](docs/BRD.md).

## Features (Mode 1 — Local Offline)
- **Zero ads, zero trackers, 100% client-side** — audio files never leave your device.
- **First-Launch Permission Gate & Live Folder Sync** — asks for permission to access your music folder on first open:
  - On Chromium browsers supporting the **File System Access API** (`showDirectoryPicker`), saves your folder handle in IndexedDB, **streams directly from disk without duplicating files**, auto-rescans subfolders when permission is granted, and offers a one-tap **Reconnect / Allow** prompt if the browser expires permission across restarts.
  - On iOS Safari / browsers without `showDirectoryPicker`, gracefully falls back to folder/multi-file selection persisted inside **OPFS / IndexedDB**.
  - *(Note: Web browsers don't allow silent whole-phone scanning like native APKs. If OS-level `READ_MEDIA_AUDIO` access is needed later, this exact Vite app can be wrapped with Capacitor.)*
- **Local Music Import & Persistence** — supports MP3, M4A, AAC, FLAC, WAV, OGG, and OPUS.
- **Automatic Metadata & Cover Art** — extracts tags, duration, resized album art, and dynamic ambient glow color via `music-metadata`.
- **Full Library Views & Search** — browse by Songs, Playlists, Albums, Artists, Folders, and Favorites; instant offline search and sorting.
- **Playback Engine & OS Controls** — single persistent `<audio>` engine with Media Session lock-screen/Bluetooth controls, shuffle, repeat (Off / All / One), playback speed (0.5x–2x), and session resume.
- **Two-Tier Up Next Queue** — Spotify-style separation of manual queue (*Play Next* / *Add to Queue*) vs. context queue, drag-and-drop reordering, clear queue, and *Save Queue as Playlist*.
- **Playlists & Favorites** — CRUD with auto 2×2 collage artwork, smart shortcuts, M3U export, and JSON playlist backup export/import.
- **Sleep Timer** — presets (`5–60 min`), custom duration, *End of Current Track*, exact clock time stop, gentle fade-out, live countdown indicator, and timestamp-based protection against mobile timer throttling.
- **Midnight Studio Theme System** — Dark (OLED default), Light, and System modes plus 5 accent presets (`Electric Mint`, `Royal Violet`, `Sunset Coral`, `Cyan Wave`, `Amber Gold`).

## Tech Stack
- **React 19 + TypeScript + Vite**
- **SCSS + CSS Modules** — 100% of design tokens live centrally in `src/styles/` (`_tokens.scss`, `_variables.scss`, `_typography.scss`, `_mixins.scss`, `global.scss`)
- **PWA / Offline Caching** — `vite-plugin-pwa` (Workbox)
- **State & Storage** — Zustand, Dexie.js (IndexedDB), OPFS
- **Metadata & UI** — `music-metadata`, `lucide-react`, `@dnd-kit/core` + `@dnd-kit/sortable`
- **Hosting** — Vercel (`vercel.json` included)

## Local Development
```bash
npm install
npm run dev
```

## Build & Typecheck
```bash
npm run build
npm run preview
```

## Deploy to Vercel
Push this repo to GitHub and import it into Vercel — build command (`npm run build`), output directory (`dist`), and SPA routing (`vercel.json`) work automatically with zero extra setup.
