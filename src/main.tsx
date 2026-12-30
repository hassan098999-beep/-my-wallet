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

// Safe helper to clear service worker & browser caches only (never touches localStorage user data)
async function clearPwaCachesAndReload() {
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((r) => r.unregister().catch(() => false)));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
    }
  } catch {
    // ignore cleanup errors
  }
  window.location.reload();
}

function renderBlankScreenFallback(reason: string) {
  const root = document.getElementById('root');
  if (!root || (root.childElementCount > 0 && root.textContent?.trim())) return;

  root.innerHTML = '';
  const wrapper = document.createElement('div');
  wrapper.dir = 'rtl';
  wrapper.style.cssText =
    'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;background:#f8fafc;font-family:Tajawal,system-ui,sans-serif;color:#0f172a;';

  const card = document.createElement('div');
  card.style.cssText =
    'width:100%;max-width:420px;background:#fff;border:1px solid #e2e8f0;border-radius:24px;padding:24px;text-align:center;box-shadow:0 12px 32px rgba(15,23,42,.08);';

  const title = document.createElement('h1');
  title.textContent = 'تعذر عرض الشاشة مؤقتاً';
  title.style.cssText = 'font-size:18px;font-weight:900;margin:0 0 8px;';

  const desc = document.createElement('p');
  desc.textContent = 'بياناتك محفوظة بأمان على جهازك. أعد تحميل التطبيق أو امسح ذاكرة التحديث المؤقتة.';
  desc.style.cssText = 'font-size:13px;color:#475569;line-height:1.7;margin:0 0 18px;';

  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.textContent = 'إعادة تحميل التطبيق';
  reloadBtn.style.cssText =
    'width:100%;padding:12px 16px;border:none;border-radius:14px;background:#059669;color:#fff;font-size:13px;font-weight:800;cursor:pointer;';
  reloadBtn.onclick = () => window.location.reload();

  const repairBtn = document.createElement('button');
  repairBtn.type = 'button';
  repairBtn.textContent = 'إصلاح الكاش وإعادة التشغيل';
  repairBtn.style.cssText =
    'width:100%;padding:12px 16px;border:1px solid #cbd5e1;border-radius:14px;background:#f1f5f9;color:#0f172a;font-size:13px;font-weight:800;cursor:pointer;';
  repairBtn.onclick = () => {
    void clearPwaCachesAndReload();
  };

  btnRow.append(reloadBtn, repairBtn);
  card.append(title, desc, btnRow);

  if (reason) {
    const detail = document.createElement('pre');
    detail.dir = 'ltr';
    detail.textContent = reason.slice(0, 300);
    detail.style.cssText =
      'margin:14px 0 0;padding:10px;border-radius:12px;background:#f1f5f9;color:#334155;font-size:11px;text-align:left;white-space:pre-wrap;word-break:break-word;';
    card.appendChild(detail);
  }

  wrapper.appendChild(card);
  root.appendChild(wrapper);
}

// Recover cleanly once if a stale lazy chunk fails to preload after an update
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const last = Number(sessionStorage.getItem('masarifi_preload_reload_ts') || '0');
    if (Date.now() - last > 30000) {
      sessionStorage.setItem('masarifi_preload_reload_ts', String(Date.now()));
      void clearPwaCachesAndReload();
    } else {
      renderBlankScreenFallback('Chunk preload failed after update.');
    }
  } catch {
    renderBlankScreenFallback('Chunk preload failed.');
  }
});

window.addEventListener('error', (event) => {
  renderBlankScreenFallback(event.error?.message || event.message || '');
});

window.addEventListener('unhandledrejection', (event) => {
  const reason =
    event.reason instanceof Error ? event.reason.message : String(event.reason || '');
  renderBlankScreenFallback(reason);
});

// Remove legacy runtime JS/CSS cache that could serve mismatched chunks across builds
if (import.meta.env.PROD && 'caches' in window) {
  caches.delete('static-resources').catch(() => {});
}

// Register PWA Service Worker only in production; clear any stale dev SW in development
if (import.meta.env.PROD) {
  try {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        showUndoToast(
          'يتوفر تحديث جديد للتطبيق',
          () => {
            try {
              updateSW(true);
            } catch {
              window.location.reload();
            }
          },
          { undoLabel: 'تحديث الآن', duration: 15000 }
        );
      },
      onOfflineReady() {
        console.log('التطبيق جاهز للعمل بدون إنترنت');
      },
      onRegisterError(err) {
        console.warn('SW registration failed:', err);
      },
    });
  } catch (err) {
    console.warn('SW setup skipped:', err);
  }
} else if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      for (const registration of registrations) {
        if (registration.active?.scriptURL.includes('dev-sw')) {
          registration.unregister();
        }
      }
    })
    .catch(() => {});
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

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
