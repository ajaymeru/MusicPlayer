import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import '@/styles/global.scss';
import { App } from './App';

async function syncServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  if (Capacitor.isNativePlatform()) {
    // Native Android APKs load assets straight from disk — a Service Worker only causes stale updates.
    // Unregister any previously cached SW and wipe Workbox caches so updates reflect immediately on first open.
    const hadController = Boolean(navigator.serviceWorker.controller);
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      const unregistered = await Promise.all(regs.map((r) => r.unregister()));
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if (hadController && unregistered.some(Boolean)) {
        window.location.reload();
      }
    } catch {
      // Ignore cleanup errors silently
    }
    return;
  }

  // On Web / Vercel PWA, keep offline Service Worker active with immediate auto-updates
  try {
    const { registerSW } = await import('virtual:pwa-register');
    registerSW({
      immediate: true,
      onNeedRefresh() {
        window.location.reload();
      },
    });
  } catch {
    // Ignore in dev if SW virtual module unavailable
  }
}

void syncServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
