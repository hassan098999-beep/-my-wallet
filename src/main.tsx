/// <reference types="vite/client" />
import './utils/localePatch';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyStoredThemeEarly } from './utils/themePreferences';
import { registerSW } from 'virtual:pwa-register';
import { showUndoToast } from './utils/undoToast';

// Apply saved theme mode, accent color, and dark surface tone before first paint
applyStoredThemeEarly();

// Register PWA Service Worker only in production; clear any stale dev SW in development
if (import.meta.env.PROD) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      showUndoToast(
        'يتوفر تحديث جديد للتطبيق',
        () => {
          updateSW(true);
        },
        { undoLabel: 'تحديث الآن', duration: 15000 }
      );
    },
    onOfflineReady() {
      console.log('التطبيق جاهز للعمل بدون إنترنت');
    },
  });
} else if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      if (registration.active?.scriptURL.includes('dev-sw')) {
        registration.unregister();
      }
    }
  }).catch(() => {});
}

declare global {
  interface Window {
    deferredPrompt: any;
  }
}

// Capture beforeinstallprompt globally
window.deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  console.log('✅ beforeinstallprompt event fired!');
  e.preventDefault();
  window.deferredPrompt = e;
  // Dispatch a custom event so React components can listen to it
  window.dispatchEvent(new Event('pwa-install-prompt'));
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
