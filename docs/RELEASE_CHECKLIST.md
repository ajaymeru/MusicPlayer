# SoundVault — Release Checklist

Follow this checklist on **every update** so Vercel, `/releases.html`, `/version.json`, GitHub Actions, and in-place Android APK updates all stay 100% in sync.

---

## Quick Steps (Every Release)

### 1. Make & Verify Code Changes
- Keep all styling inside global SCSS tokens (`src/styles/`) using fluid `clamp()` typography mixins (`_typography.scss`).
- Avoid adding `REQUEST_INSTALL_PACKAGES` to `AndroidManifest.xml` (triggers Google Play Protect warnings).
- Test locally:
  ```powershell
  npm.cmd run build
  ```

### 2. Bump the Version (Single Command)
Run **one** of these depending on the size of the update:
```powershell
npm.cmd run bump patch "Short summary of this update"   # 1.0.3 -> 1.0.4 (bug fixes / small changes)
npm.cmd run bump minor "Short summary of this update"   # 1.0.3 -> 1.1.0 (new features)
npm.cmd run bump major "Short summary of this update"   # 1.0.3 -> 2.0.0 (major milestones / Mode 2)
```
This automatically updates:
- `package.json` (`version`)
- `changelog.json` (adds a new top entry & increments `buildNumber`)
- `android/app/build.gradle` (`versionCode` & `versionName`)
- `public/releases.html` & `public/version.json`

### 3. Fill In Release Notes (`changelog.json`)
Open [changelog.json](../changelog.json) and organize the top entry cleanly under:
- `added`: New features
- `changed`: Updates / improvements
- `fixed`: Bug fixes
- `removed`: Removed features / options

Then regenerate the HTML portal & `version.json`:
```powershell
npm.cmd run release:notes
```

### 4. Rebuild & Sync Android
```powershell
npm.cmd run cap:sync
```
Confirm:
- `tsc -b && vite build` finishes with **0 errors**.
- `dist/sw.js` does **not** precache `releases.html` or `version.json`.
- `public/version.json` shows the new `version`, `buildNumber`, and cache-busted `?v=x.x.x&b=y` APK URL.

### 5. Commit & Push to `main`
```powershell
git add .
git commit -m "Release vX.Y.Z: short summary"
git push origin main
```

### 6. Verify Before Updating Phones ⚠️
> **Important:** Vercel finishes in ~25 seconds, while GitHub Actions takes **~2.5 minutes** to build and upload the new signed APK. **Wait for GitHub Actions to turn green before tapping Update on your phone!**

- [ ] **GitHub Actions:** `Build Android APK` run is **green** and shows **`Building signed RELEASE APK...`** in the log.
- [ ] **GitHub Releases:** `latest` release has the fresh `SoundVault.apk` and `version.json`.
- [ ] **Vercel Releases Page:** Open `https://musicplayer-phi-rouge.vercel.app/releases.html` — confirm the new version is marked **LATEST** with accurate `Added / Changed / Fixed / Removed` badges.
- [ ] **Vercel Version Endpoint:** Open `https://musicplayer-phi-rouge.vercel.app/version.json` — confirm the new `version` and `?v=...&b=...` URL.
- [ ] **Phone In-Place Update Test:** Open the previous installed APK → confirm the **Update Available** modal pops (`Yes, Update Now` / `No, Later`) → tap **Yes, Update Now** → pick **Package installer** → confirm installer says **Version X.Y.Z** and **No risks found** → tap **Update** → confirm **Settings → About** displays **`vX.Y.Z`**.

---

## What Updates Automatically vs. Manually

| Item | Updated How |
| :--- | :--- |
| `package.json` version | Automatic via `npm run bump` |
| `android/app/build.gradle` (`versionCode`, `versionName`) | Automatic via `npm run bump` |
| `public/version.json` & `public/releases.html` | Automatic via `npm run bump` / `prebuild` on Vercel & CI |
| Detailed `added / changed / fixed / removed` notes | **Manual** in `changelog.json` (step 3) |
| Recent Code Updates tab on `/releases.html` | Automatic from `git log` |
| Signed `SoundVault.apk` & GitHub Release | Automatic via `.github/workflows/android-apk.yml` |
| `docs/BRD.md` (only when requirements/design change) | **Manual** |

---

## Permanent Rules (Do Not Break)
- **Signing Keystore:** Back up your local `.jks` keystore file safely outside the repo — **never commit it to Git**. Every APK must be signed with the exact same key so updates install in-place without uninstalling.
- **GitHub Secrets Required** *(Settings → Secrets and variables → Actions)*:
  - `ANDROID_KEYSTORE_BASE64`
  - `KEYSTORE_PASSWORD`
  - `KEY_ALIAS`
  - `KEY_PASSWORD`
- **Never change `applicationId`** (`com.soundvault.player`) in `capacitor.config.ts` / `android/app/build.gradle` or Android will treat updates as a separate app.
- **Keep `minifyEnabled false`** in `android/app/build.gradle` release build so Capacitor native plugins keep working.
- **Keep `injectRegister: false`** in `vite.config.ts` so the native Android APK unregisters old Service Workers and loads fresh APK bundles immediately on first open (while Web PWA keeps offline caching).
- **Keep `releases.html` and `version.json`** in `globIgnores` + `navigateFallbackDenylist` (`vite.config.ts`) and `Cache-Control: no-store` (`vercel.json`).
- **Keep `Access-Control-Allow-Origin: *`** on `/version.json` in `vercel.json` so Android WebView can read it cleanly.
