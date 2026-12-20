# Business Requirements Document (BRD) — Local Offline Music Player PWA

| Field | Value |
| :--- | :--- |
| **Project Name** | **SoundVault** *(Working Title — TBD)* |
| **Document Version** | 1.0 (Draft) |
| **Date** | December 20, 2026 |
| **Status** | Approved — In Development |
| **Scope** | **Mode 1: Local / Offline Music Player (PWA)** *(Mode 2: Online Mode deferred to Phase 2)* |
| **Target Platforms** | **Dual Target:** Native Android APK via **Capacitor** (`READ_MEDIA_AUDIO` + `MediaStore`) **and** Mobile-first PWA on Vercel (Web/iOS fallback) |
| **Inspiration** | Spotify (UX & Queue clarity), Apple Music (Typography & Now Playing polish), Musicolet / Oto Music (Offline-first library, Sleep Timer & Folder views) |

---

## 1. Executive Summary & Vision

**Core Motto:** *Your music, zero ads, instant playback, works completely offline.*

Modern mobile music apps either lock basic features (skipping, queues, ad-free listening, sleep timers) behind paid subscriptions or overwhelm local music listeners with bloated feeds and constant ads. This project delivers a clean, fast, ad-free **Progressive Web App (PWA)** designed around **two modes**:

1. **Mode 1 — Local Mode (Current Focus / Phase 1):** A full-featured offline music player that imports audio files stored on the user's device, persists them safely inside browser storage, and provides a native-app-like listening experience complete with playlists, a smart queue, favorites, lock-screen controls, and a customizable sleep timer.
2. **Mode 2 — Online Mode (Future / Phase 2):** Online streaming and discovery capabilities to be scoped and designed separately after Mode 1 is stable. Mode 1's architecture will include clean abstraction seams (`source: 'local' | 'online'`) so Mode 2 plugs in without rewriting the player or UI.

---

## 2. Goals, Non-Goals & Success Metrics

### 2.1 Goals
- Provide a **100% ad-free, tracker-free** listening experience on mobile via an installable PWA.
- Deliver **instant, reliable offline playback** with zero internet dependency once installed and loaded.
- Match the polish of mainstream apps (Spotify / Apple Music) for **queue management**, **playlists**, **search**, and **Now Playing** ergonomics.
- Provide a flexible **Sleep Timer** (countdown, end-of-track, exact stop time, optional fade-out).
- Maintain a cohesive, OLED-friendly **Midnight Studio** design system with customizable accents and optional light mode.
- Keep storage, state, and audio playback architecture clean and extensible for Mode 2 (Online).

### 2.2 Non-Goals (Out of Scope for Mode 1)
- Online streaming, search APIs, or cloud music catalogs *(Mode 2)*.
- User accounts, login/auth, cloud sync, or social features.
- DRM-protected audio files (e.g., encrypted `.m4p` or Spotify/Apple Music cache files).
- Built-in audio downloading/ripping from third-party websites.
- AI recommendations, podcast feeds, or music videos.
- Multi-band parametric equalizer *(deferred to post-MVP / P2 evaluation)*.

### 2.3 Success Metrics (KPIs)
| Metric | Target |
| :--- | :--- |
| App cold launch (offline, cached) | `< 1.5s` on mid-range mobile device |
| Track play-start latency (local) | `< 250ms` after tap |
| Scroll performance (1,000+ songs list) | Smooth `60fps` (virtualized list) |
| Offline capability | `100%` of Mode 1 features work in Airplane Mode |
| Lighthouse PWA & Accessibility score | `>= 95` (Installable, WCAG AA contrast) |
| Ads / third-party trackers | `0` |

---

## 3. Target Audience & User Personas

| Persona | Profile | Key Needs |
| :--- | :--- | :--- |
| **Ad-Fatigued Listener** | Tired of unskippable ads and subscription walls on mobile music apps | Clean Spotify-like UI, unlimited skips, custom playlists, zero interruptions |
| **Daily Commuter / Traveler** | Subways, flights, or low-signal areas with downloaded MP3/FLAC files | Instant offline startup, lock-screen controls, reliable queue & resume |
| **Nighttime Listener** | Listens to music, lo-fi, or ambient tracks before sleeping | Dark OLED theme, accurate Sleep Timer (by duration, exact time, or end-of-song) with gentle fade-out |
| **Local Collector** | Keeps organized albums/folders on device storage | Folder browsing, album art extraction, metadata sorting, lossless format support where browser allows |

---

## 4. Functional Requirements (Mode 1 — Local Offline Mode)

**Priority Legend:**
- **P0 (Must Have / MVP):** Essential for initial usable release.
- **P1 (Should Have):** High-value polish completing the core experience.
- **P2 (Nice to Have):** Enhancements for subsequent Mode 1 iterations.

### 4.0 Device Music Permission & First-Launch Flow

> **Important Distinction (Web URL vs. Installed Android APK):** Opening the app in a **mobile browser** (e.g., `*.vercel.app` in Chrome/Safari) **cannot** trigger Android's native *"Allow access to music and audio?"* OS popup or scan phone folders automatically. That native permission flow runs **exclusively inside the installed Android APK** built with **Capacitor** (`android/` → GitHub Actions `SoundVault-debug-apk` or Android Studio).

> **Core Behavior (Installed Android APK):** Just like Samsung Music / Musicolet / Spotify Local Files, on first open SoundVault immediately triggers Android's native `READ_MEDIA_AUDIO` / `READ_EXTERNAL_STORAGE` popup. Tapping **Allow** loads every song, album, artist, and folder automatically (or shows *"No songs found"* if the device has none). Tapping **Don't allow** shows a minimal permission-needed screen with **Allow** / **Open App Settings**.

| ID | Requirement | Description | Priority |
| :--- | :--- | :--- | :---: |
| `FR-001` | **First-Launch Native OS Permission Popup** | On **Android (Capacitor APK)**, immediately triggers the native OS permission dialog (`READ_MEDIA_AUDIO` on Android 13+, `READ_EXTERNAL_STORAGE` on Android 12 and below) — *"Allow SoundVault to access music and other audio files on this device? [Allow] [Don't allow]"* — with **no manual Import buttons** anywhere in the native UI. | P0 |
| `FR-002` | **Automatic Phone Folder Scan (`MediaStore` + `ContentObserver`)** | Once the user taps **Allow**, the native `LocalAudioScanner` plugin queries `MediaStore.Audio.Media` (`DURATION >= 5000 AND SIZE > 0`) across **every phone folder** (`Music`, `Download`, `WhatsApp Audio`, `Recordings`, etc.) using `RELATIVE_PATH`, cached album-art thumbnails, and zero file copying. A native **`ContentObserver`** watches `MediaStore` so newly downloaded or deleted songs update automatically — or show a clean *"No songs found"* empty state if the phone has none. | P0 |
| `FR-003` | **Auto-Rescan & Sync (No Manual Sync Button)** | When permission is `'granted'`, automatically updates the library whenever songs are added or deleted via Android's live **`ContentObserver`** and on app resume (`visibilitychange`). No manual Sync/Rescan button is shown in the native Android UI. | P0 |
| `FR-004` | **One-Tap Re-Permission Prompt** | If the browser resets folder read permission across restarts (`queryPermission` returns `'prompt'`), show a clean one-tap **Reconnect / Re-Allow Access** banner or prompt calling `requestPermission({ mode: 'read' })` without making the user re-pick the folder. | P0 |
| `FR-005` | **Cross-Platform Fallback (iOS Safari / Mobile)** | On mobile browsers without `showDirectoryPicker`, the same permission button seamlessly opens the native folder/file picker (`webkitdirectory` / `accept="audio/*"`), persists files in OPFS/IndexedDB with `navigator.storage.persist()`, and marks onboarding complete so the user isn't re-prompted on every open. | P0 |
| `FR-006` | **Revoke / Change Music Folder** | Users can switch to a different music folder or revoke/disconnect the linked folder from Settings at any time. | P1 |

### 4.1 Local Music Import & Library Management

| ID | Requirement | Description | Priority |
| :--- | :--- | :--- | :---: |
| `FR-101` | **Multi-File Audio Import** | Users can select one or multiple local audio files via native file picker (`accept="audio/*"`). | P0 |
| `FR-102` | **Folder Import** | Users can import entire folders (`webkitdirectory` / File System Access API where supported) while preserving original folder path metadata for Folder View. | P0 |
| `FR-103` | **Offline Persistence (Handle + OPFS Fallback)** | Tracks granted via `showDirectoryPicker` persist as live `FileSystemFileHandle` references in IndexedDB (zero file duplication). Manually imported files persist inside OPFS (Origin Private File System) with IndexedDB Blob fallback so songs remain available across restarts. | P0 |
| `FR-104` | **Metadata & Artwork Extraction** | Automatically parse ID3 / MP4 / Vorbis tags (Title, Artist, Album, Year, Track #, Genre, Duration) and embedded cover art; fall back to cleaned filename and generated gradient cover if tags are missing. | P0 |
| `FR-105` | **Supported Formats** | Support standard browser-playable formats: `.mp3`, `.m4a`, `.aac`, `.wav`, `.ogg`, `.opus`, and `.flac` (subject to device OS decoder support). Gracefully report unsupported/corrupt files. | P0 |
| `FR-106` | **Duplicate Detection** | Detect likely duplicate imports (file name + size + duration or content hash) and skip or prompt the user. | P1 |
| `FR-107` | **Library Views** | Browse music via segmented views: **Songs**, **Albums**, **Artists**, **Folders**, **Playlists**, and **Favorites**. | P0 |
| `FR-108` | **Sorting & Filtering** | Sort lists by Title (A–Z / Z–A), Artist, Album, Duration, Date Added, and Play Count. Filter out very short clips (optional threshold, e.g., `< 15s` ringtones/voice notes). | P1 |
| `FR-109` | **Remove Tracks from Library** | Delete individual or multiple tracks from the app's local storage (releasing disk space) with confirmation dialog. | P0 |
| `FR-110` | **Inline Tag Editing** | Edit basic local metadata (Title, Artist, Album, Custom Cover) inside the app's database without altering original device files. | P2 |
| `FR-111` | **Storage Usage Meter** | *Removed from Settings* — on Android, audio streams directly from `MediaStore` with zero duplicate local file storage. | — |

### 4.2 Audio Playback Engine & Controls

| ID | Requirement | Description | Priority |
| :--- | :--- | :--- | :---: |
| `FR-201` | **Core Transport Controls** | Play, Pause, Next Track, Previous Track (restarts current track if `> 3s` played, otherwise goes to previous). | P0 |
| `FR-202` | **Seek Bar / Scrubber** | Smooth interactive progress bar showing elapsed time, remaining/total duration, and drag-to-seek preview. | P0 |
| `FR-203` | **Shuffle Mode** | Non-destructive shuffle toggle that preserves the original queue order when disabled. | P0 |
| `FR-204` | **Repeat Modes** | Cycle between **Off**, **Repeat All (Queue/Playlist)**, and **Repeat One**. | P0 |
| `FR-205` | **Lock-Screen & Notification Controls** | Native Android **`MusicNotificationService`** (`MediaSessionCompat` + `NotificationCompat.MediaStyle` foreground service with `foregroundServiceType="mediaPlayback"`) displays title, artist, album art, live seek bar, and **Previous / Play-Pause / Next** controls in the notification shade & lock screen. Web PWA uses the browser **Media Session API**. | P0 |
| `FR-206` | **Resume Last Session** | Persist active track, queue, and playback position (`currentTime`) across app restarts; load paused at last position. | P0 |
| `FR-207` | **Playback Speed** | Adjust playback rate (`0.5x`, `0.75x`, `1.0x`, `1.25x`, `1.5x`, `2.0x`) per session or globally. | P1 |
| `FR-208` | **Smooth Transitions / Crossfade** | Optional fade-in/out on play/pause and optional crossfade duration (`0–12s`) or gapless-style preloading between consecutive tracks. | P2 |
| `FR-209` | **Audio Focus & Headphone Unplug** | Gracefully pause playback when OS audio focus is lost or headphones/Bluetooth disconnect (where browser exposes the event/state). | P1 |

### 4.3 Queue Management ("Up Next")

Inspired by **Spotify** and **Musicolet**:

| ID | Requirement | Description | Priority |
| :--- | :--- | :--- | :---: |
| `FR-301` | **Play Next** | Insert a song (or album/playlist) immediately after the currently playing track at the top of the manual queue. | P0 |
| `FR-302` | **Add to Queue** | Append a song (or album/playlist) to the end of the manual **Up Next** queue without interrupting current playback. | P0 |
| `FR-303` | **Two-Tier Queue Clarity** | Clearly separate **Next in Queue** (manually queued tracks) from **Next from Context** (remaining songs of the current album/playlist/folder), matching Spotify's intuitive behavior. | P1 |
| `FR-304` | **Reorder Queue** | Drag-and-drop handle (touch-friendly) to reorder upcoming tracks in the queue sheet. | P0 |
| `FR-305` | **Remove & Clear Queue** | Swipe or tap button to remove a single item from the queue; one-tap **Clear Queue** action for manual items. | P0 |
| `FR-306` | **Save Queue as Playlist** | Convert the active queue into a named playlist in one tap. | P1 |
| `FR-307` | **Queue History** | Collapsible "Previously Played" section above the current track inside the Queue view. | P2 |

### 4.4 Playlists & Favorites

| ID | Requirement | Description | Priority |
| :--- | :--- | :--- | :---: |
| `FR-401` | **Create / Rename / Delete Playlists** | Full CRUD for custom user playlists with optional description. | P0 |
| `FR-402` | **Playlist Artwork** | Auto-generate a 2×2 collage from the first 4 unique track covers; allow selecting a custom cover image. | P1 |
| `FR-403` | **Add / Remove / Reorder Songs** | Add songs from any track's 3-dot menu, bulk-select songs inside a playlist editor, drag-to-reorder tracks, and remove items cleanly. | P0 |
| `FR-404` | **Liked Songs / Favorites** | One-tap heart toggle on Mini-Player, Now Playing, and Track Rows; automatically populates a pinned **Favorites** playlist. | P0 |
| `FR-405` | **Smart Playlists (Auto)** | Auto-computed offline playlists: **Recently Added**, **Recently Played**, and **Most Played**. | P1 |
| `FR-406` | **Playlist Export / Import** | Export/import playlist metadata as `.json` or `.m3u` backup files (matching imported tracks by filename/metadata). | P2 |

### 4.5 Sleep Timer ("Stop Playing at Some Time")

Core user requirement — designed for effortless bedtime use:

| ID | Requirement | Description | Priority |
| :--- | :--- | :--- | :---: |
| `FR-501` | **Duration Presets** | Quick-select timer chips: `5 min`, `10 min`, `15 min`, `30 min`, `45 min`, `60 min`. | P0 |
| `FR-502` | **Custom Duration** | Hour/minute wheel or numeric input for any custom countdown (e.g., `22 min`, `1 hr 30 min`). | P0 |
| `FR-503` | **End of Current Track** | Stop playback automatically right when the currently playing song finishes. | P0 |
| `FR-504` | **Stop at Exact Clock Time** | Time picker to stop playback at a specific local wall-clock time (e.g., `11:45 PM`), rolling to the next day if the selected time has already passed. | P0 |
| `FR-505` | **Gentle Fade-Out** | Toggle to smoothly fade volume down to `0` over the final `10s` / `15s` / `30s` before pausing, then restore original volume on next play. | P1 |
| `FR-506` | **Live Countdown Indicator** | Show remaining time badge (e.g., `14:32`) or moon icon next to the Sleep Timer button on Now Playing and a subtle indicator on the Mini-Player. | P0 |
| `FR-507` | **Extend or Cancel** | One-tap **+5 min**, **+10 min**, and **Turn Off Timer** controls inside the active timer sheet. | P0 |
| `FR-508` | **Optional Pause Behavior** | Choose between *Stop & Pause immediately* or *Wait for track to finish after timer expires* (for Duration / Exact Time modes). | P2 |

> **Engineering Note (Mobile Reliability):** Mobile browsers throttle `setTimeout` / `setInterval` when the screen is locked. The sleep timer **must** store an absolute `targetTimestamp` (`Date.now() + ms`) and check it on `audio.timeupdate`, `visibilitychange`, and short intervals—ensuring playback stops accurately even after background wake-ups.

### 4.6 Home, Discovery & Search (Offline)

| ID | Requirement | Description | Priority |
| :--- | :--- | :--- | :---: |
| `FR-601` | **Home Dashboard** | Time-of-day greeting, quick Resume cards (last played albums/playlists), Shortcuts grid (Favorites, Recently Added, Recently Played), and a quick Import button. | P0 |
| `FR-602` | **Instant Local Search** | Fast, debounced offline search across track **Title**, **Artist**, **Album**, **Folder**, **Filename**, and **Playlists**, with recent search chips. | P0 |
| `FR-603` | **Context Action Menu** | Consistent 3-dot bottom sheet on every track row with: *Play Next*, *Add to Queue*, *Add to Playlist*, *Favorite*, *Go to Album/Artist*, *Song Info*, and *Remove from Library*. | P0 |

### 4.7 Mode Switcher (Future-Proofing for Mode 2)

| ID | Requirement | Description | Priority |
| :--- | :--- | :--- | :---: |
| `FR-701` | **Mode Switcher Seam** | Subtle `Local | Online` pill in the top header or Settings. In Phase 1, `Online` displays a clean *"Coming Soon — Mode 2"* state without cluttering the offline UI. | P1 |

### 4.8 Settings & Personalization

| ID | Requirement | Description | Priority |
| :--- | :--- | :--- | :---: |
| `FR-801` | **Theme Mode** | Switch between **Light (Default)**, **Dark**, and **Follow System**. | P0 |
| `FR-802` | **Accent Color Preset** | Choose from 5 curated accent themes (default: **Electric Mint**). | P1 |
| `FR-803` | **Dynamic Album Art Tint** | Toggle subtle background ambient color extracted from current track cover art inside Now Playing. | P1 |
| `FR-804` | **Audio & Sleep Defaults** | Configure default sleep timer fade-out length and short-clip filter threshold. *(Playback speed always resets to `1x` on app restart.)* | P1 |
| `FR-805` | **Music Access Status & Permissions** | Read-only **Auto-sync active** status with detected song count and **Manage App Permissions** button on Android. *(Local storage meter & playlist backup removed from Settings.)* | P1 |
| `FR-806` | **In-App Update Modal** | Automatically checks `version.json` on every launch (silent when offline) comparing `version` and `buildNumber`. Prompts older Android APKs with an **Update Available** modal (`Yes, Update Now` / `No, Later`), plus a **Check for Updates** button in Settings. | P0 |
| `FR-807` | **Full Back Button & Gesture Navigation** | Intercepts Android hardware/edge-swipe Back (`OnBackPressedCallback`) and browser `popstate` cleanly: closes top-most modal/sheet → collapses Now Playing → exits Album/Artist/Folder/Playlist detail → returns through visited tabs → at root Home, minimizes while playing or double-presses to exit. | P0 |

---

## 5. Non-Functional Requirements & Mobile PWA Constraints

### 5.1 Quality Attributes
- **Offline First:** Service Worker pre-caches the full app shell (HTML, JS, CSS, fonts, icons) so the app loads instantaneously offline.
- **Installability:** Valid `manifest.webmanifest`, `display: "standalone"`, theme color meta tags, standard (`192x192`, `512x512`) and maskable icons, and iOS `apple-touch-icon` / status bar tags.
- **Performance:** Virtualized rendering for track lists (`> 100` items), lazy-decoded thumbnails/resized cover art (`256px` cached thumbnails for lists, full resolution for Now Playing), and zero blocking imports on the main thread (parse metadata asynchronously / in chunks).
- **Accessibility:** WCAG 2.1 AA contrast (`>= 4.5:1` for body text), minimum touch target size of `44x44px`, semantic ARIA labels on icon buttons, full keyboard support on desktop, and respect for `prefers-reduced-motion`.
- **Privacy:** 100% client-side execution. No audio files or metadata ever leave the device. Zero ad SDKs, zero analytics beacons by default.

### 5.2 Mobile Browser & PWA Real-World Constraints

| Constraint | Android (Chrome / Edge) | iOS (Safari / Home Screen PWA) | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Scanning Device Music Folders Automatically** | Silent whole-phone scanning is blocked by web sandboxes; `showDirectoryPicker` works on Chromium where enabled, otherwise `<input webkitdirectory>` | `showDirectoryPicker` not supported | Use a **two-tier Permission Gate**: live persisted `FileSystemDirectoryHandle` (auto-sync + one-tap re-permission) where supported, seamless OPFS/IndexedDB persistence fallback on iOS/unsupported browsers. *(Future native Android/iOS builds can wrap this exact Vite app with Capacitor for OS-level `READ_MEDIA_AUDIO` access.)* |
| **Storage Eviction / Quota** | Generous quota (often % of free disk) | Historically stricter if unused | Call `navigator.storage.persist()` after user imports music; display Storage Meter in Settings. |
| **Background / Screen-Off Playback** | Reliable with `<audio>` + Media Session | Reliable with `<audio>` when installed; Web Audio API can be suspended | Use a single persistent **`HTMLAudioElement`** for playback (avoid pure Web Audio graph as primary player) so OS keeps audio alive on lock screen. |
| **Volume Fade-Out (iOS)** | `audio.volume` adjustable smoothly | `audio.volume` is **read-only** on iOS Safari (hardware-controlled) | Detect writability; on iOS, use Web Audio `GainNode` only when active/foreground or fall back gracefully to clean end-of-timer pause. |
| **Sleep Timer JS Throttling** | Throttled in Doze mode | Suspended when locked if idle | Track absolute `targetTimestamp` and verify via `timeupdate` & `visibilitychange` events. |

---

## 6. Design System, Theme, Colors & Styles

### 6.1 Design Direction: **Clean Studio (Light Default + Optional Dark)**
A clean, crisp **Light-first** interface (with an optional OLED Dark mode in Settings) built for one-handed mobile comfort:
- **Crisp, balanced hierarchy:** Soft cool-white surfaces (`#F5F7FA` / `#FFFFFF`) keep album artwork clean and legible on every screen width.
- **Responsive artwork sizing:** Explicit camelCase CSS Module size tokens (`44px` / `48px` rows, `clamp()` responsive hero covers, `aspect-ratio: 1 / 1`) prevent oversized thumbnails across devices.
- **Subtle frosted depth:** Translucent glass surfaces (`backdrop-filter: blur(20px)`) on the Mini-Player, bottom navigation bar, and bottom sheets.
- **Dynamic ambient tinting:** Inside Now Playing, the dominant color of the current album cover gently washes the upper background.
- **Thumb-zone ergonomics:** Primary actions (Play/Pause, Skip, Seek, Tab Bar, Mini-Player) sit cleanly in the lower half of the mobile viewport.

### 6.2 Color Palette

#### Light Theme — Default (`data-theme="light"`)

| Token | Hex Value | Usage / Role |
| :--- | :--- | :--- |
| `--bg-base` | `#F5F7FA` | Main app canvas |
| `--bg-elevated` | `#FFFFFF` | Cards, rows, headers |
| `--bg-overlay` | `#E9EDF3` | Bottom sheets, chips, inputs |
| `--bg-glass` | `rgba(255, 255, 255, 0.84)` | Mini-Player & Bottom Nav Bar (`blur(20px)`) |
| `--border-subtle` | `rgba(15, 23, 42, 0.09)` | Hairline dividers |
| `--text-primary` | `#0F172A` | Primary headings and song titles |
| `--text-secondary` | `#475569` | Artist/album metadata |
| `--text-muted` | `#64748B` | Durations & hints |
| `--accent` | `#059669` | Deep Mint (AA contrast on light surfaces) |
| `--on-accent` | `#FFFFFF` | Icons/text on `--accent` fill |

#### Dark Theme — Optional (`data-theme="dark"`)

| Token | Hex Value | Usage / Role | Contrast Notes |
| :--- | :--- | :--- | :--- |
| `--bg-base` | `#0B0D10` | Main app canvas (near-black, softer than harsh `#000`) | Base |
| `--bg-elevated` | `#14171D` | Cards, list headers, surface containers | Subtle lift over base |
| `--bg-overlay` | `#1D222B` | Bottom sheets, modals, active track rows, menus | Clear modal separation |
| `--bg-glass` | `rgba(18, 21, 28, 0.78)` | Floating Mini-Player, Bottom Nav Bar (`blur(20px)`) | Layered translucency |
| `--border-subtle` | `rgba(255, 255, 255, 0.08)` | Hairline dividers, card outlines, input borders | Crisp without noise |
| `--text-primary` | `#F4F6FA` | Titles, active labels, headings | `~17:1` vs `--bg-base` (AAA) |
| `--text-secondary` | `#9CA3AF` | Artist names, album metadata, inactive nav icons | `~7.5:1` vs `--bg-base` (AA+) |
| `--text-muted` | `#6B7280` | Timestamps, durations, subtle hints | `~4.1:1` (use for large/secondary labels only) |
| `--accent` | `#10D98A` | **Electric Mint** — Play button, active tab, progress fill, active sleep timer | Fresh, high-energy |
| `--accent-hover` | `#0BC27A` | Pressed / hover state of primary buttons | Clear tactile feedback |
| `--accent-soft` | `rgba(16, 217, 138, 0.15)` | Active chips, selected row tint, timer active pill | Subtle highlight |
| `--on-accent` | `#061A12` | Icons/text placed on top of `--accent` fill | `> 10:1` contrast (AAA) |
| `--color-danger` | `#F43F5E` | Destructive actions (Delete track/playlist) | Clear alert color |
| `--color-warning` | `#F59E0B` | Permission / offline warnings | Distinct caution |
| `--color-info` | `#38BDF8` | Informational banners | Calm utility accent |

#### User-Selectable Accent Presets (v1)

| Preset Name | Dark Accent | Light Accent | Vibe |
| :--- | :--- | :--- | :--- |
| **Electric Mint** *(Default)* | `#10D98A` | `#059669` | Modern, energetic, calm |
| **Royal Violet** | `#8B5CF6` | `#7C3AED` | Atmospheric, studio feel |
| **Cyan Wave** | `#22D3EE` | `#0284C7` | Clean, crisp, airy |
| **Amber Gold** | `#FBBF24` | `#D97706` | Vintage hi-fi warmth |
| **Indigo Pulse** | `#6366F1` | `#4F46E5` | Bold, modern depth |

### 6.3 Typography (Fluid Device-Width Scaling)

- **Primary Font:** `Plus Jakarta Sans` (display/headings) paired with `Inter` (UI/body) — system-ui fallback (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`) for instant offline rendering.
- **Fluid Sizing:** Every typography mixin in `src/styles/_typography.scss` uses CSS **`clamp(min, preferred-vw, max)`** so headings, titles, rows, badges, and buttons scale cleanly across narrow/zoomed phones, standard phones, tablets, and desktops without clipping or wrapping awkwardly.
- **Numeric Style:** `font-variant-numeric: tabular-nums;` on **all** track durations, seek timestamps, and sleep timer countdowns so digits never jitter while ticking.

| Role | Fluid Size Range / Line-Height | Weight | Letter Spacing | Example |
| :--- | :--- | :--- | :--- | :--- |
| **Display / Screen Title** | `clamp(1.25rem, 5.2vw, 1.75rem)` (`20–28px`) / `1.22` | `700` (Bold) | `-0.025em` | "Good Evening", "Your Library" |
| **Section Heading** | `clamp(0.975rem, 3.9vw, 1.125rem)` (`15.6–18px`) / `1.32` | `600` (SemiBold) | `-0.01em` | "Recently Played", "Up Next" |
| **Now Playing Title** | `clamp(1.1rem, 4.8vw, 1.375rem)` (`17.6–22px`) / `1.28` | `700` (Bold) | `-0.015em` | Current song title |
| **Track Row Title** | `clamp(0.84rem, 3.5vw, 0.9375rem)` (`13.4–15px`) / `1.32` | `500` (Medium) | `0` | Song name in list |
| **Body / Subtitle** | `clamp(0.8rem, 3.3vw, 0.875rem)` (`12.8–14px`) / `1.45` | `400` (Regular) | `0` | Descriptions, body copy |
| **Subtitle (Metadata)** | `clamp(0.74rem, 3.1vw, 0.8125rem)` (`11.8–13px`) / `1.36` | `400` (Regular) | `0` | Artist • Album |
| **Meta / Caption / Timer** | `clamp(0.69rem, 2.9vw, 0.75rem)` (`11–12px`) / `1.32` | `500` (Medium) | `+0.01em` | `03:42`, `15 min left` |
| **Nav Tab Label** | `clamp(0.64rem, 2.7vw, 0.6875rem)` (`10.2–11px`) / `1.25` | `600` (SemiBold) | `+0.02em` | Home, Search, Library |

### 6.4 Spacing, Border Radius, Elevation & Iconography

- **Spacing Grid:** `4px` base unit (`4, 8, 12, 16, 20, 24, 32, 40px`). Standard mobile horizontal screen padding: `16px`.
- **Safe Area Support:** Always apply `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` for iOS notch / home indicator and Android gesture bar.
- **Border Radius:**
  - Album art thumbnail (list row): `8px`
  - Large cards / shortcuts: `12px`
  - Now Playing hero album art: `20px`
  - Bottom sheets / modals (top corners): `24px`
  - Mini-Player bar (floating pill style): `16px`
  - Primary play buttons, filter chips, pills: `9999px` (full capsule)
- **Elevation:**
  - Base cards: Flat `--bg-elevated` + `1px` `--border-subtle` (no heavy drop shadows).
  - Mini-Player: `0 8px 32px rgba(0, 0, 0, 0.45)` + `backdrop-filter: blur(20px)`.
  - Now Playing artwork: Subtle ambient colored glow underneath using extracted dominant color (`opacity: 0.35`, `blur(36px)`).
- **Iconography:** `Lucide` icon family (`2px` stroke, rounded caps/joins), `20px–24px` standard, `28px–36px` inside Now Playing primary controls.

### 6.5 Motion & Gestures

| Interaction | Behavior |
| :--- | :--- |
| **Mini-Player → Now Playing** | Smooth spring slide-up (`300ms`, `cubic-bezier(0.22, 1, 0.36, 1)`); swipe down to collapse. |
| **Mini-Player Swipe Left/Right** | Swipe left = Next Track, swipe right = Previous Track. |
| **Play / Pause Toggle** | Subtle album art scale transition (`1.0` playing ↔ `0.94` paused) inspired by Apple Music. |
| **Track Row Feedback** | Light scale/opacity press feedback (`0.98`) + animated 3-bar mini equalizer icon on active playing song. |
| **Bottom Sheets** | Drag handle snap points (`half` / `full` / `dismiss`). |
| **Track Title Overflow** | Gentle horizontal marquee scroll on Now Playing after `2s` pause when title exceeds width. |
| **Reduced Motion** | Disable marquee, equalizer bounce, and scale animations when `prefers-reduced-motion: reduce`. |

---

## 7. Information Architecture, Navigation & Key Screens

### 7.1 Navigation Architecture

```mermaid
flowchart TD
    Root["App Shell (Offline PWA)"] --> Header["Top Header (Mode Switch + Settings)"]
    Root --> Tabs["Bottom Navigation Bar"]
    Root --> Mini["Persistent Mini-Player"]

    Tabs --> Home["Home"]
    Tabs --> Search["Search"]
    Tabs --> Library["Library"]

    Library --> Songs["Songs"]
    Library --> Albums["Albums"]
    Library --> Artists["Artists"]
    Library --> Folders["Folders"]
    Library --> Playlists["Playlists & Favorites"]

    Header --> Settings["Settings & Storage"]
    Header -.-> Online["Online Mode (Phase 2 Placeholder)"]

    Mini -->|Tap or Swipe Up| Player["Full-Screen Now Playing"]
    Player --> Queue["Up Next Queue Sheet"]
    Player --> Timer["Sleep Timer Sheet"]
    Player --> TrackMenu["Track Options Sheet"]
```

> **Clean 3-Tab Bottom Bar** (`Home`, `Search`, `Library`) keeps thumb targets generous and uncluttered while the **Persistent Mini-Player** floats directly above it and expands into the full **Now Playing** screen. Settings and Import are accessible from the top-right header icons.

### 7.2 Core Screen Specifications

1. **Empty State / First-Launch Onboarding**
   - Clean hero illustration + concise tagline: *"Your music. Zero ads. 100% offline."*
   - Primary CTA pill: **Import Music Files**
   - Secondary CTA: **Import Folder**
   - Short privacy note: *"All songs stay on your device. Nothing is uploaded."*
2. **Home Screen**
   - Top bar: Greeting ("Good Evening"), Mode pill (`Local` / `Online [Soon]`), Import `+` button, Settings gear.
   - 2-column quick-access tiles (Favorites, Recently Played, Recently Added, Most Played).
   - Horizontal carousels: *Jump Back In* (albums/playlists) and *Your Playlists*.
3. **Search Screen**
   - Sticky capsule search bar with clear button and autofocus option.
   - Category filter pills (`All`, `Songs`, `Artists`, `Albums`, `Playlists`, `Folders`).
   - Instant grouped results with highlighted match text.
4. **Library Screen**
   - Horizontal scrollable filter chips: `Songs`, `Albums`, `Artists`, `Folders`, `Playlists`, `Favorites`.
   - Sort bar (`Title A–Z`, `Date Added`, `Duration`, etc.) + **Shuffle All** pill + **Add Music** button.
   - Virtualized track list rows: `48px` rounded cover thumb | Title + Artist/Album | Duration / Heart | `⋮` Context menu.
5. **Persistent Mini-Player**
   - Floating glass card directly above the bottom tab bar with a `2px` `--accent` progress hairline along its top or bottom edge.
   - Shows cover thumb, scrolling title & artist, optional active Sleep Timer moon badge, Heart icon, and Play/Pause button.
6. **Full-Screen Now Playing**
   - Top bar: Collapse chevron (`v`), context label (*"Playing from Playlist: Late Night"*), `⋮` Options.
   - Hero square album artwork with soft ambient glow and subtle playing/paused scale.
   - Track title + Artist/Album + Heart toggle.
   - Interactive scrub bar with tabular timestamps (`01:24` / `03:58`).
   - Main transport row: `Shuffle` | `Prev` | **Play/Pause (64px accent circle)** | `Next` | `Repeat`.
   - Utility row: `Speed (1x)` | **Sleep Timer (with live countdown)** | **Up Next Queue**.
7. **Up Next Queue Bottom Sheet**
   - Displays **Now Playing** pinned card.
   - Section 1: **Next in Queue** (manually queued items) with drag handles, remove (`×`), and **Clear** action.
   - Section 2: **Next from [Album/Playlist]** with drag handles.
   - Footer action: **Save Queue as Playlist**.
8. **Sleep Timer Bottom Sheet**
   - Segmented tabs or clean grouped layout:
     - **Timer Presets:** Chips (`5m`, `10m`, `15m`, `30m`, `45m`, `60m`) + **Custom Duration**.
     - **End of Track:** Single tap toggle.
     - **At Exact Time:** Native/custom clock picker (e.g., `11:30 PM`).
   - **Fade-out toggle:** (`Off` / `10s` / `15s` / `30s`).
   - When active: prominent countdown ring/readout with **+5 min**, **+10 min**, and **Cancel Timer** buttons.
9. **Playlist Detail Screen**
   - Hero header (2×2 collage or custom cover), title, description, track count + total duration.
   - Action row: **Play**, **Shuffle**, **Add Songs**, `⋮` (Rename, Export, Delete).
   - Reorderable track list.
10. **Settings Screen**
    - Appearance (**Light** / Dark / System, 5 Accent Presets, Dynamic Art Tint toggle).
    - Playback & Sleep Timer (Default Fade-out, Short Clip Filter threshold).
    - Music Access (read-only *Auto-sync active* status + *Manage App Permissions* on Android).
    - About, Version/Build number, and **Check for Updates**.

---

## 8. High-Level Architecture & Approved Tech Stack

*(Locked in for Mode 1 — deployable on **Vercel** as a static offline-first PWA; Vercel `/api/*.ts` serverless functions can be added later if Mode 2 needs server endpoints)*

| Layer | Approved Choice | Why |
| :--- | :--- | :--- |
| **Framework & Build** | **React 19 + TypeScript + Vite** | Ultra-fast, lightweight SPA ideal for offline PWAs (no unnecessary SSR overhead) |
| **Deployment** | **Vercel** (`vercel.json` SPA rewrite) | Zero-config global CDN, instant previews, optional serverless functions for Mode 2 |
| **Styling** | **SCSS (Sass) + CSS Modules + CSS Custom Properties** | 100% of design values live in central `src/styles/` (`_tokens.scss`, `_variables.scss`, `_typography.scss`, `_mixins.scss`, `global.scss`) — zero hardcoded colors/sizes scattered across components, with instant runtime Dark/Light & accent theme switching |
| **PWA / Offline** | **`vite-plugin-pwa`** (Workbox) | Clean Service Worker app-shell caching, manifest generation, and update prompts |
| **State Management** | **Zustand** (split stores: `playerStore`, `libraryStore`, `queueStore`, `timerStore`, `settingsStore`) | Minimal boilerplate, reactive updates outside React render tree |
| **Native Android Wrapper** | **Capacitor (`@capacitor/android`)** + custom Java plugins | **`LocalAudioScannerPlugin.java`** (`READ_MEDIA_AUDIO`, `MediaStore`, `ContentObserver` auto-sync) & **`MusicNotificationService.java`** (`MediaSessionCompat` + `NotificationCompat.MediaStyle`, `androidx.media:media:1.7.0`) |
| **Android CI/CD & Auto-Update** | **GitHub Actions** (`.github/workflows/android-apk.yml`) | Builds signed Release `SoundVault.apk` + `version.json` on Node 24 / Java 21 (using repository signing secrets) and publishes to the `latest` GitHub Release. See [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) for the step-by-step release process. |
| **Database & Audio Storage** | **Dexie.js (IndexedDB)** for metadata/playlists/queue/history; **Android `MediaStore`** live playback (zero copying); **OPFS** fallback on web | Fast indexed queries + zero-duplication native playback |
| **Metadata Parsing** | **`music-metadata`** (browser bundle) | Reliable ID3v1/v2, MP4, FLAC, Vorbis/OGG/OPUS tag & cover art extraction |
| **UI Utilities** | `lucide-react` (icons), `@tanstack/react-virtual` (long lists), `@dnd-kit/core` + `@dnd-kit/sortable` (drag reorder), lightweight canvas dominant-color sampler | Smooth 60fps mobile feel |

### Global SCSS Folder Structure
```text
src/styles/
├── _tokens.scss       # Runtime CSS custom properties (:root, [data-theme], [data-accent])
├── _variables.scss    # Static SCSS vars (spacing scale, radii, breakpoints, z-index, motion)
├── _typography.scss   # Font stacks, scale mixins, tabular-nums helpers
├── _mixins.scss       # Reusable flex/glass/truncate/touch-target/safe-area mixins
└── global.scss        # Reset, base rules, scrollbars, safe-area padding
```

### Clean Mode 1 / Mode 2 Seam

```mermaid
flowchart LR
    UI["React UI & Controls"] --> Engine["Unified Audio Engine (HTMLAudioElement + MediaSession)"]
    UI --> Queue["Queue & Sleep Timer Controller"]
    Engine --> Adapter["Track Source Adapter Interface"]
    Adapter --> Local["LocalAdapter (Phase 1: OPFS / IndexedDB)"]
    Adapter -.-> Online["OnlineAdapter (Phase 2: Future Streaming)"]
```

Every `Track` carries `source: 'local' | 'online'` and `resolvePlaybackUrl(track)` resolves either a local `Blob URL` (Phase 1) or a remote stream URL (Phase 2).

---

## 9. Core Data Model (Conceptual)

| Entity | Key Fields |
| :--- | :--- |
| **`Track`** | `id`, `source` (`'local' \| 'online'`), `title`, `artist`, `album`, `genre`, `year`, `trackNumber`, `duration`, `folderPath`, `fileName`, `mimeType`, `sizeBytes`, `storageKey`, `coverThumbKey`, `coverDominantColor`, `isFavorite`, `playCount`, `lastPlayedAt`, `addedAt`, `fingerprint` |
| **`Playlist`** | `id`, `name`, `description`, `trackIds[]`, `customCoverKey`, `createdAt`, `updatedAt` |
| **`QueueState`** | `manualQueue[]` (Play Next / Add to Queue), `contextQueue[]` (active album/playlist), `contextMeta` (`type`, `id`, `name`), `history[]`, `currentTrackId`, `shuffleEnabled`, `originalContextOrder[]`, `repeatMode` (`'off' \| 'all' \| 'one'`) |
| **`PlaybackState`** | `trackId`, `positionSeconds`, `playbackRate`, `volume`, `updatedAt` |
| **`SleepTimerState`** | `active`, `mode` (`'duration' \| 'clock' \| 'end_of_track'`), `targetTimestamp`, `fadeOutSeconds`, `remainingSeconds` *(derived)* |
| **`AppSettings`** | `theme` (`'dark' \| 'light' \| 'system'`), `accentPreset`, `dynamicArtTint`, `defaultFadeOutSeconds`, `ignoreShortClipsUnderSeconds`, `activeMode` (`'local' \| 'online'`), `schemaVersion` |

---

## 10. Phase 2 Placeholder — Mode 2 (Online Mode)

*(Strictly out of scope for current build — captured here for future continuity)*
- Define legal/desired online audio source(s) (e.g., user-provided APIs, self-hosted Navidrome/Subsonic server, Jellyfin, Audius, or public radio streams).
- Decide online-to-offline caching policy and bandwidth controls.
- Extend `Track Source Adapter` with `OnlineAdapter` without modifying the Queue, Sleep Timer, Playlists, or Now Playing UI.
- Enable the `Online` tab inside the Mode Switcher.

---

## 11. Proposed Implementation Milestones (Mode 1)

| Milestone | Scope | Outcome |
| :--- | :--- | :--- |
| **M1: Foundation & Design System** | Project scaffold, PWA manifest/SW, CSS tokens, Dark/Light themes, 5 accents, App Shell (Bottom Nav + Header) | Installable offline shell with cohesive UI theme |
| **M2: Local Import & Library** | Multi-file & folder import, OPFS/IndexedDB persistence, metadata/art extraction, deduplication, virtualized Library views & Search | Users can import, browse, search, and manage local songs |
| **M3: Playback Engine & Now Playing** | `HTMLAudioElement` engine, Media Session lock-screen controls, resume last session, Mini-Player, Full Now Playing w/ dynamic tint | Complete ad-free offline playback experience |
| **M4: Queue & Playlists** | Two-tier Up Next queue, drag-and-drop reorder, Play Next / Add to Queue, Playlist CRUD, Favorites, Smart Playlists | Full Spotify/Musicolet-grade listening control |
| **M5: Sleep Timer & Polish** | Presets, custom duration, exact clock time, end-of-track, fade-out, live badge, Settings/Storage meter, backup/export, mobile QA | Production-ready Mode 1 v1.0 release |

---

## 12. Risks, Mitigations & Open Questions

### 12.1 Key Risks
| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Browser storage eviction on iOS Safari** | High | Prompt users to install to Home Screen; invoke `navigator.storage.persist()`; add playlist/metadata backup export. |
| **Large libraries (2,000+ songs / heavy FLACs)** | Medium | Stream from OPFS handles lazily; never hold all decoded audio buffers in RAM; virtualize lists and resize cached thumbnails to `256px`. |
| **Sleep timer drifting while screen is off** | Medium | Use absolute `targetTimestamp` checks across `timeupdate`, `visibilitychange`, and interval ticks. |
| **iOS read-only `audio.volume` breaks fade-out** | Low | Feature-detect writability; apply Web Audio gain ramp when safe, otherwise gracefully pause at exact timer expiry. |
| **Missing / messy ID3 tags in local MP3s** | Medium | Parse fallback title/artist cleanly from filenames (e.g., `Artist - Title.mp3`) and provide P2 inline tag editing. |

### 12.2 Open Questions for Alignment Before Development
1. **App Name:** Would you like to keep the working title **SoundVault**, or do you have a specific name and logo idea in mind?
2. **Primary Mobile OS:** Will you primarily test/use this on **Android**, **iOS (iPhone)**, or both equally?
3. **Default Accent Color:** Happy with **Electric Mint (`#10D98A`)** on **Midnight Studio dark theme**, or prefer another primary color (e.g., Royal Violet, Sunset Coral, Cyan, Amber)?
4. **Light Theme in v1:** Include both Dark + Light themes in MVP, or Dark-only in MVP and Light in v1.1?
5. **Equalizer / Bass Boost:** Keep out of Mode 1 v1 (as scoped), or prioritize a simple preset equalizer?
6. **Future Mode 2 Direction (just to keep in mind):** Any early hint on whether Mode 2 might be a self-hosted server (like Navidrome/Jellyfin) or public streaming APIs, so we shape the adapter interface nicely?

---

*End of Document — Ready for feedback & sign-off before Technical Design & Implementation.*
