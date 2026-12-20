# SoundVault — Ad-Free Offline Music Player (Android APK + PWA)

A privacy-first, mobile-first **offline local music player** built for **Mode 1: Local Offline Playback** with clean architectural hooks for a future **Mode 2: Online Mode**.

## Download Android APK

[![Download SoundVault APK](https://img.shields.io/badge/Download-SoundVault.apk-10D98A?style=for-the-badge&logo=android&logoColor=white)](https://github.com/ajaymeru/MusicPlayer/releases/latest/download/SoundVault.apk)
[![Release Notes & BRD](https://img.shields.io/badge/Release_Notes_%26_BRD-View_Page-0284C7?style=for-the-badge)](https://musicplayer-phi-rouge.vercel.app/releases.html)

- **Direct Download (Latest):** [SoundVault.apk](https://github.com/ajaymeru/MusicPlayer/releases/latest/download/SoundVault.apk)
- **What's New & Product BRD:** [https://musicplayer-phi-rouge.vercel.app/releases.html](https://musicplayer-phi-rouge.vercel.app/releases.html) *(auto-updates on every push)*
- **All Releases:** [GitHub Releases](https://github.com/ajaymeru/MusicPlayer/releases)

### Install Instructions (Android)
1. Download **`SoundVault.apk`** on your Android phone.
2. Open the downloaded file and tap **Install** *(allow "Install unknown apps" if Android asks)*.
3. Launch **SoundVault** and tap **Allow** when Android asks for music and audio access — all songs, albums, artists, and folders on your phone load automatically.

See the full requirements in [docs/BRD.md](docs/BRD.md) and the per-release update guide in [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md).

## Features (Mode 1 — Local Offline)
- **Zero ads, zero trackers, 100% client-side** — audio files never leave your device.
- **Native Android OS Permission & Auto-Scan (Capacitor APK)** — when installed as an Android app via Capacitor:
  - Triggers the **real Android runtime permission popup** (`READ_MEDIA_AUDIO` on Android 13+, `READ_EXTERNAL_STORAGE` on Android 12 and below).
  - Once you tap **Allow**, the native `LocalAudioScanner` plugin reads **every song and real phone folder** (`Music`, `Download`, `WhatsApp Audio`, `Recordings`, etc.) straight from Android `MediaStore` with zero file copying.
  - On Web / Vercel PWA (including iOS Safari), seamlessly keeps the browser folder/file fallback (`showDirectoryPicker` / OPFS / IndexedDB).
- **Local Music Import & Persistence** — supports MP3, M4A, AAC, FLAC, WAV, OGG, and OPUS.
- **Automatic Metadata & Cover Art** — extracts tags, duration, resized album art, and dynamic ambient glow color via `music-metadata`.
- **Full Library Views & Search** — browse by Songs, Playlists, Albums, Artists, Folders, and Favorites; instant offline search and sorting.
- **Playback Engine & OS Controls** — single persistent `<audio>` engine with Media Session lock-screen/Bluetooth controls, shuffle, repeat (Off / All / One), playback speed (0.5x–2x), and session resume.
- **Two-Tier Up Next Queue** — Spotify-style separation of manual queue (*Play Next* / *Add to Queue*) vs. context queue, drag-and-drop reordering, clear queue, and *Save Queue as Playlist*.
- **Playlists & Favorites** — CRUD with auto 2×2 collage artwork, smart shortcuts, M3U export, and JSON playlist backup export/import.
- **Sleep Timer** — presets (`5–60 min`), custom duration, *End of Current Track*, exact clock time stop, gentle fade-out, live countdown indicator, and timestamp-based protection against mobile timer throttling.
- **Light Theme Default & Accent Presets** — Light (default), Dark, and System modes plus 5 accent presets (`Electric Mint`, `Royal Violet`, `Cyan Wave`, `Amber Gold`, `Indigo Pulse`).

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

## Deploy to Vercel (Web PWA)
Push this repo to GitHub and import it into Vercel — build command (`npm run build`), output directory (`dist`), and SPA routing (`vercel.json`) work automatically with zero extra setup.

## Build Android APK (Capacitor)
> **Important:** The **Vercel URL** (`*.vercel.app`) is a **web preview** — Chrome/Safari browsers block websites from showing Android's native *"Allow access to music and audio?"* popup or scanning phone folders automatically. **To get the real native Allow/Deny popup and automatic phone scanning, install the Android APK below.**

The repo includes a ready-to-build Android project (`android/`) and native `LocalAudioScanner` plugin (`READ_MEDIA_AUDIO` + `MediaStore` + live `ContentObserver`):
- **Via GitHub Actions (no Android Studio needed):** Push to GitHub → open the **Actions** tab → open the latest **Build Android APK** run → download & install `SoundVault-debug-apk` (`app-debug.apk`) on your Android phone.
- **Locally with Android Studio:**
  ```bash
  npm run cap:sync
  npm run cap:android
  ```
